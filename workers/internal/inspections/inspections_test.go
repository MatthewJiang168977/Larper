package inspections

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

var day = time.Date(2026, 6, 1, 0, 0, 0, 0, time.UTC)

const lat, lng = 40.73, -73.99

func TestMatch(t *testing.T) {
	const phone = "+12125550100"
	cases := []struct {
		ours, theirs, ourPhone, theirPhone string
		north                              float64 // metres between them
		want                               bool
	}{
		// Names as both sources write them.
		{"Gregorys Coffee", "GREGORY'S COFFEE", "", "", 20, true},
		{"Starbucks", "STARBUCKS COFFEE #823", "", "", 20, true},
		{"Ánimo!", "ANIMO", "", "", 20, true},
		{"Saint Michel Cafe and Bakery", "ST MICHEL CAFE & BAKERY", "", "", 20, true},
		{"Joe's Pizza", "JOE'S PIZZA", "", "", 140, true},
		{"Joe's Pizza", "JOE'S PIZZA", "", "", 170, false}, // too far by name alone
		{"Joe's Pizza", "JOE'S PIZZA", phone, "2125550100", 170, true},
		{"Joe's Pizza", "JOE'S PIZZA", phone, "2125550100", 400, false},
		// The phone carries a looser name, but not a different one.
		{"Great Wall Place", "GREAT WALL SEAFOOD", phone, "2125550100", 20, true},
		{"Fountain Cafe", "MOCHA HOOKAH CAFE", phone, "2125550100", 0, false},
		{"Wave Sushi", "CAVIAR RUSSE", phone, "2125550100", 0, false},
		// Sharing only common words isn't the same restaurant.
		{"China Kitchen", "CHINA WOK", "", "", 0, false},
		{"Golden Chinese Restaurant", "PANDA CHINESE RESTAURANT", "", "", 0, false},
		{"The Pizza Shop", "THE COFFEE SHOP", "", "", 0, false},
		{"", "", "", "", 0, false},
	}
	for _, c := range cases {
		got := Match(
			[]Place{{ID: 1, Name: c.ours, Phone: c.ourPhone, Lat: lat, Lng: lng}},
			[]Venue{{Name: c.theirs, Phone: c.theirPhone, Lat: lat + c.north/111_000, Lng: lng, Inspected: day}})
		if _, ok := got[1]; ok != c.want {
			t.Errorf("%q vs %q at %.0f m: matched %v, want %v", c.ours, c.theirs, c.north, ok, c.want)
		}
	}
}

func TestMatchTakesTheLatestDateAcrossCells(t *testing.T) {
	older := day.AddDate(-1, 0, 0)
	got := Match([]Place{{ID: 7, Name: "Lucky Tiger", Lat: lat, Lng: lng}}, []Venue{
		{Name: "LUCKY TIGER", Lat: lat + 0.0012, Lng: lng, Inspected: older},
		{Name: "LUCKY TIGER NYC", Lat: lat - 0.0012, Lng: lng, Inspected: day},
	})
	if !got[7].Equal(day) {
		t.Errorf("got %v, want %v", got[7], day)
	}
}

func TestFetch(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("$group") == "" {
			http.Error(w, "no group", http.StatusBadRequest)
			return
		}
		w.Write([]byte(`[
			{"dba":"A","latitude":"40.7","longitude":"-73.9","inspected":"2026-06-01T00:00:00.000","phone":"2125550100"},
			{"dba":"not inspected yet","latitude":"40.7","longitude":"-73.9","inspected":"1900-01-01T00:00:00.000"},
			{"dba":"no point","latitude":"0","longitude":"0","inspected":"2026-06-01T00:00:00.000"},
			{"dba":"no date","latitude":"40.7","longitude":"-73.9"}]`))
	}))
	defer srv.Close()
	got, err := Fetch(context.Background(), srv.Client(), srv.URL)
	if err != nil || len(got) != 1 || got[0].Name != "A" || !got[0].Inspected.Equal(day) {
		t.Fatalf("got %+v, %v", got, err)
	}
	down := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		http.Error(w, "throttled", http.StatusTooManyRequests)
	}))
	defer down.Close()
	if _, err := Fetch(context.Background(), down.Client(), down.URL); err == nil || !strings.Contains(err.Error(), "429") {
		t.Errorf("got %v, want the status", err)
	}
}

func TestRunRefusesAShortDownload(t *testing.T) {
	// No database is touched: the pool is nil.
	if _, err := Run(context.Background(), nil, make([]Venue, minVenues-1)); err == nil {
		t.Fatal("wrote a short download")
	}
}

// Against a real Postgres as the ingest-worker's role, rolled back, in the Southern Ocean.
func TestWriteSetsAndClearsDates(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)

	add := func(id, name, root string, inspected any) {
		t.Helper()
		if _, err := tx.Exec(ctx, `
			INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence, inspected_on)
			VALUES ($1, $2, ST_SetSRID(ST_MakePoint(20, -60), 4326)::geography, ARRAY[$3], $1, '{}',
			        array_fill(0::real, ARRAY[160])::vector, 1, $4)`, "inspect-test-"+id, name, root, inspected); err != nil {
			t.Fatal(err)
		}
	}
	add("hit", "Inspect Test Diner", "food_and_drink", nil)
	add("lapsed", "Gone Noodle Bar", "food_and_drink", day)
	add("shop", "Inspect Test Diner", "shopping", nil)
	if _, _, err := write(ctx, tx, []Venue{{Name: "INSPECT TEST DINER", Lat: -60, Lng: 20, Inspected: day}}); err != nil {
		t.Fatal(err)
	}
	for id, want := range map[string]bool{"hit": true, "lapsed": false, "shop": false} {
		var got *time.Time
		if err := tx.QueryRow(ctx, `SELECT inspected_on FROM places WHERE overture_id = $1`, "inspect-test-"+id).Scan(&got); err != nil {
			t.Fatal(err)
		}
		if (got != nil) != want {
			t.Errorf("%s: inspected_on %v, want set = %v", id, got, want)
		}
	}
}
