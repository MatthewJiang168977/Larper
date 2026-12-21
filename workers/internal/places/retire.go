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
// The same goes for a loaded place the taxonomy no longer tags. The merge only writes places
// that fire a tag, so without this one that lost its only tag would keep the old one and stay
// in decks. A later load unflags it if it tags it again and writes it: open, and confident enough.
//
// Unvouched Foursquare listings that are already loaded are otherwise left alone: Overture still
// lists them and doesn't say they closed.

// A new release drops a few percent of places (2.7% of NYC's from September to December
// 2026). Far more than that means the extract is cut short or the wrong one, and hiding a
// city's places is worse than failing the load.
const (
	maxGoneShare = 0.10
	minGoneLimit = 50 // in a small area a few places are a large share
	// A taxonomy change untags a few percent at most. If the extract loses its categories (a
	// renamed column) nearly everything goes. Looser than maxGoneShare: a rule about one
	// kind of place can take far more of one small area than of a city.
	maxUntaggedShare = 0.25
)

type retired struct {
	closed, gone, untagged int
	areas                  []string // geohash5 areas that lost a place
}

const untaggedReason = "untagged: the taxonomy gives it no tag"

// retireReason returns why an already loaded place should be flagged, or "".
func retireReason(id string, status map[string]string, untagged map[string]bool, inBox bool, release string) (reason string, gone bool) {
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
	case untagged[id]:
		return untaggedReason, false
	}
	return "", false
}

func retire(ctx context.Context, tx pgx.Tx, status map[string]string, untagged map[string]bool, o Options) (retired, error) {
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
	// With a box, the places in it and any the file says closed. Without one the file's
	// coverage isn't known, so every loaded place is looked up in it.
	// The box is half-open, as in overture_extract.sql.
	rows, err := tx.Query(ctx, `
		SELECT overture_id, left(geohash6, 5), in_box FROM (
		  SELECT overture_id, geohash6,
		         ST_X(geom::geometry) >= $2 AND ST_X(geom::geometry) < $3
		         AND ST_Y(geom::geometry) >= $4 AND ST_Y(geom::geometry) < $5 AS in_box
		  FROM places WHERE location_suspect IS NULL) p
		WHERE $6 OR in_box OR overture_id = ANY($1)`,
		closed, box.MinLng, box.MaxLng, box.MinLat, box.MaxLat, o.Box == nil)
	if err != nil {
		return out, err
	}
	var flag, reasons []string
	areas := map[string]bool{}
	var id, area string
	var inBox bool
	loaded, listed := 0, 0 // inside the box; named by the file
	if _, err := pgx.ForEachRow(rows, []any{&id, &area, &inBox}, func() error {
		if inBox {
			loaded++
		}
		if _, ok := status[id]; ok {
			listed++
		}
		reason, gone := retireReason(id, status, untagged, inBox, o.Release)
		if reason == "" {
			return nil
		}
		switch {
		case gone:
			out.gone++
		case reason == untaggedReason:
			out.untagged++
		default:
			out.closed++
		}
		flag, reasons = append(flag, id), append(reasons, reason)
		areas[area] = true
		return nil
	}); err != nil {
		return out, err
	}
	if limit := max(minGoneLimit, int(maxGoneShare*float64(loaded))); out.gone > limit {
		return out, fmt.Errorf("%d of the %d places loaded here aren't in the extract for %s (limit %d): it looks incomplete, so nothing was loaded",
			out.gone, loaded, o.Release, limit)
	}
	if limit := max(minGoneLimit, int(maxUntaggedShare*float64(listed))); out.untagged > limit {
		return out, fmt.Errorf("%d of the %d loaded places in this extract no longer get a tag (limit %d): its categories or the taxonomy look wrong, so nothing was loaded",
			out.untagged, listed, limit)
	}
	for a := range areas {
		out.areas = append(out.areas, a)
	}
	_, err = tx.Exec(ctx, `
		UPDATE places p SET location_suspect = r.reason, updated_at = now()
		FROM unnest($1::text[], $2::text[]) AS r(id, reason) WHERE p.overture_id = r.id`, flag, reasons)
	return out, err
}
