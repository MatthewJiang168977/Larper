// The destination audit (docs/plans/destination-quality.md, fix G): what a load of an extract
// would put in front of people, counted with the loader's own keep rule and taxonomy.
// Reads one parquet file and nothing else. It counts the loaded set before the API's trust gate
// (apps/api/src/quests/eligibility.ts), which drops more at deck time.
package places

import (
	"cmp"
	"fmt"
	"io"
	"maps"
	"regexp"
	"slices"
	"strings"

	"github.com/MatthewJiang168977/larper/workers/internal/taxonomy"
)

// Heuristics for review, not rules: nothing is dropped because it matches one.
var (
	// A business-registry form at the end of a name: "Black Rock Realty Llc".
	registryName = regexp.MustCompile(`(?i)\b(inc|llc|llp|corp|ltd|pllc)\b[\s.]*$`)
	// A trade or office service in the name of a place filed as somewhere to go.
	tradeName = regexp.MustCompile(`(?i)\b(plumb(ing|ers?)|heating|hvac|electric(al|ians?)|contractors?|construction|roofing|locksmith|insurance|attorneys?|law (office|firm)|accounting|tax service|realty|real estate|dent(al|ist)|clinic|storage|laundromat|dry[- ]?clean(ers?|ing)?|auto (repair|salvage|parts|wreck(ers|ing))|junk|salvage|recycling)\b`)
	// A name that is a street address: "923 Fifth Avenue", "Six Garfield", "155 Attorney Street".
	numberedStreet = regexp.MustCompile(`(?i)^(\d+[a-z]?(-\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\s+([\w.'-]+\s+){0,3}(street|st|avenue|ave|road|rd|place|boulevard|blvd|drive|lane|court|terrace|broadway|square|park west|park south)\.?$`)
)

// TagCount is how many loaded places carry a tag, by how they earned it. A place can earn one
// tag several ways, so the three can add up to more than Loaded.
type TagCount struct {
	Tag                                  string
	Loaded, Category, Alternate, Keyword int
	// KeywordOnly: neither its categories nor its alternates would have given the tag.
	KeywordOnly int
}

type Count struct {
	Name string
	N    int
}

// Finding is one kind of suspicious listing among the loaded places.
type Finding struct {
	N      int
	ByLeaf []Count
	// Examples are "name (leaf category)", the first in name order.
	Examples []string
}

type AuditReport struct {
	// Rows in the file; Usable have a name, a point and enough confidence; Loaded also fire a tag.
	Rows, Usable, Loaded int
	// Suspect: loaded, but flagged by location.go, faraway.go or closed.go, so never offered.
	Suspect int
	// KeywordOnlyPlaces are loaded only because of their name; by Overture root.
	KeywordOnlyPlaces int
	KeywordOnlyByRoot []Count
	Tags              []TagCount
	Leaves            []Count
	RegistryNames     Finding
	TradeNames        Finding
	AddressNames      Finding
	NoWebsite         int
}

// evidence splits one place's tags by what fired them, by asking the taxonomy about each part
// of the place alone (an empty name matches no keyword; keywords need only the root).
func evidence(tax *taxonomy.Taxonomy, p taxonomy.Place) (category, alternate, keyword map[string]bool) {
	set := func(r taxonomy.Result) map[string]bool {
		m := map[string]bool{}
		for _, t := range r.Tags {
			m[t] = true
		}
		return m
	}
	category = set(tax.Tag(taxonomy.Place{Hierarchy: p.Hierarchy}))
	alternate = set(tax.Tag(taxonomy.Place{Alternates: p.Alternates}))
	keyword = map[string]bool{}
	if len(p.Hierarchy) > 0 {
		root := p.Hierarchy[:1]
		keyword = set(tax.Tag(taxonomy.Place{Name: p.Name, Hierarchy: root}))
		for t := range set(tax.Tag(taxonomy.Place{Hierarchy: root})) {
			delete(keyword, t)
		}
	}
	return category, alternate, keyword
}

type finding struct {
	n        int
	leaves   map[string]int
	examples []string
}

func (f *finding) add(name, leaf string) {
	if f.leaves == nil {
		f.leaves = map[string]int{}
	}
	f.n++
	f.leaves[leaf]++
	f.examples = append(f.examples, name+" ("+leaf+")")
}

func (f *finding) done(examples int) Finding {
	slices.Sort(f.examples)
	return Finding{N: f.n, ByLeaf: ranked(f.leaves), Examples: f.examples[:min(examples, len(f.examples))]}
}

// ranked sorts counts largest first, then by name, so the report is the same on every run.
func ranked(m map[string]int) []Count {
	out := make([]Count, 0, len(m))
	for _, k := range slices.Sorted(maps.Keys(m)) {
		out = append(out, Count{k, m[k]})
	}
	slices.SortStableFunc(out, func(a, b Count) int { return cmp.Compare(b.N, a.N) })
	return out
}

// Audit reads an extract and reports what a load at minConf would hold.
func Audit(path string, tax *taxonomy.Taxonomy, minConf float64, loc LocationCheck, examples int) (AuditReport, error) {
	var rep AuditReport
	tags := map[string]*TagCount{}
	leaves, keywordRoots := map[string]int{}, map[string]int{}
	var registry, trade, address finding

	rows, err := eachRow(path, func(p overtureRow) {
		if !usable(p, minConf) {
			return
		}
		rep.Usable++
		res, ok := tagRow(p, tax, minConf)
		if !ok {
			return
		}
		rep.Loaded++
		if suspect(loc, p) != "" {
			rep.Suspect++
		}
		name := strings.TrimSpace(*p.Name)
		leaf, root := "(none)", "(none)"
		if n := len(p.Hierarchy); n > 0 {
			leaf, root = p.Hierarchy[n-1], p.Hierarchy[0]
		}
		leaves[leaf]++

		category, alternate, keyword := evidence(tax, taxonomy.Place{Name: *p.Name, Hierarchy: p.Hierarchy, Alternates: p.Alternates})
		byName := true
		for _, t := range res.Tags {
			c := tags[t]
			if c == nil {
				c = &TagCount{Tag: t}
				tags[t] = c
			}
			c.Loaded++
			if category[t] {
				c.Category++
			}
			if alternate[t] {
				c.Alternate++
			}
			if keyword[t] {
				c.Keyword++
			}
			if !category[t] && !alternate[t] {
				c.KeywordOnly++
			} else {
				byName = false
			}
		}
		if byName {
			rep.KeywordOnlyPlaces++
			keywordRoots[root]++
		}

		if registryName.MatchString(name) {
			registry.add(name, leaf)
		}
		if tradeName.MatchString(name) {
			trade.add(name, leaf)
		}
		if numberedStreet.MatchString(name) {
			address.add(name, leaf)
		}
		if str(p.Website) == "" {
			rep.NoWebsite++
		}
	})
	if err != nil {
		return AuditReport{}, err
	}
	rep.Rows = rows
	rep.Leaves, rep.KeywordOnlyByRoot = ranked(leaves), ranked(keywordRoots)
	for _, t := range slices.Sorted(maps.Keys(tags)) {
		rep.Tags = append(rep.Tags, *tags[t])
	}
	slices.SortStableFunc(rep.Tags, func(a, b TagCount) int { return cmp.Compare(b.Loaded, a.Loaded) })
	rep.RegistryNames, rep.TradeNames, rep.AddressNames = registry.done(examples), trade.done(examples), address.done(examples)
	return rep, nil
}

// Write prints the report as text. leaves limits the leaf-category list (0: all of them).
func (r AuditReport) Write(w io.Writer, leaves int) {
	pct := func(n int) string {
		if r.Loaded == 0 {
			return "0%"
		}
		return fmt.Sprintf("%.1f%%", 100*float64(n)/float64(r.Loaded))
	}
	fmt.Fprintf(w, "Rows %d, usable at this confidence %d, loaded (fire a tag) %d\n", r.Rows, r.Usable, r.Loaded)
	fmt.Fprintf(w, "Loaded but location-suspect or closed (never offered): %d\n", r.Suspect)
	fmt.Fprintf(w, "Loaded without a website: %d (%s)\n", r.NoWebsite, pct(r.NoWebsite))
	fmt.Fprintf(w, "Loaded only because of the name: %d (%s)\n", r.KeywordOnlyPlaces, pct(r.KeywordOnlyPlaces))
	for _, c := range r.KeywordOnlyByRoot {
		fmt.Fprintf(w, "  %6d  %s\n", c.N, c.Name)
	}

	fmt.Fprintf(w, "\nPer tag (loaded places; by category, alternate, keyword; keyword-only)\n")
	fmt.Fprintf(w, "  %-24s %7s %8s %9s %7s %12s\n", "tag", "loaded", "category", "alternate", "keyword", "keyword-only")
	for _, t := range r.Tags {
		fmt.Fprintf(w, "  %-24s %7d %8d %9d %7d %12d\n", t.Tag, t.Loaded, t.Category, t.Alternate, t.Keyword, t.KeywordOnly)
	}

	shown := r.Leaves
	if leaves > 0 && len(shown) > leaves {
		shown = shown[:leaves]
	}
	fmt.Fprintf(w, "\nPer leaf category (%d of %d)\n", len(shown), len(r.Leaves))
	for _, c := range shown {
		fmt.Fprintf(w, "  %6d  %5s  %s\n", c.N, pct(c.N), c.Name)
	}

	for _, s := range []struct {
		title string
		f     Finding
	}{
		{"Registry names (ending Inc, LLC, Corp, Ltd)", r.RegistryNames},
		{"Trade or service words in the name", r.TradeNames},
		{"Named like a street address", r.AddressNames},
	} {
		fmt.Fprintf(w, "\n%s: %d (%s)\n", s.title, s.f.N, pct(s.f.N))
		for _, c := range s.f.ByLeaf[:min(8, len(s.f.ByLeaf))] {
			fmt.Fprintf(w, "  %6d  %s\n", c.N, c.Name)
		}
		for _, e := range s.f.Examples {
			fmt.Fprintf(w, "    e.g. %s\n", e)
		}
	}
}
