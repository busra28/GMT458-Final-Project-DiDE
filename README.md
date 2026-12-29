# DiDE – GMT458 Web GIS Final Project

**Extending an Openly Available Geospatial Project**  
Course: GMT458 – Web GIS  
Student: Büşra Başoğlu  
Student number: 2210674049  
Student repository: `https://github.com/busra28/GMT458-Final-Project-DiDE`  
Upstream project: `https://github.com/banbar/GMT458-Final-Project-DiDE`

**Student branch:** `2210674049-spatial-index-performance`  
**Live demonstration:** [DiDE GMT458 – Test Demo](https://dide-gmt458-2210674049.onrender.com)  
**Evaluation environment:** Local Docker and Render, December 2026. The public map contains synthetic test data, not actual environmental incident reports.

---

## 1. Project overview and baseline

Digital Detectives of Environment (DiDE) is a participatory Web GIS framework. The upstream project supports citizen-facing public information, expert data collection, supervisor administration, public/restricted event types, PostGIS line and polygon layers, batch point imports, multimedia attachments, and role-based data export.

The source project uses Node.js and Express on the server side, PostgreSQL/PostGIS for spatial data, and a browser-based mapping interface. This extension keeps the existing application architecture and focuses on spatial query performance, operational health checks, reproducible container packaging, and automated verification.

## 2. Contribution and rationale

### 2.1 Contribution selected

The contribution is a **performance and deployment-readiness improvement** built around the existing spatial event workflow:

1. **Targeted PostGIS indexing.** A GiST expression index is added on `(geom::geography)` because the existing `/api/nearby/records` endpoint uses `ST_DWithin(o.geom::geography, ...)`. Supporting indexes are also added for the active-event feed and the latest-event-by-creator lookup.
2. **Operational health endpoints.** `/health/live` reports whether the Node.js process is alive. `/health/ready` checks PostgreSQL and the PostGIS extension and returns HTTP 503 if the service is not ready. The existing `/health` endpoint is preserved for compatibility.
3. **Repeatable Docker deployment.** A Node.js Docker image and Docker Compose stack are added. Compose starts a PostGIS database, waits for its health check, starts the DiDE application, and persists uploaded media and database files in named volumes. The existing OSRM services remain available through the optional `routing` profile.
4. **Automated verification and delivery.** Node.js tests, syntax checks, a Docker build, a GitHub Actions workflow, and a JMeter test plan are included.

### 2.2 Why this extension is relevant

DiDE is a spatial reporting system: map-based discovery and nearby-event workflows depend on efficient spatial filtering. The nearby-record query converts point geometry to geography and applies a distance predicate. An index on the uncast geometry expression does not necessarily provide an index matching that cast expression; therefore, the added GiST expression index is designed for the expression used by the query itself. Indexes are not guaranteed to improve every workload: query selectivity, table size, data distribution, write overhead, and PostgreSQL's query planner all matter. The improvement must therefore be evaluated on identical data and hardware rather than assumed.

The additional health endpoints support reliable container orchestration. Liveness and readiness are different operational questions: a process may be running while the spatial database is unavailable. Readiness therefore checks both the database and PostGIS before the service is considered ready.

### 2.3 Research basis (Scopus-indexed literature)

Nguyen (2009) evaluates indexed and unindexed spatial queries in PostGIS and reports that the performance difference becomes more pronounced as spatial table size increases. This supports investigating GiST indexing for the nearby-event query.

Ilba (2021) studies spatial query processing in PostgreSQL/PostGIS and other spatial databases. The paper uses spatial indexing as an initial filtering stage before exact spatial relationship operations, supporting the principle of reducing the candidate set before more expensive spatial calculations.

These studies motivate the selected work; they do not guarantee a particular speed-up for this project. The measured results are reported in Section 4.4 and are specific to the tested data and environment.

## 3. Implementation details

### 3.1 Database indexes

The idempotent migration is `docs/initial_setup/5_performance_indexes.sql`:

| Index | Intended workload |
|---|---|
| `event_geom_geography_gix` | GiST expression index for the geography expression used by `ST_DWithin` in `/api/nearby/records`. |
| `event_active_id_idx` | Active-event filtering and descending `event_id` ordering used by the map feed. |
| `event_created_by_created_at_idx` | Lookup of the latest event submitted by a given creator. |

The upstream code already creates a GiST index on `event.geom` for geometry-based grid operations. The new geography expression index is additional and specifically targets the cast expression used by the nearby-distance query.

For an existing database, apply the migration once:

```bash
psql "$DATABASE_URL" -f docs/initial_setup/5_performance_indexes.sql
```

For the Docker database, the migration runs automatically on the first initialization of the database volume. If the volume already existed before this file was added, run it manually:

```bash
docker compose exec -T db psql -U dide -d dide_db -f /docker-entrypoint-initdb.d/02-performance-indexes.sql
```

### 3.2 Health checks

- `GET /health/live` – process liveness; does not require a database connection.
- `GET /health/ready` – database and PostGIS readiness; returns HTTP 200 when ready, HTTP 503 otherwise.
- `GET /health` – original upstream compatibility endpoint.

The Docker Compose health check uses `/health/ready`, so the application is not marked healthy merely because the Node.js process has started.

## 4. Performance evaluation with Apache JMeter

The assignment requests JMeter. The test plan is supplied at `performance/jmeter/dide-public-read-load-test.jmx`.

### 4.1 Test scope

The plan exercises the following HTTP GET endpoints:

- `/health/ready` – database/PostGIS readiness;
- `/api/config` – application configuration;
- `/api/public/event_types` – public event-type retrieval;
- `/api/events_all` – map event retrieval available to anonymous visitors under the upstream default configuration.

The JMX file includes a small default test (5 virtual users, 10-second ramp-up, 10 loops). Start with this low load, verify that the computer remains responsive, and only then repeat with additional user counts. Do not send load tests to a public service without permission.

### 4.2 Test environment and reproducible execution

Tests were conducted on a Windows computer using Docker Desktop, PostgreSQL 16.16/PostGIS 3.7.0 and the local DiDE application. Apache JMeter 5.6.3 was run in a Docker container. The recorded test configuration was five virtual users, a ten-second ramp-up, ten loops per user and four HTTP GET requests per loop (200 requests per run).

With DiDE running locally, the equivalent JMeter CLI command for a host-installed JMeter is:

```bash
jmeter -n -t performance/jmeter/dide-public-read-load-test.jmx \
  -Jhost=localhost -Jport=3000 -Jthreads=5 -Jramp=10 -Jloops=10 \
  -l performance/results/jmeter-run.jtl \
  -e -o performance/results/jmeter-run-html
```

When JMeter is containerized, use the reachable application host for that container (for example, `host.docker.internal` on Docker Desktop when using the published host port). Use distinct result files and a new output directory for each run. The tests below concern the local implementation, not a load test of the hosted free-tier service.

### 4.3 Measured JMeter results

| Metric | Initial test (empty event dataset) | Test with 1,000 synthetic events |
|---|---:|---:|
| Virtual users / ramp-up / loops | 5 / 10 s / 10 | 5 / 10 s / 10 |
| HTTP requests | 200 | 200 |
| Error rate | 0% | 0% |
| Mean response time | 3.73 ms | 10.43 ms |
| Median response time | 3 ms | 4 ms |
| Maximum response time | 32 ms | 97 ms |
| 90th percentile | — | 25 ms |
| 95th percentile | — | 32.90 ms |
| 99th percentile | — | 95.62 ms |
| Throughput | 24.71 requests/s | 24.26 requests/s |
| APDEX | 1.000 | 1.000 |

The second run returned the 1,000 test events and had a mean response time of 27.42 ms for the map-data request. Both runs completed without HTTP request errors under this particular small workload. The larger event response carries additional data, so a higher response time is not unexpected. The two runs are not an index-on versus index-off experiment; data volume and potentially the test network configuration differ. They cannot establish the causal effect of the new index. Larger loads, authenticated workflows, and production traffic have not been evaluated. A dash denotes a statistic not transcribed in this report; the raw JMeter statistics remain in the evidence files.

Evidence: [initial statistics](performance/evidence/jmeter-baseline-statistics.json), [1,000-event statistics](performance/evidence/jmeter-1000-events-statistics.json), and [screenshots](images/ss/).

![JMeter summary with 1,000 synthetic events](images/ss/13-jmeter-1000-events-summary.png)

![JMeter HTML dashboard with 1,000 synthetic events](images/ss/14-jmeter-1000-events-dashboard.png)

### 4.4 Controlled spatial-index experiment

The spatial benchmark was conducted separately from JMeter on the local PostGIS database with 1,000 synthetic points arranged on a regular grid around Milano. The seed is provided in [performance/seed-spatial-test-data.sql](performance/seed-spatial-test-data.sql). The points are explicitly synthetic and must not be interpreted as reported waste incidents.

The same 500 m spatial count query was used in both conditions:

```sql
SELECT COUNT(*)
FROM public.event
WHERE geom IS NOT NULL
  AND ST_DWithin(
    geom::geography,
    ST_SetSRID(ST_MakePoint(9.19, 45.4642), 4326)::geography,
    500
  );
```

The normal query plan was compared with a forced sequential scan on the same populated table. The index was not physically dropped. The comparison uses PostgreSQL planner switches in a transaction, not a change to the public application. To repeat the experiment on a disposable local database, load the seed, run `ANALYZE public.event;`, and compare:

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT COUNT(*) FROM public.event
WHERE geom IS NOT NULL
  AND ST_DWithin(geom::geography,
    ST_SetSRID(ST_MakePoint(9.19, 45.4642),4326)::geography,500);

BEGIN;
SET LOCAL enable_indexscan = off;
SET LOCAL enable_bitmapscan = off;
SET LOCAL enable_indexonlyscan = off;
EXPLAIN (ANALYZE, BUFFERS)
SELECT COUNT(*) FROM public.event
WHERE geom IS NOT NULL
  AND ST_DWithin(geom::geography,
    ST_SetSRID(ST_MakePoint(9.19, 45.4642),4326)::geography,500);
ROLLBACK;
```

The first recorded plan comparison produced the same 23 matches with both methods:

| Query plan metric | Index scan | Forced sequential scan |
|---|---:|---:|
| Execution time | 0.132 ms | 1.987 ms |
| Shared buffers | 13 | 19 |
| Matching records | 23 | 23 |

The sequential scan filtered out 977 records. The indexed plan used `event_geom_geography_gix`. A separate five-trial repetition after warm-up produced:

| Trial | Indexed (ms) | Forced sequential scan (ms) |
|---|---:|---:|
| 1 | 0.355 | 4.355 |
| 2 | 0.301 | 13.025 |
| 3 | 0.306 | 2.489 |
| 4 | 0.117 | 3.419 |
| 5 | 0.177 | 6.396 |
| **Mean** | **0.2512** | **5.9368** |
| Median | 0.301 | 4.355 |

Mean execution-time reduction: (5.9368 − 0.2512) / 5.9368 × 100 = **95.77%**. Mean speed-up: 5.9368 / 0.2512 = **23.63×**.

These numbers refer only to the measured SQL count query on the 1,000-point dataset, not whole-application latency or real-world load. The sequential-scan timings vary across trials, the sample is small, and warm caches, planner configuration, hardware and spatial selectivity affect the result. The two supporting B-tree indexes were installed but not independently benchmarked. The optional larger benchmark materials in the repository were not used for these reported results.

![Indexed spatial query plan](images/ss/10-spatial-query-with-index.png)

![Forced sequential scan](images/ss/11-spatial-query-without-index.png)

![Repeated spatial-query performance comparison](images/ss/12-spatial-performance-comparison.png)

Raw repeated measurements: [spatial-benchmark-results.csv](performance/spatial-benchmark-results.csv).
### 4.5 Full application-query performance benchmark

An additional experiment was conducted using the SQL query behind the `/api/nearby/records` endpoint. Unlike the earlier count-only experiment, this query includes event attributes, a join with the event type table, distance calculation, ordering and a result limit.

The experiment used 1,000 synthetic spatial records in Milano and a search radius of 500 metres. Five measured trials were performed for each execution strategy after warm-up runs. The execution order was alternated to reduce order-related effects.

| Trial | Sequential scan (ms) | Indexed scan (ms) |
|---|---:|---:|
| 1 | 3.281 | 0.624 |
| 2 | 4.221 | 0.871 |
| 3 | 3.870 | 1.029 |
| 4 | 3.413 | 0.540 |
| 5 | 2.627 | 0.475 |
| **Mean** | **3.4824** | **0.7078** |

Both execution strategies returned 23 matching records. The indexed query used `event_geom_geography_gix`. The mean execution time decreased by approximately 79.68%, corresponding to a 4.92-fold speedup under these experimental conditions.

The sequential execution strategy was forced through session-level planner settings. Therefore, this comparison represents indexed versus forced sequential execution of the full query, rather than an isolated measurement of a single index. The results should not be interpreted as a guarantee of production-scale performance or overall website acceleration.

Benchmark files:

- [SQL benchmark](performance/full-spatial-query-benchmark.sql)
- [Raw benchmark results](performance/full-spatial-query-results.txt)

### 4.6 Functional verification

Additional functional tests were carried out using the local Docker environment to verify that the existing application workflow remained operational.

| Functional test | Result |
|---|---|
| Docker application and database health | Passed |
| Map loading and spatial marker display | Passed |
| Event details and language switching | Passed |
| Authentication using a local test account | Passed |
| Manual location selection | Passed |
| New event creation | Passed |
| PostGIS record verification | Passed |
| Authenticated nearby-record query | Passed |

During functional testing, a configuration mismatch was identified between the Milano map extent and the Hacettepe study-area boundary. The local CASE_STUDY setting was aligned with Milano, which is an example study area included in the original DiDE repository.

A new synthetic event was successfully created through the web interface and stored in PostGIS with event ID 1001. The authenticated nearby-record API returned this event within the configured 50-metre radius, with a reported distance of 0 metres when queried at its exact coordinates.

The manual event was created after the performance experiments and was not included in the original 1,000-record benchmark dataset. No real environmental observations or personal location data were used.

![Successful local authentication](images/ss/40-local-user-login-success.png)

![Event reporting form](images/ss/41-event-report-form.png)

![Successful event creation](images/ss/42-event-creation-success.png)

![PostGIS record verification](images/ss/43-event-database-verification.png)

![Nearby records API verification](images/ss/44-nearby-api-verification.png)

## 5. Docker image and local reproducibility

The root `Dockerfile` builds a Node.js 22 image and runs the application as the non-root `node` user. `docker-compose.yml` defines:

- `db`: PostgreSQL 16 with PostGIS 3.7 (`postgis/postgis:16-3.7`);
- `app`: the DiDE web application;
- named volumes for database persistence and uploaded media;
- database and application health checks;
- optional OSRM services under the `routing` profile.

### 5.1 Start locally

```bash
cp .env.example .env
# Open .env and replace development-only secrets/passwords if needed.
docker compose up --build -d
docker compose ps
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of the shell copy command if there is no existing .env file. Do not overwrite existing credentials. To reproduce the synthetic demo on a disposable local database using the example database name and user:

```powershell
docker compose cp ./performance/seed-spatial-test-data.sql db:/tmp/dide-seed.sql
docker compose exec -T db psql -U dide -d dide_db -v ON_ERROR_STOP=1 -f /tmp/dide-seed.sql
```

Use the actual local database username and name if they differ. Set the local map center to Milano (latitude 45.4642, longitude 9.1900, zoom 13) in the local environment configuration.

Open `http://localhost:3000` and verify:

```text
http://localhost:3000/health/live
http://localhost:3000/health/ready
```

Run the smoke checks from a Node.js 22+ terminal:

```bash
npm run smoke
```

Inspect logs:

```bash
docker compose logs -f app
docker compose logs -f db
```

Stop the containers while keeping data:

```bash
docker compose down
```

**Warning:** `docker compose down -v` deletes the named database and upload volumes. Do not use it unless you intentionally want to remove the local test data.

The SQL files mounted under `/docker-entrypoint-initdb.d/` are executed automatically only when PostgreSQL initializes a new empty data directory. For an existing database volume, apply new SQL migrations manually.

### 5.2 Optional OSRM routing services

The route services are not started by default. They can be started separately after confirming that `case_study/<CASE_STUDY>/existing_data/` contains a suitable `map.osm` or `map.osm.pbf` road network:

```bash
docker compose --profile routing up -d
```

OSRM data preparation can consume substantial CPU, memory, disk space, and time. It is not required for the core application, database, JMeter test, or Docker health-check demonstration.

### 5.3 Published container image

The public GHCR package was published by GitHub Actions and successfully pulled on the local computer:

```bash
docker pull ghcr.io/busra28/dide-web:2210674049-spatial-index-performance
docker images ghcr.io/busra28/dide-web
```

For the initially validated source commit, the immutable commit-specific tag is:

```text
ghcr.io/busra28/dide-web:sha-57391754c3366547a3a69cf5237e94551aacba89
```

The branch tag is updated by subsequent successful builds. The image listing reported 493 MB disk usage and 117 MB content size for the pulled image. The image contains the application, not a database populated with the test records. To run the full stack, clone this student branch and follow Section 5.1 to configure the app and PostGIS services; this is the locally tested method. The image can also be used with a Compose override setting the app service image to the published tag and running Compose with `--no-build`; keep the database configuration and volumes from the supplied Compose file. This override-based run was not independently tested.

![Public GitHub Container Registry package](images/ss/33-github-container-registry-public.png)

![Successful Docker image pull](images/ss/34-docker-image-pull-success.png)

## 6. Cloud deployment and HTTPS

The application was deployed on Render on 28 December 2026 from the student-ID branch, using the Dockerfile and free Web Service plan. The cloud database uses PostgreSQL 16.16 and PostGIS 3.6.4 in Frankfurt (EU Central). The cloud and local PostGIS minor versions differ; benchmark results reported in Section 4 were measured locally.

### 6.1 Database initialization and deployed configuration

A managed PostgreSQL database was created in the same region as the application. The schema and performance migration (`docs/initial_setup/1_database_tables.sql` and `5_performance_indexes.sql`) were applied using the local Docker PostgreSQL client over a verified TLS external database connection. PostGIS and the three additional indexes were confirmed in the cloud database. The synthetic seed was applied successfully, inserting 1,000 events. The hosted web service connects over the Render private network using its internal database URL.

| Web service setting | Configured value |
|---|---|
| Runtime | Docker |
| Branch | `2210674049-spatial-index-performance` |
| Region | Frankfurt |
| Plan | Free |
| Port | 3000 |
| Health check path | `/health/ready` |
| Case study | Milano |
| OSRM autostart | Disabled |
| Default language | TR |
| Auto-deploy | Off (GitHub Actions uses a deploy hook) |
| CORS origin | `https://dide-gmt458-2210674049.onrender.com` |

Application secrets (`DATABASE_URL`, `JWT_SECRET`, `EMAIL_ENCRYPTION_KEY`) are configured as Render environment variables; their values are not included here.

![Cloud database PostGIS and index verification](images/ss/24-render-postgis-indexes.png)

### 6.2 Live deployment and HTTPS verification

- Live site: <https://dide-gmt458-2210674049.onrender.com>
- Readiness endpoint: <https://dide-gmt458-2210674049.onrender.com/health/ready>

The initial Docker deployment completed in 41.1 seconds. The public HTTPS site displayed the synthetic Milano point dataset. The readiness endpoint returned:

```json
{"status":"ready","checks":{"database":"ok","postgis":"ok"}}
```

Render manages the TLS certificate for its public hostname. The HTTPS site and readiness endpoint were opened successfully in the browser; a separate certificate was not purchased or manually installed. The demonstration does not establish that all authenticated data collection workflows have been tested.

![Initial Render deployment](images/ss/26-render-deployment-success.png)

![Live HTTPS web map](images/ss/27-render-live-web-map.png)

![Cloud database and PostGIS readiness](images/ss/28-render-health-ready.png)

### 6.3 Free-tier limitations

This is a temporary teaching demonstration, not a production service. The free instance sleeps after inactivity and initial requests may be delayed by around a minute. The database is scheduled to expire on 27 January 2027; export any required data before expiry. The deployment has no persistent disk for newly uploaded media; local Docker uses named volumes instead. Routing is disabled and the required OSM road-network file is absent. The allowed registration email domain was restricted to `example.invalid` for the demo. Registration, email delivery, role-specific authenticated workflows, and uploaded-media persistence were not validated on Render. The public test map intentionally contains synthetic records.

Provider documentation: [Render free tier](https://render.com/docs/free), [Docker](https://render.com/docs/docker), [persistent disks](https://render.com/docs/disks), [TLS](https://render.com/docs/tls).

## 7. GitHub Actions – CI/CD

The workflow [ci-cd.yml](.github/workflows/ci-cd.yml) runs source tests, JavaScript syntax checks, Compose configuration validation and a Docker build. On branch pushes it publishes branch and commit-specific image tags to GHCR. After publication it can call the Render deploy hook stored in the GitHub Actions repository secret `RENDER_DEPLOY_HOOK_URL`. Render tracks the student's branch and its own automatic deployment setting is off to avoid duplicate deployments.

| Observed run | Result | Duration |
|---|---|---:|
| Initial workflow, source commit 5739175 | Success; hook not configured yet | 1 min 43 s |
| Re-run after configuring the secret | Success | 1 min 39 s |
| Source tests and Docker build (second attempt) | Success | 24 s |
| Publish Docker image to GHCR (second attempt) | Success | 49 s |
| Trigger Render deployment (second attempt) | Success | 4 s |
| Render deployment triggered by Deploy Hook | Live | 47.1 s |

Render's deployment history confirmed a separate successful deployment labelled **Deploy Hook**. This verifies the CI/CD connection for the tested commit; it is not evidence of a separate new-code push after configuring the secret. Render builds the Dockerfile from the linked Git branch rather than pulling the published GHCR image directly. GitHub Actions reported warnings about actions targeting the deprecated Node.js 20 runtime; the run still succeeded. The Docker build also reported an npm force warning; these warnings are maintenance items, not failed deployments. The workflow currently permits deployment on branch pushes when the hook is configured; in a multi-branch release workflow this should be restricted to the intended deployment branch and ideally a verified commit.

![GitHub Actions success](images/ss/30-github-cicd-success.png)

![Docker image build summary](images/ss/31-github-docker-build-success.png)

![Render deployment triggered by GitHub Actions](images/ss/32-render-cicd-deployment-success.png)

## 8. AI usage reflection

## 8. AI usage reflection

At the beginning of this project, my priority was to understand the existing DiDE framework, its structure, and the possible areas for improvement. I focused on spatial query performance and investigated how spatial indexing could improve the efficiency of database queries. I used academic studies, technical documentation, online resources, and AI assistance to better understand the relevant concepts and support the implementation process.

When I encountered technical problems, I tried to understand their causes by examining error messages and researching possible solutions online. In situations where the available explanations were insufficient or difficult to apply to my project, I consulted AI for further clarification and guidance.

One of the main challenges was setting up PostgreSQL and pgAdmin on my computer. After experiencing installation problems, I continued with a Docker-based environment, which allowed me to run PostgreSQL and PostGIS without a separate native installation. Another challenge was configuring the cloud database connection during deployment. Resolving this issue helped me understand the difference between internal and external database connections, as well as the importance of securely managing environment variables.

Rather than assuming that the implemented improvements were successful, I evaluated them through practical tests. I compared indexed and non-indexed spatial query execution times, examined PostgreSQL query plans, and used JMeter to measure application performance. I also verified the published Docker image and confirmed that the GitHub Actions workflow successfully triggered a Render deployment.

Before this assignment, I had limited practical experience with Docker, cloud deployment, and CI/CD. The project helped me understand how these technologies work together within a Web GIS application. I also learned the importance of evaluating technical suggestions critically and verifying their accuracy through actual tests rather than relying solely on generated explanations.

**Representative AI prompts (translated and adapted from the project conversation):**

- How can the existing DiDE framework be extended with a contribution that can be evaluated through experimental results?
- How can PostgreSQL and PostGIS be configured using Docker when native installation problems occur?
- How can JMeter be used to evaluate application performance and interpret the resulting statistics?
- How can database connection problems during cloud deployment be identified and resolved?
- How can the connection between GitHub Actions and Render be verified?

## 9. Impact and pull request

The contribution targets existing DiDE workflows without replacing the original framework. The expression index matches the geography distance predicate, the health endpoints make the database dependency observable, and Docker and CI/CD provide a reproducible test and deployment path.

Development branch: [2210674049-spatial-index-performance](https://github.com/busra28/GMT458-Final-Project-DiDE/tree/2210674049-spatial-index-performance).

The final pull request to the instructor's upstream `main` branch has not yet been opened at the time of this report revision. The final PR should reference this report, the migration, the test results, and the deployed demonstration; the actual PR URL and evidence should be recorded after it is created.

## 10. Evidence and reproducibility

The [images/ss directory](images/ss/) contains the screenshots collected during local execution, benchmarking, the cloud setup, and CI/CD verification. Supporting files:

- [Database index migration](docs/initial_setup/5_performance_indexes.sql)
- [JMeter test plan](performance/jmeter/dide-public-read-load-test.jmx)
- [Synthetic seed](performance/seed-spatial-test-data.sql)
- [SQL benchmark measurements](performance/spatial-benchmark-results.csv)
- [JMeter initial statistics](performance/evidence/jmeter-baseline-statistics.json)
- [JMeter populated-database statistics](performance/evidence/jmeter-1000-events-statistics.json)
- [Dockerfile](Dockerfile) and [Compose stack](docker-compose.yml)

![Student fork and development branch](images/ss/19-github-branch.png)

Local installation was performed through Docker because a native PostgreSQL/pgAdmin setup could not be completed on the student's Windows computer. Database queries and verifications were performed with `psql` in the PostgreSQL container. The original DiDE project and attribution remain available in the [upstream repository](https://github.com/banbar/GMT458-Final-Project-DiDE); the original license is retained in [LICENSE](LICENSE).

## 11. Conclusions and limitations

The measured SQL experiment demonstrated that the new spatial expression index can reduce execution cost for a selective geography-radius query. The JMeter tests observed no errors in 200 requests per scenario, and the Docker image, public registry, cloud readiness and CI/CD deployment were verified. These are small-scale results, not proof of production scalability. The AI usage reflection is included in Section 8. The final submission steps are the evidence commit and the upstream pull request. No unsupported benchmark runs, role-specific tests or persistent cloud media storage are claimed.

## References

1. Nguyen, T. (2009). Indexing PostGIS databases and spatial query performance evaluations. *International Journal of Geoinformatics, 5*(3), 1–9. [University publication record](https://research.monash.edu/en/publications/indexing-postgis-databases-and-spatial-query-performance-evaluati/). [Scopus record](https://www.scopus.com/pages/publications/84857708411).
2. Ilba, M. (2021). Parallel algorithm for improving the performance of spatial queries in SQL: The use cases of SQLite/SpatiaLite and PostgreSQL/PostGIS databases. *Computers & Geosciences, 155*, 104840. [DOI](https://doi.org/10.1016/j.cageo.2021.104840). [Bibliographic indexing record](https://ouci.dntb.gov.ua/en/works/4y8kDAp7/).

Technical documentation: [PostGIS spatial indexes](https://postgis.net/docs/using_postgis_dbmanagement.html).
