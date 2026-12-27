# Performance testing notes

The assignment explicitly requests Apache JMeter. The ready-to-open JMeter plan is `jmeter/dide-public-read-load-test.jmx`.

## JMeter load test

1. Start the application and database using Docker Compose.
2. Confirm `http://localhost:3000/health/ready` returns HTTP 200 and `status: ready`.
3. Open the JMX file in Apache JMeter, or run it in non-GUI mode:

```bash
jmeter -n -t performance/jmeter/dide-public-read-load-test.jmx \
  -Jhost=localhost -Jport=3000 -Jthreads=5 -Jramp=10 -Jloops=10 \
  -l performance/results/jmeter-baseline.jtl \
  -e -o performance/results/jmeter-baseline-html
```

The test plan requests `/health/ready`, `/api/config`, `/api/public/event_types`, and `/api/events_all`. It checks HTTP 200 responses. Run the same plan with a modest load first (5 users), then repeat with e.g. 10 and 20 users only if the computer remains responsive. Do not run an aggressive test against a public/third-party server.

Record the test date, machine CPU/RAM, Docker/Node/PostgreSQL versions, thread count, ramp-up, loop count, request count, error percentage, median response time, 90th/95th percentile, and throughput. Save JMeter's HTML dashboard and screenshots under `images/ss/`.

## Spatial index comparison

The application query in `/api/nearby/records` casts `event.geom` to `geography` and uses `ST_DWithin`. The added expression GiST index is designed for that exact expression. To compare plans, use the SQL files in `sql/` against a **disposable benchmark database** only:

- `00_optional_seed_50000_events.sql` creates synthetic points near Ankara. This is optional and should not be run in a real project database.
- `01_before_indexes.sql` drops only the indexes introduced by this assignment and records the plan.
- Apply `docs/initial_setup/5_performance_indexes.sql` or run `02_after_indexes.sql` to create the indexes and record the plan again.

Use identical data, query, database settings, and hardware for both measurements. The PostgreSQL planner may choose a sequential scan on small tables; an index existing does not guarantee it will be selected. Do not write that performance improved unless the measured plans/timings support that conclusion.

## Evidence to capture

- JMeter Summary Report or Aggregate Report.
- JMeter HTML dashboard overview.
- Before-index `EXPLAIN (ANALYZE, BUFFERS)` output.
- After-index `EXPLAIN (ANALYZE, BUFFERS)` output.
- The `/health/ready` JSON response.
