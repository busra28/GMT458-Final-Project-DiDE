# DiDE – GMT458 Web GIS Final Project

**Extending an Openly Available Geospatial Project**  
Course: GMT458 – Web GIS  
Student: `[Your full name]`  
Student number: `[Your student number]`  
Student repository: `https://github.com/busra28/GMT458-Final-Project-DiDE`  
Upstream project: `https://github.com/banbar/GMT458-Final-Project-DiDE`

> **Submission note:** This README is the final report required by the assignment. Replace every square-bracket placeholder and add your genuine test results and screenshots before submission. The repository must contain the screenshots under `images/ss/`.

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

These studies motivate the selected work; they do not guarantee a particular speed-up for this project. The measured result must be reported from the local experiment.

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

### 4.2 Reproducible execution

With the application running at `http://localhost:3000`, execute:

```bash
jmeter -n -t performance/jmeter/dide-public-read-load-test.jmx \
  -Jhost=localhost -Jport=3000 -Jthreads=5 -Jramp=10 -Jloops=10 \
  -l performance/results/jmeter-baseline.jtl \
  -e -o performance/results/jmeter-baseline-html
```

Repeat with carefully selected load levels (for example 10 and 20 users) and store each result separately. Record the date, CPU, RAM, operating system, browser if relevant, Docker/Node/PostgreSQL versions, thread count, ramp-up, loop count, total requests, error percentage, median response time, 90th/95th percentile, and throughput.

### 4.3 Results

**Complete this table after running JMeter. Do not leave invented or estimated values.**

| Run | Virtual users | Ramp-up | Total requests | Error % | Median (ms) | p95 (ms) | Throughput (req/s) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Baseline | `[fill]` | `[fill]` | `[fill]` | `[fill]` | `[fill]` | `[fill]` | `[fill]` |
| Run 2 | `[fill]` | `[fill]` | `[fill]` | `[fill]` | `[fill]` | `[fill]` | `[fill]` |
| Run 3 | `[fill]` | `[fill]` | `[fill]` | `[fill]` | `[fill]` | `[fill]` | `[fill]` |

### 4.4 Spatial-index experiment

The `performance/sql/` folder contains before/after SQL plans for the same nearby-event spatial query. For a meaningful experiment, use the same disposable database, data, query, configuration, and hardware. The optional synthetic-data generator creates 50,000 artificial points near Ankara; use it only in a disposable benchmark database and remove the generated records afterward. Compare `EXPLAIN (ANALYZE, BUFFERS)` output and execution time. PostgreSQL may correctly choose a sequential scan on a small or low-selectivity table, so the presence of an index alone is not proof that it was used.

**Measured spatial-query result:** `[insert the actual before/after result, or state that no measurable improvement was observed]`.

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

## 6. Cloud deployment and HTTPS

The proposed hosting target is Render because it supports Docker-based web services and managed PostgreSQL databases with the PostGIS extension. Use the same PostgreSQL major version where possible and enable PostGIS before applying the DiDE schema. The exact plan and price should be checked in the Render dashboard before creating resources. Provider references: [Render PostgreSQL and PostGIS](https://render.com/docs/databases), [Docker web services](https://render.com/docs/docker), [persistent disks](https://render.com/docs/disks), and [TLS/HTTPS](https://render.com/docs/tls).

### 6.1 Managed database

1. Create a Render PostgreSQL database in the same region as the web service.
2. Enable the extension:

   ```sql
   CREATE EXTENSION IF NOT EXISTS postgis;
   ```
3. Connect using the database connection details shown in the Render dashboard.
4. Apply `docs/initial_setup/1_database_tables.sql` and `docs/initial_setup/5_performance_indexes.sql` to the new database.
5. Keep database credentials private. Do not commit a production `.env` file or connection string.

### 6.2 Docker web service

Create a Render Web Service from this GitHub repository and select the Docker runtime/Dockerfile. Configure at least:

- `NODE_ENV=production`
- `PORT=10000` (or the `PORT` value assigned by the platform)
- `DATABASE_URL` using the private/internal connection URL supplied by the managed database, or the individual `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, and `PGDATABASE` variables;
- `PGSSL=true` only when required by the selected database connection method;
- a new, strong `JWT_SECRET`;
- a unique valid `EMAIL_ENCRYPTION_KEY` (32–128 permitted characters, including at least one letter and one digit);
- `CORS_ORIGIN=https://<your-service>.onrender.com`;
- `CASE_STUDY=Hacettepe`, `restrictGNSS=false`, `OPEN_DATA=false`, `DEFAULT_LANG=TR`, and `OSRM_AUTOSTART=false`.

The `DATABASE_URL` option is supported directly by the upstream Node.js database configuration. If the chosen provider requires TLS, configure the provider's recommended SSL mode rather than assuming that every private connection uses the same setting.

### 6.3 Uploaded files and HTTPS

Render's filesystem is ephemeral by default. Because DiDE stores uploaded photos/videos under `public/uploads`, attach a persistent disk mounted at `/app/public/uploads` for a hosted service that must retain uploaded media across restarts and deploys. Render currently limits persistent disks to paid web services, so check the cost before enabling this option; without a disk or external object storage, uploaded files can disappear on restart/redeploy. Without persistent storage or an object-storage integration, uploaded files may be lost when the service is replaced.

Render provides managed TLS certificates for its `onrender.com` hostname and custom domains, with HTTP redirected to HTTPS. Verify the deployed website through an `https://` URL and capture the browser's secure-connection indicator. If a custom domain is used, complete the provider's DNS/domain verification steps first.

**Deployment URL:** `[insert the working HTTPS URL after successful deployment]`  
**Database/region:** `[record the non-secret database type and region; never put credentials here]`

## 7. GitHub Actions – CI/CD

The workflow is `.github/workflows/ci-cd.yml`. On every branch push and on pull requests targeting `main`, it checks out the repository, installs Node.js dependencies, runs the unit tests and syntax checks, validates the Docker Compose configuration, and builds the Docker image. On each branch push, it publishes a branch tag and a commit-specific image tag to GitHub Container Registry (GHCR); pushes to `main` also receive the `latest` tag. Make the package public in GitHub Packages after its first successful publication if peer reviewers need to pull it without authentication.

The workflow can additionally trigger a Render deployment after each branch push if the repository secret `RENDER_DEPLOY_HOOK_URL` is configured. Configure the Render service to track the same student-ID branch that receives the push. The Docker image publication still completes when that optional secret is absent. Add the Render deploy-hook URL under **GitHub → Settings → Secrets and variables → Actions**. Keep the secret private. If the secret is absent, the CI job still runs and the deploy step reports that it was skipped.

**Evidence:** Add a screenshot of a successful Actions run and the published GHCR package under `images/ss/`.

## 8. AI usage reflection (student to review and rewrite)

AI was used as a development assistant to help inspect the existing repository, understand its Node.js/PostGIS configuration, prepare a Docker-based local environment, draft a targeted SQL index migration, and create test/deployment documentation. The code and configuration were then reviewed against the actual source project. AI-generated changes were not treated as verified until they could be run and checked locally.

The main learning outcomes were understanding the difference between a running application and a ready application, how Docker Compose can start an application and a PostGIS database as separate services, why the expression used by a spatial query matters when designing an index, and how JMeter can measure response times and errors under concurrent requests.

During initial inspection, the supplied README contained unresolved Git merge-conflict markers. These markers were identified and the README was rebuilt as a coherent project report. The repository also contained Artillery load-test materials, but the assignment specifically asks for Apache JMeter; therefore, a separate JMeter plan was prepared rather than presenting the Artillery outputs as JMeter results.

**Before submission, rewrite this reflection in your own words and add only errors you personally encountered and resolved.** Add the actual prompts you used, for example: (1) “Inspect this existing DiDE repository and identify a contribution that can be validated”; (2) “Prepare a Docker/PostGIS setup that fits the repository's actual environment requirements”; (3) “Explain how to run and interpret the JMeter plan step by step.” The assignment requires a maximum one-page report written by the student.

## 9. Impact and pull request

Development should be committed on a new branch whose name starts with the student's ID, as required by the assignment. Suggested format:

```text
<STUDENT_ID>-spatial-performance-deployment
```

After local verification:

1. push the branch to the student's fork;
2. open a pull request from the fork/branch to `banbar/GMT458-Final-Project-DiDE:main`;
3. describe the spatial indexes, health endpoints, Docker workflow, automated checks, and test evidence;
4. link the JMeter and database performance evidence in the PR description.

**Pull request URL:** `[insert the PR URL after creating it]`

## 10. Evidence checklist

Place genuine screenshots in `images/ss/`. The folder's `README.md` lists the recommended screenshot filenames. At minimum, capture:

- the forked repository;
- healthy application and database containers;
- the running DiDE page and `/health/ready` output;
- PostGIS enabled and the new indexes present;
- JMeter Summary/Aggregate Report and HTML dashboard;
- a successful GitHub Actions workflow;
- the deployed HTTPS website;
- the final pull request.

## 11. Limitations and reproducibility notes

- No JMeter measurements, cloud deployment, HTTPS certificate, or pull request are claimed in this repository until they have actually been executed and verified.
- The JMeter plan targets public/read endpoints and is intended for controlled tests against the student's own local or authorized deployment.
- The optional OSRM profile requires a valid road network and additional resources.
- Database initialization scripts run automatically only for a fresh PostgreSQL volume; use explicit migrations for existing installations.
- Index benefits depend on the real data volume and query planner. The measured output, not the intended design, determines the reported result.

## References

Ilba, M. (2021). Parallel algorithm for improving the performance of spatial queries in SQL: The use cases of SQLite/SpatiaLite and PostgreSQL/PostGIS databases. *Computers & Geosciences, 155*, 104840. https://doi.org/10.1016/j.cageo.2021.104840. Scopus record: https://www.scopus.com/pages/publications/85107717306

Nguyen, T. (2009). Indexing PostGIS databases and spatial query performance evaluations. *International Journal of Geoinformatics, 5*(3), 1–9. Scopus record: https://www.scopus.com/pages/publications/84857708411
