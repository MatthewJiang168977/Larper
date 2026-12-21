package places

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// A load only updates the places its extract lists as open, so a place that closed or left
// Overture used to stay as it was, in decks for good. On 2026-12-20, 3,685 of the 72,102 NYC
// places production could offer were closed (1,715) or gone (1,970) in release 2026-12-16.0.
//
// So after the merge, places already loaded and not in the new extract as open are flagged
// in places.location_suspect, like a mislocated one: the row stays (quests point at it) but
// never reaches a deck or the area stats. A place that comes back as open is unflagged by
// its next load. An allowed place (reported_places.txt) is never flagged.
//
// Unvouched Foursquare listings that are already loaded are left alone: Overture still lists
// them and doesn't say they closed.

// A new release drops a few percent of places (2.7% of NYC's from September to December
// 2026). Far more than that means the extract is cut short or the wrong one, and hiding a
// city's places is worse than failing the load.
const (
	maxGoneShare = 0.10
	minGoneLimit = 50 // in a small area a few places are a large share
)

type retired struct {
	closed, gone int
	areas        []string // geohash5 areas that lost a place
}

// retireReason returns why an already loaded place should be flagged, or "".
func retireReason(id string, status map[string]string, inBox bool, release string) (reason string, gone bool) {
	if _, ok := allowed[id]; ok {
		return "", false
	}
	switch s, listed := status[id]; {
	case s == "permanently_closed":
		return "closed: Overture says permanently", false
	case s == "temporarily_closed":
		return "closed: Overture says temporarily", false
	case !listed && inBox:
		return "gone: not in Overture " + release, true
	}
	return "", false
}

func retire(ctx context.Context, tx pgx.Tx, status map[string]string, o Options) (retired, error) {
	var out retired
	closed := []string{}
	for id, s := range status {
		if s == "permanently_closed" || s == "temporarily_closed" {
			closed = append(closed, id)
		}
	}
	box := Box{MinLng: 1, MaxLng: -1} // empty
	if o.Box != nil {
		box = *o.Box
	}
	// The box is half-open, as in overture_extract.sql.
	rows, err := tx.Query(ctx, `
		SELECT overture_id, left(geohash6, 5), in_box FROM (
		  SELECT overture_id, geohash6,
		         ST_X(geom::geometry) >= $2 AND ST_X(geom::geometry) < $3
		         AND ST_Y(geom::geometry) >= $4 AND ST_Y(geom::geometry) < $5 AS in_box
		  FROM places WHERE location_suspect IS NULL) p
		WHERE in_box OR overture_id = ANY($1)`,
		closed, box.MinLng, box.MaxLng, box.MinLat, box.MaxLat)
	if err != nil {
		return out, err
	}
	var ids, reasons []string
	areas := map[string]bool{}
	var id, area string
	var inBox bool
	loaded := 0
	if _, err := pgx.ForEachRow(rows, []any{&id, &area, &inBox}, func() error {
		if inBox {
			loaded++
		}
		reason, gone := retireReason(id, status, inBox, o.Release)
		if reason == "" {
			return nil
		}
		if gone {
			out.gone++
		} else {
			out.closed++
		}
		ids, reasons = append(ids, id), append(reasons, reason)
		areas[area] = true
		return nil
	}); err != nil {
		return out, err
	}
	if limit := max(minGoneLimit, int(maxGoneShare*float64(loaded))); out.gone > limit {
		return out, fmt.Errorf("%d of the %d places loaded here aren't in the extract for %s (limit %d): it looks incomplete, so nothing was loaded",
			out.gone, loaded, o.Release, limit)
	}
	for a := range areas {
		out.areas = append(out.areas, a)
	}
	_, err = tx.Exec(ctx, `
		UPDATE places p SET location_suspect = r.reason, updated_at = now()
		FROM unnest($1::text[], $2::text[]) AS r(id, reason) WHERE p.overture_id = r.id`, ids, reasons)
	return out, err
}
