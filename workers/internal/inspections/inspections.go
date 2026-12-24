// Package inspections marks the places NYC's health department has inspected: its
// restaurant inspection results (NYC Open Data, dataset 43nn-pn8j) list only restaurants
// with an active permit, and are updated daily.
//
// It is positive evidence only. Many real food places aren't in the data (most delis and
// groceries are inspected by the state), so a place with no match is never hidden.
package inspections

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const DefaultURL = "https://data.cityofnewyork.us/resource/43nn-pn8j.json"

// The city had 31,519 venues on 2026-12-21. Far fewer means the download is broken, and
// writing it would forget most of what we knew.
const minVenues = 20_000

const pageSize = 50_000

type row struct {
	Name      string `json:"dba"`
	Phone     string `json:"phone"`
	Lat       string `json:"latitude"`
	Lng       string `json:"longitude"`
	Inspected string `json:"inspected"`
}

// venue turns a row into a Venue, unless it has no point (the city writes 0) or no real
// inspection yet (it writes 1900-01-01).
func venue(r row) (Venue, bool) {
	lat, errLat := strconv.ParseFloat(r.Lat, 64)
	lng, errLng := strconv.ParseFloat(r.Lng, 64)
	if errLat != nil || errLng != nil || lat == 0 || lng == 0 || len(r.Inspected) < 10 {
		return Venue{}, false
	}
	day, err := time.Parse(time.DateOnly, r.Inspected[:10])
	if err != nil || day.Year() < 2000 {
		return Venue{}, false
	}
	return Venue{Name: r.Name, Phone: r.Phone, Lat: lat, Lng: lng, Inspected: day}, true
}

// Fetch downloads every inspected restaurant, one row each with its latest inspection.
func Fetch(ctx context.Context, client *http.Client, base string) ([]Venue, error) {
	var out []Venue
	for offset := 0; ; offset += pageSize {
		q := url.Values{
			"$select": {"camis,dba,phone,latitude,longitude,max(inspection_date) as inspected"},
			"$group":  {"camis,dba,phone,latitude,longitude"},
			"$order":  {"camis"},
			"$limit":  {strconv.Itoa(pageSize)},
			"$offset": {strconv.Itoa(offset)},
		}
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, base+"?"+q.Encode(), nil)
		if err != nil {
			return nil, err
		}
		res, err := client.Do(req)
		if err != nil {
			return nil, err
		}
		var rows []row
		if res.StatusCode != http.StatusOK {
			body, _ := io.ReadAll(io.LimitReader(res.Body, 300))
			err = fmt.Errorf("NYC Open Data: %s: %s", res.Status, body)
		} else {
			err = json.NewDecoder(res.Body).Decode(&rows)
		}
		res.Body.Close()
		if err != nil {
			return nil, err
		}
		for _, r := range rows {
			if v, ok := venue(r); ok {
				out = append(out, v)
			}
		}
		if len(rows) < pageSize {
			return out, nil
		}
	}
}

// Result counts what a run did.
type Result struct{ Venues, Places, Matched int }

// Run matches the venues against the food places loaded and records each match's date,
// clearing places that no longer match, in one transaction.
func Run(ctx context.Context, pool *pgxpool.Pool, venues []Venue) (Result, error) {
	res := Result{Venues: len(venues)}
	if len(venues) < minVenues {
		return res, fmt.Errorf("only %d inspected restaurants (expected at least %d): nothing written", len(venues), minVenues)
	}
	tx, err := pool.Begin(ctx)
	if err != nil {
		return res, err
	}
	defer tx.Rollback(ctx)
	res.Places, res.Matched, err = write(ctx, tx, venues)
	if err != nil {
		return res, err
	}
	return res, tx.Commit(ctx)
}

func write(ctx context.Context, tx pgx.Tx, venues []Venue) (places, matched int, err error) {
	rows, err := tx.Query(ctx, `
		SELECT id, name, coalesce(phone, ''), ST_Y(geom::geometry), ST_X(geom::geometry)
		FROM places WHERE categories[1] = 'food_and_drink'`)
	if err != nil {
		return 0, 0, err
	}
	ours, err := pgx.CollectRows(rows, func(r pgx.CollectableRow) (Place, error) {
		var p Place
		err := r.Scan(&p.ID, &p.Name, &p.Phone, &p.Lat, &p.Lng)
		return p, err
	})
	if err != nil {
		return 0, 0, err
	}
	ids, days := []int64{}, []time.Time{}
	for id, day := range Match(ours, venues) {
		ids, days = append(ids, id), append(days, day)
	}
	if _, err := tx.Exec(ctx, `UPDATE places SET inspected_on = NULL
		WHERE inspected_on IS NOT NULL AND NOT (id = ANY($1))`, ids); err != nil {
		return 0, 0, err
	}
	if _, err := tx.Exec(ctx, `
		UPDATE places p SET inspected_on = m.day
		FROM unnest($1::bigint[], $2::date[]) AS m(id, day)
		WHERE p.id = m.id AND p.inspected_on IS DISTINCT FROM m.day`, ids, days); err != nil {
		return 0, 0, err
	}
	return len(ours), len(ids), nil
}
