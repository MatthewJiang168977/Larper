-- Overture places inside a bounding box, flattened to the columns places.Load reads.
-- Only status 'open' loads; the rest are here so a load can tell a place that closed from
-- one Overture no longer lists (retire.go).
-- Shared by data/extract_overture.py (bulk) and the ingest-worker (one
-- geohash5 area per job), so both produce identical rows. The dollar-brace names are
-- filled in by the caller: numbers only, plus the release and output path.
-- The bbox struct columns let DuckDB skip row groups that can't overlap. The box is
-- half-open (min inclusive, max exclusive) so a place on a shared edge belongs to
-- exactly one geohash cell, never to two adjacent ingest jobs.
COPY (
  SELECT id                      AS overture_id,
         names."primary"         AS name,
         ST_X(geometry)          AS lng,
         ST_Y(geometry)          AS lat,
         confidence,
         basic_category,
         taxonomy.hierarchy      AS hierarchy,
         taxonomy.alternates     AS alternates,
         brand.names."primary"   AS brand,
         brand.wikidata          AS brand_wikidata,
         -- Contact links for the quest card. Overture mixes social profiles into
         -- websites, so pick them apart here.
         list_filter(coalesce(websites, []),
           x -> NOT regexp_matches(x, '(facebook|instagram)[.]com', 'i'))[1] AS website,
         list_filter(coalesce(socials, []) || coalesce(websites, []),
           x -> regexp_matches(x, 'instagram[.]com/[^/?#]+', 'i'))[1]   AS instagram,
         phones[1]               AS phone,
         -- The address, to catch a point that contradicts it (location.go).
         addresses[1].postcode   AS postcode,
         addresses[1].freeform   AS street,
         -- 'unvouched': a Foursquare listing nothing else vouches for, with no operating
         -- status and no other provider. Release 2026-12-16.0 relaxed Overture's Foursquare
         -- filter and added about 80,000 of them to the NYC box, nearly all at confidence
         -- 0.77, just over our 0.7 floor. Checked against NYC's restaurant inspections, 24%
         -- of a sample matched one by name within 150 m, against 78% of the Meta listings
         -- already loaded.
         CASE WHEN operating_status IS NULL
                   AND len(list_filter(sources, s -> s.dataset = 'Foursquare')) > 0
                   AND len(list_filter(sources, s -> s.dataset NOT IN ('Foursquare', 'Overture', 'Overture-signals'))) = 0
              THEN 'unvouched'
              ELSE coalesce(operating_status, 'open') END AS status
  FROM read_parquet('s3://overturemaps-us-west-2/release/${release}/theme=places/type=place/*.parquet')
  WHERE bbox.xmin >= ${xmin} AND bbox.xmin < ${xmax}
    AND bbox.ymin >= ${ymin} AND bbox.ymin < ${ymax}
    AND names."primary" IS NOT NULL
) TO '${out}' (FORMAT parquet, COMPRESSION zstd)
