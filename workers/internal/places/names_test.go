package places

import (
	"path/filepath"
	"testing"

	"github.com/parquet-go/parquet-go"

	"github.com/MatthewJiang168977/larper/workers/internal/taxonomy"
)

// A corrected name is what gets stored. Everything read from the name (tags, chain) stays as it
// was, and so does every other place, even one with the same name.
func TestCorrectedNames(t *testing.T) {
	tax, err := taxonomy.Default()
	if err != nil {
		t.Fatal(err)
	}
	lat, lng, conf := 40.7311, -73.9966, 0.9
	was := "Greenwich Village Washington Square Park"
	row := func(id string) overtureRow {
		return overtureRow{OvertureID: id, Name: &was, Lat: &lat, Lng: &lng, Confidence: &conf,
			Hierarchy: []string{"sports_and_recreation", "park"}}
	}
	path := filepath.Join(t.TempDir(), "names.parquet")
	if err := parquet.WriteFile(path, []overtureRow{row("f452ebde-d6b8-4ed6-8aa5-6eb446418dfc"), row("another-place")}); err != nil {
		t.Fatal(err)
	}
	ex, err := tagFile(path, tax, 0.5, LocationCheck{})
	if err != nil || len(ex.rows) != 2 {
		t.Fatalf("loaded %d rows, %v", len(ex.rows), err)
	}
	if got := ex.rows[0][1]; got != "Washington Square Park" {
		t.Errorf("corrected name: got %q", got)
	}
	if got := ex.rows[1][1]; got != was {
		t.Errorf("another place's name changed to %q", got)
	}
	if ex.rows[0][6] != ex.rows[1][6] {
		t.Errorf("the chain key changed: %q, %q", ex.rows[0][6], ex.rows[1][6])
	}
}
