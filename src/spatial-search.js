'use strict';

// Independent, read-only search. This does not alter the event-report buffer.
const RADII = Object.freeze([100, 250, 500, 1000]);
const MAX_RESULTS = 200;

const SPATIAL_SEARCH_SQL = `
  SELECT
    o.event_id,
    o.event_type AS event_type_id,
    l.event_type_name,
    l.event_type_name_translations,
    ST_Y(o.geom) AS latitude,
    ST_X(o.geom) AS longitude,
    ST_Distance(o.geom::geography, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) AS distance_m,
    COUNT(*) OVER() AS total
  FROM public.event o
  LEFT JOIN public.event_type l ON l.event_type_id = o.event_type
  WHERE COALESCE(o.active, true) = true
    AND o.geom IS NOT NULL
    AND NOT (
      COALESCE(l.time_dependent, false)
      AND l.valid_time IS NOT NULL AND l.valid_time > 0
      AND COALESCE(o.last_agreed_date, o.created_at) IS NOT NULL
      AND COALESCE(o.last_agreed_date, o.created_at) + (l.valid_time * interval '1 day') <= now()
    )
    AND (($4::boolean AND COALESCE(l."public_", false))
         OR ($5::boolean AND NOT COALESCE(l."public_", false)))
    AND ST_DWithin(o.geom::geography, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3)
  ORDER BY distance_m ASC, o.event_id ASC
  LIMIT 200
`;

function createSpatialSearchHandler({ pool, showGood, showBad }) {
  return async function spatialSearch(req, res) {
    res.set('Cache-Control', 'no-store');
    const allowGood = Boolean(req.user || showGood);
    const allowBad = Boolean(req.user || showBad);
    if (!allowGood && !allowBad) {
      return res.status(401).json({ ok: false, error: 'unauthenticated' });
    }
    const { lat, lng, radius } = req.body || {};
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 ||
        !Number.isFinite(lng) || lng < -180 || lng > 180 ||
        !RADII.includes(radius)) {
      return res.status(400).json({ ok: false, error: 'invalid_spatial_search' });
    }
    try {
      const { rows } = await pool.query(SPATIAL_SEARCH_SQL, [lng, lat, radius, allowGood, allowBad]);
      const records = rows.map(row => ({
        event_id: row.event_id,
        event_type_id: row.event_type_id,
        event_type_name: row.event_type_name,
        event_type_name_translations: row.event_type_name_translations,
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
        distance_m: Math.round(Number(row.distance_m) * 10) / 10
      }));
      return res.json({
        ok: true, radius, count: records.length,
        total: rows.length ? Number(rows[0].total) : 0,
        limit: MAX_RESULTS, records
      });
    } catch (err) {
      console.error('[spatial-search] query failed:', err.code || err.message);
      return res.status(500).json({ ok: false, error: 'spatial_search_failed' });
    }
  };
}
module.exports = { createSpatialSearchHandler, RADII };
