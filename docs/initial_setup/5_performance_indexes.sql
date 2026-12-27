-- GMT458 contribution: targeted, idempotent indexes for frequent DiDE queries.
-- Apply after docs/initial_setup/1_database_tables.sql.
-- These indexes support:
-- 1) /api/nearby/records: ST_DWithin(geom::geography, ...)
-- 2) /api/events_all: active-event filtering and descending event_id order
-- 3) /api/submit_olay: latest submission lookup for a given creator
--
-- For a large production database, schedule index creation in a maintenance
-- window. CREATE INDEX (without CONCURRENTLY) may briefly block writes.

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
