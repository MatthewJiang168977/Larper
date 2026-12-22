package taxonomy

import (
	"slices"
	"testing"
)

// The examples the rule was agreed from: historic_site listings in Overture 2026-12-16.0.
func TestHistoricSitesWorthVisiting(t *testing.T) {
	cases := []struct {
		name, id string
		want     bool
	}{
		{name: "AIDS Memorial", want: true},
		{name: "Giuseppe Verdi Statue", want: true},
		{name: "Fort Tilden", want: true},
		{name: "Roosevelt Island Lighthouse", want: true},
		{name: "Meadowport Arch", want: true},
		{name: "Lambert Castle", want: true},
		{name: "Theodore Roosevelt Birthplace National Historic Site", want: true},
		{name: "Colgate Clock", want: true},
		{name: "Fort Lee Police Memorial Square", want: true}, // "memorial", not "fort lee"
		{name: "South Street Seaport Museum Lighthouse", want: true},
		{name: "Hall of Fame for Great Americans", id: "43f029c4-1221-4a95-9e7c-dc1776ce6bc7", want: true},

		// Plain names, listed by id.
		{name: "Empire State Building", id: "91b41dc1-59cb-4822-af8b-bb45d3b96f42", want: true},
		{name: "Flatiron Building", id: "c2a00359-6555-474d-848c-8dbc3da71929", want: true},
		{name: "Unisphere", id: "e035e6a8-6133-428b-b044-90584540afde", want: true},
		{name: "The Dakota", id: "b14fad50-112a-464b-8b4c-d6eb90790dff", want: true},
		{name: "Weehawken Dueling Grounds", id: "01c01eb0-f802-453c-bacb-e5498a9ef9a3", want: true},
		{name: "Graffiti Hall of Fame", id: "fe5fb419-90bd-48bd-93e1-c27ec13ab651", want: true},
		{name: "The Dakota", id: "some-other-place", want: false},

		// Buildings.
		{name: "The Willow"},
		{name: "520 West End Avenue"},
		{name: "Siena Condominium"},
		{name: "Rochdale Village"},
		{name: "1040 Fifth Avenue"},
		{name: "Hallmark House"},
		{name: "Sand Castle Oceanfront"},
		{name: "The Post on Fort"},
		{name: "Fort Place Cooperative"},
		{name: "AVA Fort Greene"},
		{name: "Fortune Society - Castle Gardens"}, // supportive housing
		{name: "Fort Tryon Gardens"},
		{name: "Fort Independence"},
		{name: "200 Fort Washington Avenue"},
		{name: "Milbank LLP"},
		{name: "Amboy Road"},
		{name: "Howland Hook Marine Terminal"},
		{name: "Atlantic Beach Bridge"},
		// Private homes, districts and streets.
		{name: "Schinasi Mansion"},
		{name: "Wyckoff-Bennett Homestead"},
		{name: "Audubon Terrace Historic District"},
		{name: "Fort Greene Historic District"},
		{name: "Patchin Place"},
		{name: "Fort Totten Historic District"},
		{name: "Washington Square Arch Historic District"},
		{name: "Fort Hamilton Parkway"},
		{name: "Castle Hill Road"},
		{name: "Fort Washington Place"},
		{name: "Memorial Drive"},
		{name: "Castle Computers, Taxes, Insurance & Travel"},
	}
	tx := mustDefault(t)
	site := []string{"cultural_and_historic", "historic_site"}
	for _, c := range cases {
		r := tx.Tag(Place{ID: c.id, Name: c.name, Hierarchy: site})
		if got := slices.Contains(r.Tags, "historic"); got != c.want {
			t.Errorf("%s: historic = %v, want %v", c.name, got, c.want)
		}
		if !c.want && r.Vec != nil {
			t.Errorf("%s: still loaded, with %v", c.name, r.Tags)
		}
	}
}

func TestOtherHistoricCategories(t *testing.T) {
	tx := mustDefault(t)
	for _, leaf := range []string{"monument", "fort", "lighthouse"} {
		if r := tx.Tag(Place{Name: "Battery Weed", Hierarchy: []string{"cultural_and_historic", leaf}}); !slices.Contains(r.Tags, "historic") {
			t.Errorf("%s: tags %v, want historic", leaf, r.Tags)
		}
	}
	r := tx.Tag(Place{Name: "Permanent Mission of Qatar", Hierarchy: []string{"cultural_and_historic", "historic_mission"}})
	if r.Vec != nil {
		t.Errorf("diplomatic mission tagged %v", r.Tags)
	}
	// As an alternate the same test applies.
	museum := Place{Name: "The Willow", Hierarchy: []string{"arts_and_entertainment", "museum"}, Alternates: []string{"historic_site"}}
	if r := tx.Tag(museum); slices.Contains(r.Tags, "historic") || !slices.Contains(r.Tags, "museum") {
		t.Errorf("tags %v, want museum and not historic", r.Tags)
	}
}
