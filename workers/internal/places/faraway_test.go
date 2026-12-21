package places

import (
	"strings"
	"testing"
)

const midtownLat, midtownLng = 40.754386, -73.984510 // where Overture put the Arctic

func TestFarawaySuspect(t *testing.T) {
	cases := []struct {
		name, leaf string
		flagged    bool
	}{
		// Names and categories as production has them: flagged.
		{"Gates of the Arctic National Park", "national_park", true},
		{"Niagara Falls State Park, USA", "park", true},
		{"Cataratas del Niagara", "historic_site", true},
		{"Kaaterskill Falls, Catskill Mountains New York", "park", true},
		{"FDR State Park Yorktown Heights, NY", "park", true},
		{"Eagle Beach, Aruba", "beach", true},
		{"Grand Anse Beach. Grenada", "beach", true},
		{"Nikki Beach, South Beach, Fl", "beach", true},
		{"Fort Walton Beach Florida", "beach", true},
		{"Dorney Park Pennsylvania.", "park", true},
		{"Villa Albergoni: Crema, Italy", "historic_site", true},
		{"Lincoln Memorial Washington DC", "monument", true},
		{"Lincoln Memorial, Washington, D.C.", "monument", true},
		{"Cataratas del Niágara", "park", true},
		{"Playa Del Carmen, Mexico", "beach", true},
		{"Cancún, México", "beach", true},
		// Businesses borrow faraway names: kept.
		{"Niagara", "dive_bar", false},
		{"The Adirondack", "beer_bar", false},
		{"Catskill Bagel Co.", "bagel_shop", false},
		{"Bear Mountain Bakery", "bakery", false},
		{"Santorini Grill", "greek_restaurant", false},
		{"Niagara Falls State Park Tours", "tour_operator", false},
		// Local outdoor places and buildings that sound faraway: kept.
		{"Franklin D. Roosevelt Four Freedoms State Park", "park", false},
		{"FDR Dyckman Park", "park", false},
		{"South Beach", "beach", false}, // Staten Island
		{"Virginia Park", "park", false},
		{"Seton Falls Park", "park", false},
		{"Yellowstone Boulevard", "historic_site", false},
		{"The Pennsylvania", "historic_site", false},
		{"The Colorado", "historic_site", false},
		{"Rushmore", "historic_site", false},
		{"Little Italy", "park", false},
		{"Plaza Puerto Rico", "park", false},
		{"Parque Mexico", "park", false},
		{"Maine Monument", "historic_site", false},
		{"Eisenhower Park", "park", false}, // too common a name on its own
		{"Central Park", "park", false},
		{"Gantry Plaza State Park", "state_park", false},
		{"", "park", false},
	}
	for _, c := range cases {
		got := farawaySuspect(c.name, []string{"root", c.leaf}, midtownLat, midtownLng)
		if (got != "") != c.flagged {
			t.Errorf("%q (%s): got %q, want flagged=%v", c.name, c.leaf, got, c.flagged)
		}
	}
	if got := farawaySuspect("Cinque Terre, Italy", nil, midtownLat, midtownLng); got != "" {
		t.Errorf("no category: got %q", got)
	}
}

// The rule compares distances, so the real places pass, in any metro.
func TestFarawayKeepsThePlaceWhereItReallyIs(t *testing.T) {
	cases := []struct {
		name     string
		lat, lng float64
	}{
		{"Gates of the Arctic National Park", 67.9, -152.0},
		{"Niagara Falls State Park", 43.086, -79.067},
		{"Jones Beach", 40.594, -73.505},
		{"Great Falls, Paterson, New Jersey", 40.9166, -74.1816},
		{"South Beach, Miami, Florida", 25.782, -80.131},
		{"Waikiki Beach, Hawaii", 21.276, -157.827},
		{"Virginia Beach Virginia", 36.853, -75.978},
		{"Presque Isle, Pennsylvania", 42.158, -80.115},
		{"Playa Del Carmen, Mexico", 20.629, -87.074},
		{"Paradise Beach, Carriacou, Grenada", 12.48, -61.45},
	}
	for _, c := range cases {
		if got := farawaySuspect(c.name, []string{"park"}, c.lat, c.lng); got != "" {
			t.Errorf("%s: flagged %q at its real location", c.name, got)
		}
	}
}

// The loader's whole decision: the bug as Overture has it (no postcode, no street), the
// allow list, and an id no rule catches.
func TestSuspectAppliesTheFarawayRule(t *testing.T) {
	nyc := LocationCheck{PostcodePrefixes: NYCPostcodePrefixes}
	row := func(id, name, leaf string) overtureRow {
		lat, lng := midtownLat, midtownLng
		return overtureRow{OvertureID: id, Name: &name, Lat: &lat, Lng: &lng, Hierarchy: []string{"sports_and_recreation", "park", leaf}}
	}
	arctic := row("8adc587f-6832-4eca-bab2-db66b676ce18", "Gates of the Arctic National Park", "national_park")
	if got := suspect(nyc, arctic); got != "name says gates of the arctic, about 5436 km from its pin" {
		t.Errorf("the Arctic park: got %q", got)
	}
	zip := "10018" // Niagara Falls State Park really has this one
	r := row("x", "Niagara Falls State Park, USA", "park")
	r.Postcode = &zip
	if got := suspect(nyc, r); got == "" {
		t.Error("a local postcode doesn't make Niagara Falls local")
	}
	if got := suspect(nyc, row("b8d17c91-6a77-4bd4-a490-d3a2c9b47bd6", "Eagle Beach, Aruba", "beach")); got != "" {
		t.Errorf("an allowed id passes every rule, got %q", got)
	}
	if got := suspect(nyc, row("19cb99a2-5a15-4a22-bebb-4ca8c6a60fb0", "Rooster Comb Mountain", "park")); !strings.HasPrefix(got, "reported: ") {
		t.Errorf("Rooster Comb Mountain: got %q", got)
	}
	if got := suspect(nyc, row("x", "Central Park", "park")); got != "" {
		t.Errorf("a park with no address: got %q", got)
	}
}

func TestParseFaraway(t *testing.T) {
	for _, bad := range []string{
		"near 1 2 3 x", "in 1 2 x", "in 1 2 z phrase", "in 1 2 3 Upper Case", "in 1 2 3 a,,b", "in 1 2 3 st. x",
	} {
		if _, err := parseFaraway(bad); err == nil {
			t.Errorf("%q should be rejected", bad)
		}
	}
	got, err := parseFaraway("# note\n\nend 1.5 -2 30 new place, other\n")
	if err != nil || len(got) != 1 || !got[0].atEnd || got[0].lng != -2 || len(got[0].phrases) != 2 {
		t.Errorf("got %+v, %v", got, err)
	}
}
