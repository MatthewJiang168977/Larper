package places

import (
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/parquet-go/parquet-go"

	"github.com/MatthewJiang168977/larper/workers/internal/taxonomy"
)

// sampleParquet writes testdata/audit-sample.json (made-up places) as an extract would be.
func sampleParquet(t *testing.T) string {
	t.Helper()
	b, err := os.ReadFile("testdata/audit-sample.json")
	if err != nil {
		t.Fatal(err)
	}
	var in []struct {
		ID         string   `json:"overture_id"`
		Name       string   `json:"name"`
		Lng        float64  `json:"lng"`
		Lat        float64  `json:"lat"`
		Confidence float64  `json:"confidence"`
		Hierarchy  []string `json:"hierarchy"`
		Alternates []string `json:"alternates"`
		Website    *string  `json:"website"`
		Postcode   *string  `json:"postcode"`
	}
	if err := json.Unmarshal(b, &in); err != nil {
		t.Fatal(err)
	}
	rows := make([]overtureRow, len(in))
	for i, p := range in {
		rows[i] = overtureRow{OvertureID: p.ID, Name: &p.Name, Lng: &p.Lng, Lat: &p.Lat, Confidence: &p.Confidence,
			Hierarchy: p.Hierarchy, Alternates: p.Alternates, Website: p.Website, Postcode: p.Postcode}
	}
	path := filepath.Join(t.TempDir(), "sample.parquet")
	if err := parquet.WriteFile(path, rows); err != nil {
		t.Fatal(err)
	}
	return path
}

func TestAudit(t *testing.T) {
	tax, err := taxonomy.Default()
	if err != nil {
		t.Fatal(err)
	}
	path := sampleParquet(t)
	loc := LocationCheck{PostcodePrefixes: NYCPostcodePrefixes}
	rep, err := Audit(path, tax, 0.7, loc, 5)
	if err != nil {
		t.Fatal(err)
	}

	// The office fires no tag; the 0.6 cafe is below the threshold.
	if rep.Rows != 10 || rep.Usable != 9 || rep.Loaded != 8 || rep.Suspect != 1 || rep.NoWebsite != 7 {
		t.Errorf("totals: %+v", rep)
	}
	// It counts what the loader would load.
	ex, err := tagFile(path, tax, 0.7, loc)
	loaded, read := ex.rows, ex.read
	if err != nil || len(loaded) != rep.Loaded || read != rep.Rows {
		t.Errorf("tagFile kept %d of %d (%v), the audit says %d of %d", len(loaded), read, err, rep.Loaded, rep.Rows)
	}

	tag := func(name string) TagCount {
		for _, c := range rep.Tags {
			if c.Tag == name {
				return c
			}
		}
		return TagCount{}
	}
	// Both second-hand places by category, one by its name too.
	if got := tag("thrift"); got != (TagCount{Tag: "thrift", Loaded: 2, Category: 2, Keyword: 1}) {
		t.Errorf("thrift: %+v", got)
	}
	// "Omakase" is a counter by name alone.
	if got := tag("omakase-counter"); got != (TagCount{Tag: "omakase-counter", Loaded: 1, Keyword: 1, KeywordOnly: 1}) {
		t.Errorf("omakase-counter: %+v", got)
	}
	// The closed cafe by category, the corner by its alternate.
	if got := tag("cafe"); got != (TagCount{Tag: "cafe", Loaded: 2, Category: 1, Alternate: 1}) {
		t.Errorf("cafe: %+v", got)
	}
	if rep.KeywordOnlyPlaces != 1 || !slices.Equal(rep.KeywordOnlyByRoot, []Count{{"food_and_drink", 1}}) {
		t.Errorf("keyword only: %d %v", rep.KeywordOnlyPlaces, rep.KeywordOnlyByRoot)
	}
	if rep.Leaves[0] != (Count{"historic_site", 2}) {
		t.Errorf("leaves: %v", rep.Leaves)
	}
	if !slices.Equal(rep.RegistryNames.Examples, []string{"Example Realty Llc (italian_restaurant)"}) {
		t.Errorf("registry: %+v", rep.RegistryNames)
	}
	if !slices.Equal(rep.TradeNames.Examples, []string{"Example Auto Salvage (junkyard)", "Example Realty Llc (italian_restaurant)"}) {
		t.Errorf("trade: %+v", rep.TradeNames)
	}
	if !slices.Equal(rep.AddressNames.Examples, []string{"923 Example Avenue (historic_site)", "Six Garfield Place (historic_site)"}) {
		t.Errorf("address: %+v", rep.AddressNames)
	}

	var out strings.Builder
	rep.Write(&out, 2)
	for _, want := range []string{"loaded (fire a tag) 8", "Per leaf category (2 of", "Named like a street address: 2 (25.0%)", "thrift"} {
		if !strings.Contains(out.String(), want) {
			t.Errorf("report lacks %q:\n%s", want, out.String())
		}
	}
}
