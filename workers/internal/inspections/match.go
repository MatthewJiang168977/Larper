package inspections

import (
	"math"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode"
)

// Matching an Overture place to an inspected restaurant. The two share no id, so it goes by
// position and name, or position, phone and one distinctive word. A phone alone isn't
// enough: a new business often takes over the old one's number ("Fountain Cafe" and "Mocha
// Hookah Cafe"), and the old one is exactly what we mustn't call open.

const (
	nameRadiusM  = 150
	phoneRadiusM = 250
	// How alike two whole names must be, from 0 to 1, when their distinctive words differ.
	similar        = 0.85
	similarIfInner = 0.6 // one name's distinctive words contain the other's
)

// Venue is one restaurant in the city's data.
type Venue struct {
	Name, Phone string
	Lat, Lng    float64
	Inspected   time.Time
}

// Place is one of ours.
type Place struct {
	ID          int64
	Name, Phone string
	Lat, Lng    float64
}

// Words too common among restaurant names to tell two apart.
var generic = wordSet(`the and of at in on a an nyc ny new york inc llc corp co restaurant
	bar cafe grill kitchen pizza pizzeria coffee deli shop food foods house lounge sports
	chinese japanese mexican thai indian italian sushi bakery bagel bagels juice halal
	cuisine express gourmet market tea ice cream chicken`)

func wordSet(s string) map[string]bool {
	m := map[string]bool{}
	for _, w := range strings.Fields(s) {
		m[w] = true
	}
	return m
}

var (
	storeNumber = regexp.MustCompile(`#\s*\d+`)
	fold        = strings.NewReplacer("á", "a", "à", "a", "é", "e", "è", "e", "ê", "e",
		"í", "i", "ó", "o", "ô", "o", "ú", "u", "ü", "u", "ñ", "n", "ç", "c",
		"'", "", "’", "", "&", " and ")
)

type name struct {
	joined      string
	distinctive map[string]bool
}

func parseName(s string) name {
	s = fold.Replace(strings.ToLower(storeNumber.ReplaceAllString(s, " ")))
	words := strings.FieldsFunc(s, func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) })
	n := name{joined: strings.Join(words, ""), distinctive: map[string]bool{}}
	for _, w := range words {
		if !generic[w] {
			n.distinctive[w] = true
		}
	}
	return n
}

func subset(a, b map[string]bool) bool {
	for w := range a {
		if !b[w] {
			return false
		}
	}
	return len(a) > 0
}

func shareWord(a, b map[string]bool) bool {
	for w := range a {
		if b[w] {
			return true
		}
	}
	return false
}

// dice is the share of letter pairs two strings have in common.
func dice(a, b string) float64 {
	x, y := []rune(a), []rune(b)
	if len(x) < 2 || len(y) < 2 {
		return 0
	}
	pairs := map[[2]rune]int{}
	for i := 1; i < len(x); i++ {
		pairs[[2]rune{x[i-1], x[i]}]++
	}
	common := 0
	for i := 1; i < len(y); i++ {
		if k := [2]rune{y[i-1], y[i]}; pairs[k] > 0 {
			pairs[k]--
			common++
		}
	}
	return 2 * float64(common) / float64(len(x)+len(y)-2)
}

func sameName(a, b name) bool {
	if a.joined == "" || b.joined == "" {
		return false
	}
	if a.joined == b.joined {
		return true
	}
	aInB, bInA := subset(a.distinctive, b.distinctive), subset(b.distinctive, a.distinctive)
	if aInB && bInA {
		return true
	}
	d := dice(a.joined, b.joined)
	return d >= similar || ((aInB || bInA) && d >= similarIfInner)
}

// digits returns a US number's last ten digits, or "".
func digits(phone string) string {
	d := []byte{}
	for _, r := range phone {
		if r >= '0' && r <= '9' {
			d = append(d, byte(r))
		}
	}
	if len(d) < 10 {
		return ""
	}
	return string(d[len(d)-10:])
}

func metres(lat1, lng1, lat2, lng2 float64) float64 {
	const perDegree = 111_000
	return math.Hypot((lat1-lat2)*perDegree, (lng1-lng2)*perDegree*math.Cos(lat1*math.Pi/180))
}

type cell struct{ lat, lng int }

// ~330 m north-south and ~250 m east-west in NYC, so a venue within phoneRadiusM is in the
// same cell or a neighbour.
const cellDegrees = 0.003

func cellOf(lat, lng float64) cell {
	return cell{int(math.Floor(lat / cellDegrees)), int(math.Floor(lng / cellDegrees))}
}

// Match returns, for each place that has one, the latest inspection date of a venue that is it.
func Match(places []Place, venues []Venue) map[int64]time.Time {
	type indexed struct {
		Venue
		name  name
		phone string
	}
	grid := map[cell][]indexed{}
	for _, v := range venues {
		c := cellOf(v.Lat, v.Lng)
		grid[c] = append(grid[c], indexed{v, parseName(v.Name), digits(v.Phone)})
	}
	out := map[int64]time.Time{}
	for _, p := range places {
		n, phone, at := parseName(p.Name), digits(p.Phone), cellOf(p.Lat, p.Lng)
		var latest []time.Time
		for dLat := -1; dLat <= 1; dLat++ {
			for dLng := -1; dLng <= 1; dLng++ {
				for _, v := range grid[cell{at.lat + dLat, at.lng + dLng}] {
					m := metres(p.Lat, p.Lng, v.Lat, v.Lng)
					byName := m <= nameRadiusM && sameName(n, v.name)
					byPhone := m <= phoneRadiusM && phone != "" && phone == v.phone && shareWord(n.distinctive, v.name.distinctive)
					if byName || byPhone {
						latest = append(latest, v.Inspected)
					}
				}
			}
		}
		if len(latest) > 0 {
			out[p.ID] = slices.MaxFunc(latest, time.Time.Compare)
		}
	}
	return out
}
