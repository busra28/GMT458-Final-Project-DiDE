-- OPTIONAL TEST DATA GENERATOR.
-- Use ONLY in a disposable benchmark database. It adds 50,000 synthetic
-- point events around Ankara; it does not represent real observations.
-- Cleanup command is included at the bottom of this file as a comment.
INSERT INTO public.event
  (latitude, longitude, geom, description, active, created_at)
SELECT
  lat,
  lng,
  ST_SetSRID(ST_MakePoint(lng, lat), 4326),
  'GMT458_BENCHMARK_' || n,
  TRUE,
  NOW() - (n || ' seconds')::interval
FROM (
  SELECT
    n,
    39.9334 + (random() - 0.5) * 0.30 AS lat,
    32.8597 + (random() - 0.5) * 0.30 AS lng
  FROM generate_series(1, 50000) AS n
) AS generated;

-- Cleanup synthetic rows after the experiment:
-- DELETE FROM public.event WHERE description LIKE 'GMT458_BENCHMARK_%';
