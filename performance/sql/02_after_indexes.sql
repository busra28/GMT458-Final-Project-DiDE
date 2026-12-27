-- Run the same query after applying docs/initial_setup/5_performance_indexes.sql.
CREATE INDEX IF NOT EXISTS event_geom_geography_gix
  ON public.event USING GIST ((geom::geography))
  WHERE geom IS NOT NULL;
CREATE INDEX IF NOT EXISTS event_active_id_idx
  ON public.event (event_id DESC)
  WHERE COALESCE(active, TRUE) = TRUE;
CREATE INDEX IF NOT EXISTS event_created_by_created_at_idx
  ON public.event (created_by_id, created_at DESC, event_id DESC)
  WHERE created_at IS NOT NULL;
ANALYZE public.event;

EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT o.event_id,
       ROUND(ST_Distance(
         o.geom::geography,
         ST_SetSRID(ST_MakePoint(32.8597, 39.9334), 4326)::geography
       )::numeric, 1) AS distance_m
FROM public.event AS o
WHERE COALESCE(o.active, TRUE) = TRUE
  AND o.geom IS NOT NULL
  AND ST_DWithin(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(32.8597, 39.9334), 4326)::geography,
        5000
      )
ORDER BY o.created_at DESC
LIMIT 200;
