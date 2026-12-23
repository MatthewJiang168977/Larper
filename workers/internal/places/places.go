// Package places loads Overture extracts into Postgres: tag each place with the
// niche taxonomy, upsert the quest-worthy ones, mark their geohash5 areas as
// ingested, and recompute area/chain stats. Shared by the load-places bulk loader
// and the ingest-worker, so both paths produce identical rows.
package places

import (
	"context"
	"fmt"
	"io"
	"os"
	"slices"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/parquet-go/parquet-go"

	"github.com/MatthewJiang168977/larper/workers/internal/stats"
	"github.com/MatthewJiang168977/larper/workers/internal/taxonomy"
)

// Columns written by overture_extract.sql.
type overtureRow struct {
	OvertureID string   `parquet:"overture_id"`
	Name       *string  `parquet:"name"`
	Lng        *float64 `parquet:"lng"`
	Lat        *float64 `parquet:"lat"`
	Confidence *float64 `parquet:"confidence"`
	Hierarchy  []string `parquet:"hierarchy,list"`
	Alternates []string `parquet:"alternates,list"`
	Brand      *string  `parquet:"brand"`
	Website    *string  `parquet:"website"`
	Instagram  *string  `parquet:"instagram"`
	Phone      *string  `parquet:"phone"`
	Postcode   *string  `parquet:"postcode"`
	Street     *string  `parquet:"street"`
	// For the closure rules (closed.go).
	BasicCategory *string `parquet:"basic_category"`
	// open, permanently_closed, temporarily_closed or unvouched (overture_extract.sql).
	// Nil in a file extracted before the column existed, which held only open places.
	Status *string `parquet:"status"`
}

type Options struct {
	Path    string // parquet file from Extract or data/extract_overture.py
	Release string // Overture release it came from
	MinConf float64
	// MarkOnly, when set, is exactly the set of geohash5 areas to mark ingested: the
	// ingest-worker's one requested cell, even if it held no quest-worthy places (a
	// river). Unset (bulk loads), every area a place landed in is marked. Either way,
	// stats are recomputed for every area a place landed in.
	MarkOnly []string
	// Box is the area the file covers completely. Set, a place already loaded there that
	// the file doesn't list is flagged as gone (retire.go). Nil when the file's coverage
	// isn't known (load-places -in): then only places it says are closed are flagged.
	Box *Box
	// Location flags places whose address contradicts their point (location.go).
	Location LocationCheck
}

type Result struct {
	Read, Kept int
	// Places loaded before and now flagged: closed, no longer in Overture, or left without
	// a tag by the taxonomy.
	Closed, Gone, Untagged int
	Areas                  []string // geohash5 areas whose stats were recomputed (places landed there)
}

// Load runs the whole pipeline for one extract file.
func Load(ctx context.Context, pool *pgxpool.Pool, tax *taxonomy.Taxonomy, o Options) (Result, error) {
	ex, err := tagFile(o.Path, tax, o.MinConf, o.Location)
	if err != nil {
		return Result{}, err
	}
	if err := syncTags(ctx, pool, tax); err != nil {
		return Result{}, err
	}
	res, err := upsert(ctx, pool, ex, o)
	if err != nil {
		return Result{}, err
	}
	if err := stats.Recompute(ctx, pool, res.Areas); err != nil {
		return Result{}, err
	}
	return res, nil
}

func str(p *string) string {
	if p == nil {
		return ""
	}
	return *p
}

func ptr(s string) *string { return &s }

// orNull keeps NULLs NULL in the COPY instead of turning them into "".
func orNull(p *string) any {
	if p == nil || *p == "" {
		return nil
	}
	return *p
}

// extracted is a file's rows ready to load, and the status of every place in it.
type extracted struct {
	rows   [][]any
	read   int
	status map[string]string // Overture id -> open, permanently_closed, ...
	// Listed places the taxonomy gives no tag, so the merge won't touch them (retire.go).
	untagged map[string]bool
}

// tagFile streams the parquet file and returns copy-ready rows for places that
// fire at least one tag, each with why its point is suspect (NULL if it isn't).
func tagFile(path string, tax *taxonomy.Taxonomy, minConf float64, loc LocationCheck) (extracted, error) {
	out := extracted{status: map[string]string{}, untagged: map[string]bool{}}
	read, err := eachRow(path, func(p overtureRow) {
		out.status[p.OvertureID] = status(p)
		if untagged(p, tax) {
			out.untagged[p.OvertureID] = true
		}
		res, ok := tagRow(p, tax, minConf)
		if !ok {
			return
		}
		out.rows = append(out.rows, []any{
			p.OvertureID, shownName(p.OvertureID, *p.Name), *p.Lng, *p.Lat, p.Hierarchy, orNull(p.Brand),
			taxonomy.ChainKey(*p.Name, str(p.Brand)),
			res.Tags, taxonomy.VectorLiteral(res.Vec), float32(*p.Confidence),
			orNull(p.Website), orNull(p.Instagram), orNull(p.Phone),
			orNull(ptr(suspect(loc, p))),
		})
	})
	out.read = read
	return out, err
}

// eachRow streams the parquet file's rows to fn and returns how many it read.
func eachRow(path string, fn func(overtureRow)) (int, error) {
	f, err := os.Open(path)
	if err != nil {
		return 0, err
	}
	defer f.Close()

	r := parquet.NewGenericReader[overtureRow](f)
	defer r.Close()

	read := 0
	buf := make([]overtureRow, 4096)
	for {
		n, err := r.Read(buf)
		for _, p := range buf[:n] {
			read++
			fn(p)
		}
		if err == io.EOF {
			return read, nil
		}
		if err != nil {
			return read, err
		}
	}
}

func status(p overtureRow) string {
	if p.Status == nil {
		return "open"
	}
	return *p.Status
}

// usable reports whether a row is open and has what a load needs, at enough confidence.
func usable(p overtureRow, minConf float64) bool {
	return status(p) == "open" && p.Name != nil && p.Lng != nil && p.Lat != nil && p.Confidence != nil && *p.Confidence >= minConf
}

// tagRow is the loader's keep rule: a usable row that fires at least one tag.
func tagRow(p overtureRow, tax *taxonomy.Taxonomy, minConf float64) (taxonomy.Result, bool) {
	if !usable(p, minConf) {
		return taxonomy.Result{}, false
	}
	res := tax.Tag(taxonomy.Place{ID: p.OvertureID, Name: *p.Name, Hierarchy: p.Hierarchy, Alternates: p.Alternates})
	return res, res.Vec != nil
}

// untagged reports whether the taxonomy gives a listed place no tag, whatever its status
// or confidence.
func untagged(p overtureRow, tax *taxonomy.Taxonomy) bool {
	return p.Name != nil && tax.Tag(taxonomy.Place{ID: p.OvertureID, Name: *p.Name, Hierarchy: p.Hierarchy, Alternates: p.Alternates}).Vec == nil
}

// suspect is why a place never reaches a deck, or "": the reported list, then the
// address rule (location.go), then the faraway names (faraway.go), then the closure rules
// (closed.go). An allowed place in reported_places.txt passes all three rules.
func suspect(loc LocationCheck, p overtureRow) string {
	if s := loc.Suspect(p.OvertureID, str(p.Postcode), str(p.Street)); s != "" {
		return s
	}
	if _, ok := allowed[p.OvertureID]; ok {
		return ""
	}
	if p.Lat != nil && p.Lng != nil {
		if s := farawaySuspect(str(p.Name), p.Hierarchy, *p.Lat, *p.Lng); s != "" {
			return s
		}
	}
	return closedSuspect(str(p.Name), str(p.Website), str(p.BasicCategory))
}

// syncTags publishes the slot -> tag mapping so the API can build taste vectors
// with the same layout as place vectors.
func syncTags(ctx context.Context, pool *pgxpool.Pool, tax *taxonomy.Taxonomy) error {
	var slots []int32
	var names []string
	for _, s := range tax.Slots() {
		slots = append(slots, int32(s))
		names = append(names, tax.TagName(s))
	}
	_, err := pool.Exec(ctx, `
		INSERT INTO tags (slot, tag) SELECT * FROM unnest($1::int[], $2::text[])
		ON CONFLICT (slot) DO UPDATE SET tag = EXCLUDED.tag`, slots, names)
	if err != nil {
		return fmt.Errorf("tags: %w", err)
	}
	return nil
}

// upsert COPYs rows into a temp table, merges them into places and retires the places that
// closed or went away, in one transaction. Result.Areas are the geohash5 areas touched.
func upsert(ctx context.Context, pool *pgxpool.Pool, ex extracted, o Options) (Result, error) {
	res := Result{Read: ex.read, Kept: len(ex.rows)}
	tx, err := pool.Begin(ctx)
	if err != nil {
		return res, err
	}
	defer tx.Rollback(ctx)

	if _, err := tx.Exec(ctx, `CREATE TEMP TABLE stage (
		overture_id text, name text, lng float8, lat float8, categories text[], brand text,
		chain_key text, tags text[], tag_vec text, confidence real,
		website text, instagram text, phone text, location_suspect text) ON COMMIT DROP`); err != nil {
		return res, err
	}
	cols := []string{"overture_id", "name", "lng", "lat", "categories", "brand", "chain_key", "tags", "tag_vec", "confidence",
		"website", "instagram", "phone", "location_suspect"}
	if _, err := tx.CopyFrom(ctx, pgx.Identifier{"stage"}, cols, pgx.CopyFromRows(ex.rows)); err != nil {
		return res, fmt.Errorf("copy: %w", err)
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO places (overture_id, name, geom, categories, brand, chain_key, tags, tag_vec, confidence,
		                    website, instagram, phone, location_suspect)
		SELECT overture_id, name, ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography,
		       categories, brand, chain_key, tags, tag_vec::vector, confidence, website, instagram, phone,
		       location_suspect
		FROM stage
		ON CONFLICT (overture_id) DO UPDATE SET
		  name = EXCLUDED.name, geom = EXCLUDED.geom, categories = EXCLUDED.categories,
		  brand = EXCLUDED.brand, chain_key = EXCLUDED.chain_key, tags = EXCLUDED.tags,
		  tag_vec = EXCLUDED.tag_vec, confidence = EXCLUDED.confidence, website = EXCLUDED.website,
		  instagram = EXCLUDED.instagram, phone = EXCLUDED.phone,
		  location_suspect = EXCLUDED.location_suspect, updated_at = now()`); err != nil {
		return res, fmt.Errorf("merge: %w", err)
	}

	var touched []string
	if err := tx.QueryRow(ctx, `
		SELECT coalesce(array_agg(DISTINCT ST_GeoHash(ST_SetSRID(ST_MakePoint(lng, lat), 4326), 5)), '{}')
		FROM stage`).Scan(&touched); err != nil {
		return res, fmt.Errorf("areas: %w", err)
	}
	mark := touched
	if o.MarkOnly != nil {
		mark = o.MarkOnly
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO areas_ingested (geohash5, source_release) SELECT unnest($2::text[]), $1
		ON CONFLICT (geohash5) DO UPDATE SET source_release = EXCLUDED.source_release, ingested_at = now()`,
		o.Release, mark); err != nil {
		return res, fmt.Errorf("mark areas: %w", err)
	}
	retired, err := retire(ctx, tx, ex.status, ex.untagged, o)
	if err != nil {
		return res, fmt.Errorf("retire: %w", err)
	}
	res.Closed, res.Gone, res.Untagged = retired.closed, retired.gone, retired.untagged
	res.Areas = slices.Compact(slices.Sorted(slices.Values(append(touched, retired.areas...))))
	return res, tx.Commit(ctx)
}
