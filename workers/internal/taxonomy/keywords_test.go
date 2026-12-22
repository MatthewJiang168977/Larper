package taxonomy

import (
	"slices"
	"strings"
	"testing"
)

// Each row is a place as Overture 2026-12-16.0 files it (or as the review in
// docs/plans/destination-quality.md, F1, described it), with its hierarchy joined by ">".
func TestKeywordsStayInTheirCategories(t *testing.T) {
	const (
		gym        = "sports_and_recreation>sport_or_fitness_facility>gym"
		poke       = "food_and_drink>restaurant>pacific_rim_restaurant>polynesian_restaurant>hawaiian_restaurant>poke_restaurant"
		daySpa     = "lifestyle_services>wellness_service>spa>day_spa"
		restaurant = "food_and_drink>restaurant"
		gifts      = "shopping>specialty_store>flowers_and_gifts_store"
		hairSalon  = "lifestyle_services>personal_or_beauty_service>hair_salon"
		liquor     = "shopping>food_and_beverage_store>liquor_store"
		bar        = "food_and_drink>alcoholic_beverage_venue>bar"
		clothing   = "shopping>fashion_and_apparel_store>clothing_store"
		arts       = "arts_and_entertainment"
		park       = "sports_and_recreation>park"
	)
	cases := []struct {
		name, hierarchy, tag string
		want                 bool
	}{
		// F1, the bad examples.
		{"24 Hour Fitness", gym, "late-night", false},
		{"Red Bowl", restaurant, "bowling", false},
		{"Poke Bowl", poke, "bowling", false},
		{"Spa Diner", daySpa, "diner", false},
		{"Cafe Botanica", restaurant, "crystals", false},
		{"Botanica Gift Shop", gifts + ">gift_shop", "crystals", false},
		{"Port Authority Station Underground", arts, "underground", false},
		{"Pretty Moon Salon & Vintage Shop", hairSalon, "thrift", false},
		// F1 asked to confirm these: community gardens stay, however they are filed.
		{"Clinton Community Garden", arts, "botanical", true},
		{"East Fourth Street Community Garden", park, "botanical", true},
		{"McLeod's Community Garden", "shopping", "botanical", true},

		// late-night: somewhere to eat or drink at that hour, not a service that is open then.
		{"Hueys 24/7 Diner", "food_and_drink>casual_eatery>diner", "late-night", true},
		{"Late Night Deli and Grill", "food_and_drink>casual_eatery>delicatessen", "late-night", true},
		{"24 Hour Pawn Shop", "shopping>second_hand_store>pawn_shop", "late-night", false},
		{"Galaxy Tire Shop 24/7", "travel_and_transportation>vehicle_service>automotive_service>tire_shop", "late-night", false},
		{"Bounce Luggage Storage - 24/7 Soho", "travel_and_transportation>travel_service>luggage_storage", "late-night", false},

		// bowling
		{"Paul's Bar & Bowling", bar, "bowling", true},
		{"Big Apple Bowling", "sports_and_recreation>sport_or_recreation_club", "bowling", true},
		{"The New York Lawn Bowling Club", "sports_and_recreation>sport_league", "bowling", true},
		{"Melody Lanes", "sports_and_recreation>bowling_alley", "bowling", true}, // by category
		{"The Punch Bowl", bar + ">dive_bar", "bowling", false},
		{"Bowling Green New York", park, "bowling", false},
		{"Bilinskas Bros Bowling Shop", "shopping>specialty_store>sporting_goods_store", "bowling", false},

		// diner
		{"Cosmic Diner", "food_and_drink>restaurant>north_american_restaurant>american_restaurant", "diner", true},
		{"The Village Luncheonette", "food_and_drink>non_alcoholic_beverage_venue>coffee_shop", "diner", true},
		{"Parkway Diner", "lifestyle_services>food_service>food_delivery_service", "diner", false},

		// crystals: botanicas are real, wherever spiritual goods are filed.
		{"Reyes Botanica", gifts, "crystals", true},
		{"Botanica Guadalupe", "cultural_and_historic>religious_organization", "crystals", true},
		{"Tonalli Botanica", "arts_and_entertainment>spiritual_advising", "crystals", true},
		{"Rock Star Crystals", "shopping>fashion_and_apparel_store>jewelry_store", "crystals", true},
		{"Botanica at Widow Jane", bar + ">cocktail_bar", "crystals", false},
		{"Crystals Hair Cutters", hairSalon, "crystals", false},
		{"Botanica Garden Center", "shopping>specialty_store>hardware_home_and_garden_store>nursery_and_gardening_store", "crystals", false},

		// botanical
		{"Central Park Conservatory Garden", park, "botanical", true},
		{"Snug Harbor Cultural Center & Botanical Garden", "cultural_and_historic>cultural_center", "botanical", true},
		{"Staten Island Botanical Garden", "sports_and_recreation>sport_or_fitness_facility", "botanical", true},
		{"Brooklyn Botanic Garden - Visitor Center", "travel_and_transportation>travel_service", "botanical", true},
		{"Nubian Conservatory Of Music", "arts_and_entertainment>performing_arts_venue", "botanical", false},
		{"Harbor Conservatory", "sports_and_recreation>sport_or_fitness_facility>dance_studio", "botanical", false},
		{"Botanic Lab Cocktail Bar", bar + ">cocktail_bar", "botanical", false},
		{"Brownstone Botanical", gifts, "botanical", false},
		{"Super 8 by Wyndham Bronx Near Botanical Garden", "lodging>resort", "botanical", false},

		// thrift
		{"Awoke Vintage Brooklyn", clothing, "thrift", true},
		{"New Beginnings Thrift Store", "shopping", "thrift", true},
		{"Elizabeth Thrift Shop & More", "shopping>discount_store", "thrift", true},
		{"Housing Works", "shopping>second_hand_store", "thrift", true}, // by category
		{"Vintage Harlem Wine & Spirits", liquor, "thrift", false},
		{"Thrift Motors Inc.", "shopping>vehicle_dealer>auto_dealer", "thrift", false},
		{"Vintage Barber Shop", "lifestyle_services>personal_or_beauty_service>barber", "thrift", false},

		// underground
		{"Comedy Cellar", "arts_and_entertainment>performing_arts_venue>comedy_club", "underground", true},
		{"Cellar Dog", "arts_and_entertainment>performing_arts_venue>music_venue>jazz_and_blues_venue", "underground", true},
		{"Brooklyn Wine Cellar", bar + ">wine_bar", "underground", true},
		{"BASEMENT NY", "arts_and_entertainment>nightlife_venue>dance_club", "underground", true},
		{"Harry's Wine Cellar", liquor, "underground", false},
		{"LBC Underground", gym, "underground", false},
		{"Underground Railroad Location", "cultural_and_historic>historic_site", "underground", false},
	}
	tx := mustDefault(t)
	for _, c := range cases {
		r := tx.Tag(Place{Name: c.name, Hierarchy: strings.Split(c.hierarchy, ">")})
		if got := slices.Contains(r.Tags, c.tag); got != c.want {
			t.Errorf("%s (%s): %s = %v, want %v (tags %v)", c.name, c.hierarchy, c.tag, got, c.want, r.Tags)
		}
	}
}

func TestKeywordLimits(t *testing.T) {
	tx, err := Parse([]byte(`
dims: 4
roots: [a]
tags:
  - { id: 0, tag: open, keywords: [word] }
  - { id: 1, tag: under, keywords: [word], keywords_under: [b] }
  - { id: 2, tag: not-under, categories: [c], keywords: [word], keywords_not_under: [c] }
`))
	if err != nil {
		t.Fatal(err)
	}
	for hierarchy, want := range map[string][]string{
		"a":   {"not-under", "open"},
		"a>b": {"not-under", "open", "under"},
		"a>c": {"open"},
		"z>b": nil, // outside the roots, no keyword counts
	} {
		if got := tx.KeywordTags(Place{Name: "Word", Hierarchy: strings.Split(hierarchy, ">")}); !slices.Equal(got, want) {
			t.Errorf("%s: keyword tags %v, want %v", hierarchy, got, want)
		}
	}
	// The limit is on keywords only: the category still fires the tag.
	if r := tx.Tag(Place{Name: "Word", Hierarchy: []string{"a", "c"}}); !slices.Contains(r.Tags, "not-under") {
		t.Errorf("tags %v, want not-under by category", r.Tags)
	}
	if _, err := Parse([]byte("dims: 4\ntags:\n  - { id: 0, tag: x, categories: [c], keywords_under: [b] }\n")); err == nil {
		t.Error("accepted a keyword limit on a tag with no keywords")
	}
}
