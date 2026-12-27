-- Run only against a disposable/local test database, never production.
-- This script removes only the three indexes introduced by this assignment
-- so that the same spatial query can be measured without them.
DROP INDEX IF EXISTS public.event_geom_geography_gix;
DROP INDEX IF EXISTS public.event_active_id_idx;
DROP INDEX IF EXISTS public.event_created_by_created_at_idx;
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
