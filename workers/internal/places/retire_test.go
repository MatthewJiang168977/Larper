package places

import (
	"context"
	"fmt"
	"os"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/MatthewJiang168977/larper/workers/internal/taxonomy"
)

func TestRetireReason(t *testing.T) {
	const arthurAve = "b8d17c91-6a77-4bd4-a490-d3a2c9b47bd6" // an allow line
	status := map[string]string{
		"open": "open", "perm": "permanently_closed", "temp": "temporarily_closed",
		"unvouched": "unvouched", "new-word": "relocated", arthurAve: "permanently_closed",
	}
	untagged := map[string]bool{"open-untagged": true, "perm": true, arthurAve: true}
	status["open-untagged"] = "open"
	cases := []struct {
		id    string
		inBox bool
		want  string
		gone  bool
	}{
		{"open", true, "", false},
		{"perm", true, "closed: Overture says permanently", false},
		{"perm", false, "closed: Overture says permanently", false}, // it moved, and closed
		{"temp", true, "closed: Overture says temporarily", false},
		{"unvouched", true, "", false},
		{"new-word", true, "", false}, // a status we don't know isn't a closure
		{"missing", true, "gone: not in Overture R", true},
		{"missing", false, "", false}, // the file never covered it
		{arthurAve, true, "", false},
		{"open-untagged", true, untaggedReason, false},
		{"open-untagged", false, untaggedReason, false},
		// A closure says more than a missing tag.
		{"perm", true, "closed: Overture says permanently", false},
	}
	for _, c := range cases {
		if got, gone := retireReason(c.id, status, untagged, c.inBox, "R"); got != c.want || gone != c.gone {
			t.Errorf("%s (in box %v): got %q, %v, want %q, %v", c.id, c.inBox, got, gone, c.want, c.gone)
		}
	}
}

func TestOnlyOpenPlacesLoad(t *testing.T) {
	tax, err := taxonomy.Default()
	if err != nil {
		t.Fatal(err)
	}
	name, lat, lng, conf := "Corner Cafe", 40.73, -73.99, 0.9
	for s, want := range map[string]bool{"": true, "open": true, "permanently_closed": false, "temporarily_closed": false, "unvouched": false} {
		p := overtureRow{OvertureID: "x", Name: &name, Lat: &lat, Lng: &lng, Confidence: &conf, Hierarchy: []string{"food_and_drink", "casual_eatery", "cafe"}}
		if s != "" {
			p.Status = &s
		}
		if _, ok := tagRow(p, tax, 0.5); ok != want {
			t.Errorf("status %q: loads = %v, want %v", s, ok, want)
		}
	}
}

// Against a real Postgres, as the ingest-worker's role, in a transaction that is rolled
// back, in an empty corner of the Southern Ocean:
//
//	TEST_DATABASE_URL=postgres://... go test ./internal/places/
func TestRetireFlagsClosedAndGonePlaces(t *testing.T) {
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

	box := Box{MinLng: 10, MinLat: -61, MaxLng: 10.1, MaxLat: -60.9}
	begin := func(t *testing.T) (pgx.Tx, func(id string, lng float64, suspect any), func(id string) string) {
		tx, err := pool.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { tx.Rollback(ctx) })
		add := func(id string, lng float64, suspect any) {
			t.Helper()
			if _, err := tx.Exec(ctx, `
				INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence, location_suspect)
				VALUES ($1, $1, ST_SetSRID(ST_MakePoint($2, -60.95), 4326)::geography, '{test}', $1, '{}',
				        array_fill(0::real, ARRAY[160])::vector, 1, $3)`, "retire-test-"+id, lng, suspect); err != nil {
				t.Fatal(err)
			}
		}
		get := func(id string) string {
			t.Helper()
			var s *string
			if err := tx.QueryRow(ctx, `SELECT location_suspect FROM places WHERE overture_id = $1`, "retire-test-"+id).Scan(&s); err != nil {
				t.Fatal(err)
			}
			return str(s)
		}
		return tx, add, get
	}
	status := map[string]string{"retire-test-open": "open", "retire-test-closed": "permanently_closed", "retire-test-elsewhere": "permanently_closed"}

	t.Run("a covered box", func(t *testing.T) {
		tx, add, get := begin(t)
		add("open", 10.05, nil)
		add("closed", 10.05, nil)
		add("gone", 10.05, nil)
		add("on-the-far-edge", 10.1, nil) // half-open: the next cell's
		add("already", 10.05, "postcode 33401 is outside the region")
		got, err := retire(ctx, tx, status, nil, Options{Release: "R", Box: &box})
		if err != nil {
			t.Fatal(err)
		}
		if got.closed != 1 || got.gone != 1 || len(got.areas) != 1 {
			t.Errorf("got %+v, want 1 closed, 1 gone, 1 area", got)
		}
		for id, want := range map[string]string{
			"open": "", "closed": "closed: Overture says permanently", "gone": "gone: not in Overture R",
			"on-the-far-edge": "", "already": "postcode 33401 is outside the region",
		} {
			if s := get(id); s != want {
				t.Errorf("%s: location_suspect %q, want %q", id, s, want)
			}
		}
	})
	t.Run("coverage unknown: only closures", func(t *testing.T) {
		tx, add, get := begin(t)
		add("closed", 10.05, nil)
		add("gone", 10.05, nil)
		if _, err := retire(ctx, tx, status, nil, Options{Release: "R"}); err != nil {
			t.Fatal(err)
		}
		if get("closed") == "" || get("gone") != "" {
			t.Errorf("closed %q, gone %q: want only closed flagged", get("closed"), get("gone"))
		}
	})
	t.Run("a place left without a tag", func(t *testing.T) {
		for name, o := range map[string]Options{"covered box": {Release: "R", Box: &box}, "coverage unknown": {Release: "R"}} {
			t.Run(name, func(t *testing.T) {
				tx, add, get := begin(t)
				add("open", 10.05, nil)
				got, err := retire(ctx, tx, status, map[string]bool{"retire-test-open": true}, o)
				if err != nil {
					t.Fatal(err)
				}
				if got.untagged != 1 || got.closed != 0 || got.gone != 0 || len(got.areas) != 1 {
					t.Errorf("got %+v, want 1 untagged in 1 area", got)
				}
				if s := get("open"); s != untaggedReason {
					t.Errorf("location_suspect %q, want %q", s, untaggedReason)
				}
			})
		}
	})
	t.Run("an extract that untags everything fails and flags nothing", func(t *testing.T) {
		for name, o := range map[string]Options{"covered box": {Release: "R", Box: &box}, "coverage unknown": {Release: "R"}} {
			t.Run(name, func(t *testing.T) {
				tx, add, get := begin(t)
				all := map[string]string{}
				none := map[string]bool{}
				for i := range minGoneLimit + 1 {
					add(fmt.Sprint("u", i), 10.05, nil)
					all[fmt.Sprint("retire-test-u", i)], none[fmt.Sprint("retire-test-u", i)] = "open", true
				}
				_, err := retire(ctx, tx, all, none, o)
				if err == nil || !strings.Contains(err.Error(), "no longer get a tag") {
					t.Fatalf("got %v, want the untagged-limit error", err)
				}
				if s := get("u0"); s != "" {
					t.Errorf("flagged %q despite failing", s)
				}
			})
		}
	})
	t.Run("a truncated extract fails and flags nothing", func(t *testing.T) {
		tx, add, get := begin(t)
		for i := range minGoneLimit + 1 {
			add(fmt.Sprint("n", i), 10.05, nil)
		}
		_, err := retire(ctx, tx, status, nil, Options{Release: "R", Box: &box})
		if err == nil || !strings.Contains(err.Error(), "looks incomplete") {
			t.Fatalf("got %v, want the incomplete-extract error", err)
		}
		if s := get("n0"); s != "" {
			t.Errorf("flagged %q despite failing", s)
		}
	})
}
