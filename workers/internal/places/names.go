package places

// Names Overture has wrong for a place that is really there. Only the name shown changes: the
// tags, the chain and the suspect rules still read Overture's. It takes effect when the place is
// next loaded. To go back to Overture's name, delete the line.
var correctedNames = map[string]string{
	"f452ebde-d6b8-4ed6-8aa5-6eb446418dfc": "Washington Square Park", // "Greenwich Village Washington Square Park"
	"9f9e9b09-7c57-4ada-bee0-0b257fba553a": "Union Square Park",      // "14st Union Square Park"
}

// shownName is the name to store for a place.
func shownName(id, name string) string {
	if n, ok := correctedNames[id]; ok {
		return n
	}
	return name
}
