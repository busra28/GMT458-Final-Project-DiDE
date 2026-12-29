\echo WARMUP INDEXED
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    o.event_id,
    o.event_type,
    l.event_type_name AS event_type_name,
    l.event_type_name_translations,
    o.description,
    o.photo_urls,
    o.video_urls,
    o.created_at,
    o.created_by_name,
    ROUND(ST_Distance(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography
    )::numeric,1) AS distance_m
FROM event o
LEFT JOIN event_type l
    ON l.event_type_id = o.event_type
WHERE COALESCE(o.active,true) = true
    AND o.geom IS NOT NULL
    AND ST_DWithin(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography,
        500
    )
ORDER BY o.created_at DESC
LIMIT 200;
\echo WARMUP SEQUENTIAL
BEGIN;
SET LOCAL enable_indexscan = off;
SET LOCAL enable_bitmapscan = off;
SET LOCAL enable_indexonlyscan = off;
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    o.event_id,
    o.event_type,
    l.event_type_name AS event_type_name,
    l.event_type_name_translations,
    o.description,
    o.photo_urls,
    o.video_urls,
    o.created_at,
    o.created_by_name,
    ROUND(ST_Distance(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography
    )::numeric,1) AS distance_m
FROM event o
LEFT JOIN event_type l
    ON l.event_type_id = o.event_type
WHERE COALESCE(o.active,true) = true
    AND o.geom IS NOT NULL
    AND ST_DWithin(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography,
        500
    )
ORDER BY o.created_at DESC
LIMIT 200;
ROLLBACK;
\echo TRIAL 1 INDEXED
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    o.event_id,
    o.event_type,
    l.event_type_name AS event_type_name,
    l.event_type_name_translations,
    o.description,
    o.photo_urls,
    o.video_urls,
    o.created_at,
    o.created_by_name,
    ROUND(ST_Distance(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography
    )::numeric,1) AS distance_m
FROM event o
LEFT JOIN event_type l
    ON l.event_type_id = o.event_type
WHERE COALESCE(o.active,true) = true
    AND o.geom IS NOT NULL
    AND ST_DWithin(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography,
        500
    )
ORDER BY o.created_at DESC
LIMIT 200;
\echo TRIAL 1 SEQUENTIAL
BEGIN;
SET LOCAL enable_indexscan = off;
SET LOCAL enable_bitmapscan = off;
SET LOCAL enable_indexonlyscan = off;
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    o.event_id,
    o.event_type,
    l.event_type_name AS event_type_name,
    l.event_type_name_translations,
    o.description,
    o.photo_urls,
    o.video_urls,
    o.created_at,
    o.created_by_name,
    ROUND(ST_Distance(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography
    )::numeric,1) AS distance_m
FROM event o
LEFT JOIN event_type l
    ON l.event_type_id = o.event_type
WHERE COALESCE(o.active,true) = true
    AND o.geom IS NOT NULL
    AND ST_DWithin(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography,
        500
    )
ORDER BY o.created_at DESC
LIMIT 200;
ROLLBACK;
\echo TRIAL 2 SEQUENTIAL
BEGIN;
SET LOCAL enable_indexscan = off;
SET LOCAL enable_bitmapscan = off;
SET LOCAL enable_indexonlyscan = off;
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    o.event_id,
    o.event_type,
    l.event_type_name AS event_type_name,
    l.event_type_name_translations,
    o.description,
    o.photo_urls,
    o.video_urls,
    o.created_at,
    o.created_by_name,
    ROUND(ST_Distance(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography
    )::numeric,1) AS distance_m
FROM event o
LEFT JOIN event_type l
    ON l.event_type_id = o.event_type
WHERE COALESCE(o.active,true) = true
    AND o.geom IS NOT NULL
    AND ST_DWithin(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography,
        500
    )
ORDER BY o.created_at DESC
LIMIT 200;
ROLLBACK;
\echo TRIAL 2 INDEXED
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    o.event_id,
    o.event_type,
    l.event_type_name AS event_type_name,
    l.event_type_name_translations,
    o.description,
    o.photo_urls,
    o.video_urls,
    o.created_at,
    o.created_by_name,
    ROUND(ST_Distance(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography
    )::numeric,1) AS distance_m
FROM event o
LEFT JOIN event_type l
    ON l.event_type_id = o.event_type
WHERE COALESCE(o.active,true) = true
    AND o.geom IS NOT NULL
    AND ST_DWithin(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography,
        500
    )
ORDER BY o.created_at DESC
LIMIT 200;
\echo TRIAL 3 INDEXED
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    o.event_id,
    o.event_type,
    l.event_type_name AS event_type_name,
    l.event_type_name_translations,
    o.description,
    o.photo_urls,
    o.video_urls,
    o.created_at,
    o.created_by_name,
    ROUND(ST_Distance(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography
    )::numeric,1) AS distance_m
FROM event o
LEFT JOIN event_type l
    ON l.event_type_id = o.event_type
WHERE COALESCE(o.active,true) = true
    AND o.geom IS NOT NULL
    AND ST_DWithin(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography,
        500
    )
ORDER BY o.created_at DESC
LIMIT 200;
\echo TRIAL 3 SEQUENTIAL
BEGIN;
SET LOCAL enable_indexscan = off;
SET LOCAL enable_bitmapscan = off;
SET LOCAL enable_indexonlyscan = off;
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    o.event_id,
    o.event_type,
    l.event_type_name AS event_type_name,
    l.event_type_name_translations,
    o.description,
    o.photo_urls,
    o.video_urls,
    o.created_at,
    o.created_by_name,
    ROUND(ST_Distance(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography
    )::numeric,1) AS distance_m
FROM event o
LEFT JOIN event_type l
    ON l.event_type_id = o.event_type
WHERE COALESCE(o.active,true) = true
    AND o.geom IS NOT NULL
    AND ST_DWithin(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography,
        500
    )
ORDER BY o.created_at DESC
LIMIT 200;
ROLLBACK;
\echo TRIAL 4 SEQUENTIAL
BEGIN;
SET LOCAL enable_indexscan = off;
SET LOCAL enable_bitmapscan = off;
SET LOCAL enable_indexonlyscan = off;
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    o.event_id,
    o.event_type,
    l.event_type_name AS event_type_name,
    l.event_type_name_translations,
    o.description,
    o.photo_urls,
    o.video_urls,
    o.created_at,
    o.created_by_name,
    ROUND(ST_Distance(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography
    )::numeric,1) AS distance_m
FROM event o
LEFT JOIN event_type l
    ON l.event_type_id = o.event_type
WHERE COALESCE(o.active,true) = true
    AND o.geom IS NOT NULL
    AND ST_DWithin(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography,
        500
    )
ORDER BY o.created_at DESC
LIMIT 200;
ROLLBACK;
\echo TRIAL 4 INDEXED
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    o.event_id,
    o.event_type,
    l.event_type_name AS event_type_name,
    l.event_type_name_translations,
    o.description,
    o.photo_urls,
    o.video_urls,
    o.created_at,
    o.created_by_name,
    ROUND(ST_Distance(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography
    )::numeric,1) AS distance_m
FROM event o
LEFT JOIN event_type l
    ON l.event_type_id = o.event_type
WHERE COALESCE(o.active,true) = true
    AND o.geom IS NOT NULL
    AND ST_DWithin(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography,
        500
    )
ORDER BY o.created_at DESC
LIMIT 200;
\echo TRIAL 5 INDEXED
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    o.event_id,
    o.event_type,
    l.event_type_name AS event_type_name,
    l.event_type_name_translations,
    o.description,
    o.photo_urls,
    o.video_urls,
    o.created_at,
    o.created_by_name,
    ROUND(ST_Distance(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography
    )::numeric,1) AS distance_m
FROM event o
LEFT JOIN event_type l
    ON l.event_type_id = o.event_type
WHERE COALESCE(o.active,true) = true
    AND o.geom IS NOT NULL
    AND ST_DWithin(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography,
        500
    )
ORDER BY o.created_at DESC
LIMIT 200;
\echo TRIAL 5 SEQUENTIAL
BEGIN;
SET LOCAL enable_indexscan = off;
SET LOCAL enable_bitmapscan = off;
SET LOCAL enable_indexonlyscan = off;
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    o.event_id,
    o.event_type,
    l.event_type_name AS event_type_name,
    l.event_type_name_translations,
    o.description,
    o.photo_urls,
    o.video_urls,
    o.created_at,
    o.created_by_name,
    ROUND(ST_Distance(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography
    )::numeric,1) AS distance_m
FROM event o
LEFT JOIN event_type l
    ON l.event_type_id = o.event_type
WHERE COALESCE(o.active,true) = true
    AND o.geom IS NOT NULL
    AND ST_DWithin(
        o.geom::geography,
        ST_SetSRID(ST_MakePoint(9.19,45.4642),4326)::geography,
        500
    )
ORDER BY o.created_at DESC
LIMIT 200;
ROLLBACK;
