-- Synthetic test dataset for GMT458 DiDE performance analysis.
-- These records are not real environmental observations.
-- Run manually in a local test database only.

BEGIN;

INSERT INTO public.event_type
    (event_type_name, event_type_name_translations, active, public_)
SELECT 'TEST - Atik', 'TEST - Litter', true, true
WHERE NOT EXISTS (
    SELECT 1 FROM public.event_type
    WHERE event_type_name = 'TEST - Atik'
);

WITH points AS (
    SELECT i,
        45.44 + ((i-1)/40)*0.002 AS lat,
        9.15 + ((i-1)%40)*0.002 AS lng
    FROM generate_series(1,1000) AS g(i)
), test_type AS (
    SELECT event_type_id
    FROM public.event_type
    WHERE event_type_name = 'TEST - Atik'
    ORDER BY event_type_id
    LIMIT 1
)
INSERT INTO public.event
    (latitude, longitude, event_type, description, geom, active)
SELECT p.lat, p.lng, t.event_type_id,
    'SYNTHETIC TEST EVENT ' || p.i,
    ST_SetSRID(ST_MakePoint(p.lng,p.lat),4326),
    true
FROM points p CROSS JOIN test_type t
WHERE NOT EXISTS (
    SELECT 1 FROM public.event
    WHERE description LIKE 'SYNTHETIC TEST EVENT %'
);

COMMIT;

ANALYZE public.event;
