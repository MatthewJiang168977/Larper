package places

import (
	_ "embed"
	"fmt"
	"math"
	"strconv"
	"strings"
	"unicode"
)

// The address rule (location.go) needs a postcode, and many wrong pins have none: on 2026-12-20 a Midtown deck listed "Gates of the Arctic National Park" (Alaska) 81 m away,
// from a Meta page whose whole address is "New York, NY". Dropping every park without an
// address isn't the answer: 503 of the 2,727 NYC ones have none, Central Park among them.
//
// So this rule reads the name. faraway_places.txt lists well-known places with where they
// really are, and an outdoor place or landmark with that name pinned somewhere else is
// flagged. It compares distances rather than assuming NYC, so the list holds for any metro:
// Niagara Falls is fine in Buffalo. Only outdoor and landmark categories count, because
// anything else borrows names freely (Catskill Bagel Co., the Niagara bar, Santorini Grill).
//
// Measured on the 72,102 NYC places in production at confidence 0.7 with nothing against
// them (2026-12-20): it flags 36, all reviewed by hand and all really elsewhere. Faraway names too ambiguous or obscure for a rule are listed by id
// in reported_places.txt.

// Categories (the leaf of Overture's hierarchy) whose names say where a place is.
var outdoorCategories = map[string]bool{
	"park": true, "national_park": true, "state_park": true, "beach": true, "hiking_trail": true,
	"water_park": true, "monument": true, "historic_site": true,
}

type farawayPlace struct {
	lat, lng, km float64
	atEnd        bool // the name must end with the phrase
	afterComma   bool // and punctuation must come before it
	phrases      []string
}

//go:embed faraway_places.txt
var farawayFile string

var farawayPlaces = mustParseFaraway(farawayFile)

func mustParseFaraway(s string) []farawayPlace {
	out, err := parseFaraway(s)
	if err != nil {
		panic(err) // the file is built in: the tests load it
	}
	return out
}

func parseFaraway(s string) ([]farawayPlace, error) {
	var out []farawayPlace
	for i, line := range strings.Split(s, "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		f := strings.SplitN(line, " ", 5)
		if len(f) != 5 || (f[0] != "in" && f[0] != "end" && f[0] != "comma") {
			return nil, fmt.Errorf("faraway_places.txt:%d: want \"in|end|comma lat lng km phrases\", got %q", i+1, line)
		}
		p := farawayPlace{atEnd: f[0] != "in", afterComma: f[0] == "comma"}
		for j, into := range []*float64{&p.lat, &p.lng, &p.km} {
			v, err := strconv.ParseFloat(f[j+1], 64)
			if err != nil {
				return nil, fmt.Errorf("faraway_places.txt:%d: %w", i+1, err)
			}
			*into = v
		}
		for _, phrase := range strings.Split(f[4], ",") {
			phrase = strings.TrimSpace(phrase)
			if phrase == "" || phrase != words(phrase) {
				return nil, fmt.Errorf("faraway_places.txt:%d: phrase %q must be lowercase words", i+1, phrase)
			}
			p.phrases = append(p.phrases, phrase)
		}
		out = append(out, p)
	}
	return out, nil
}

var unaccent = strings.NewReplacer("á", "a", "é", "e", "í", "i", "ó", "o", "ú", "u", "ñ", "n")

// words lowercases a name, drops Spanish accents ("Cataratas del Niágara") and turns
// everything but letters and digits into single spaces.
func words(s string) string {
	return strings.Join(strings.FieldsFunc(unaccent.Replace(strings.ToLower(s)), func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsDigit(r)
	}), " ")
}

// farawaySuspect returns why a name contradicts its pin, or "".
func farawaySuspect(name string, hierarchy []string, lat, lng float64) string {
	if len(hierarchy) == 0 || !outdoorCategories[hierarchy[len(hierarchy)-1]] {
		return ""
	}
	n := words(name)
	for _, p := range farawayPlaces {
		for _, phrase := range p.phrases {
			if p.atEnd {
				if !endsWithRegion(name, n, phrase, hierarchy[len(hierarchy)-1], p.afterComma) {
					continue
				}
			} else if !strings.Contains(" "+n+" ", " "+phrase+" ") {
				continue
			}
			if km := distanceKm(lat, lng, p.lat, p.lng); km > p.km {
				return fmt.Sprintf("name says %s, about %.0f km from its pin", phrase, km)
			}
		}
	}
	return ""
}

// endsWithRegion: does the name end by saying which region it's in? Punctuation before the
// region settles it ("Crema, Italy"). Without it, a building can be called "The
// Pennsylvania", and local places borrow some regions outright ("Plaza Puerto Rico"), so
// those are listed as comma.
func endsWithRegion(name, n, region, leaf string, afterComma bool) bool {
	before, ok := strings.CutSuffix(n, " "+region)
	if !ok {
		return false
	}
	trimmed := strings.TrimRightFunc(unaccent.Replace(strings.ToLower(name)), func(r rune) bool { return !unicode.IsLetter(r) })
	if head, ok := strings.CutSuffix(trimmed, region); ok {
		if head = strings.TrimSpace(head); strings.HasSuffix(head, ",") || strings.HasSuffix(head, ".") {
			return true
		}
	}
	return !afterComma && leaf != "historic_site" && before != "the"
}

func distanceKm(lat1, lng1, lat2, lng2 float64) float64 {
	const rad = math.Pi / 180
	dLat, dLng := (lat2-lat1)*rad, (lng2-lng1)*rad
	a := math.Pow(math.Sin(dLat/2), 2) + math.Cos(lat1*rad)*math.Cos(lat2*rad)*math.Pow(math.Sin(dLng/2), 2)
	return 2 * 6371 * math.Asin(math.Min(1, math.Sqrt(a)))
}
