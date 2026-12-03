// destination-audit prints what a load of an Overture extract would put in front of people:
// counts per tag by evidence and per leaf category, and suspicious names. It reads the file
// and writes only to stdout; no database, no network.
//
//	cd workers && go run ./tools/destination-audit -in ../data/nyc.parquet [-min-confidence 0.7] [-top 40] [-examples 10]
//
// It lives under tools/, not cmd/, so the worker images don't carry it. The default confidence
// is the API's offer threshold; the loader itself keeps places from 0.5 (-min-confidence 0.5).
package main

import (
	"flag"
	"fmt"
	"os"

	"github.com/MatthewJiang168977/larper/workers/internal/places"
	"github.com/MatthewJiang168977/larper/workers/internal/taxonomy"
)

func main() {
	in := flag.String("in", "", "parquet file from data/extract_overture.py")
	minConf := flag.Float64("min-confidence", 0.7, "count places at least this confident")
	top := flag.Int("top", 40, "leaf categories to list (0: all)")
	examples := flag.Int("examples", 10, "example names per kind of suspicious listing")
	prefixes := flag.String("postcode-prefixes", "nyc", `as load-places: "nyc", a comma list, or empty`)
	flag.Parse()
	if *in == "" || *top < 0 || *examples < 0 {
		fmt.Fprintln(os.Stderr, "usage: destination-audit -in file.parquet")
		os.Exit(2)
	}
	tax, err := taxonomy.Default()
	if err != nil {
		fail(err)
	}
	rep, err := places.Audit(*in, tax, *minConf, places.LocationCheck{PostcodePrefixes: places.ParsePrefixes(*prefixes)}, *examples)
	if err != nil {
		fail(err)
	}
	fmt.Printf("Destination audit: %s, confidence >= %g, taxonomy v%d, before the API's trust gate\n\n", *in, *minConf, tax.Version)
	rep.Write(os.Stdout, *top)
}

func fail(err error) {
	fmt.Fprintln(os.Stderr, err)
	os.Exit(1)
}
