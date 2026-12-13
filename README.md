# Typeform clone

Independent assignment project. The Typeform mark and wordmark come from [Typeform](https://www.typeform.com/) and belong to their owner. This demo has no affiliation with Typeform. The original Formora database filename and local draft keys remain for compatibility.

Build a survey, publish an immutable version, answer one question at a time and explore the submissions. See the [API overview](docs/api.md), [visual review](docs/visual-review.md) and [deployment instructions](docs/deployment.md).

[Live workspace](https://typeform-clone-beryl.vercel.app) · [Try Customer Feedback](https://typeform-clone-beryl.vercel.app/to/38qYUyPPsmLPL2N_prnwUrd0) · [Source](https://github.com/jodhbir10/Typeform-clone) · [API health](https://typeform-clone-production-f865e48d.up.railway.app/api/v1/health)

The live frontend runs on Vercel. The FastAPI service uses SQLite on an attached Railway volume. Use fictional answers because the demo workspace is shared. If the sample form changes, use Share on a published form to get its current public link.

## Tech stack

The frontend uses Next.js App Router, strict TypeScript, Tailwind CSS, dnd-kit, Framer Motion and TanStack Query. The backend uses FastAPI, SQLAlchemy 2, Pydantic 2, Alembic and SQLite. Tests use pytest, Vitest, Playwright and axe. See frontend/package-lock.json and backend/uv.lock for exact versions.

## Assumptions and limitations

**Creator authentication is mocked.** The seed creates one default creator. There is no login or access control. Use fictional data only. SQLite runs on one backend replica. A deployment briefly interrupts access. Use an attached volume and separate backups for hosted data. CORS limits browser origins and cannot authenticate users.

**Windows users** can follow the [Windows setup and verification guide](docs/PHASE-7.md). Use `python -m uv` if PowerShell cannot find uv.

## Local setup

From a new directory, run the following commands.

```sh
git clone https://github.com/jodhbir10/Typeform-clone.git formora
cd formora
```

If using the archive, open its formora directory instead. Use Python 3.12.16, uv 0.13.13, Node 24.24.0 and npm 11.21.3. Install uv with `python -m pip install uv==0.13.13` if needed. Both applications have working local defaults. Run commands inside the specified directory so relative paths resolve consistently.

In terminal one, run the following.

```sh
cd backend
uv sync --locked
uv run alembic upgrade head
uv run python -m app.seed
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In terminal two, start the production frontend.

```sh
cd frontend
npm ci
npm run build
npm start -- --hostname 127.0.0.1
```

Open [localhost:3000](http://localhost:3000) using the hostname localhost to match the allowed origin. For development, substitute `npm run dev -- --hostname 127.0.0.1` for the build and start commands.

### Verify by hand

1. Open [API health](http://localhost:8000/api/v1/health). Expect `{"status":"ok"}`. The check reads the forms table, including when it is empty.
2. Check for “API and database connected” at http://localhost:3000/status. Stop Uvicorn and press **Check again**. Expect “Connection unavailable”. Restart Uvicorn and retry.
3. Stop the API and repeat `uv run python -m app.seed` in backend. Expect “Database already populated. Skipped.” The command runs in one transaction and skips databases containing any user.
4. Inspect backend/formora.db in a SQLite viewer. Run the query below. Customer Feedback and Event Registration each have 15 responses. Employee Engagement Survey is a draft with zero. Restarting either process preserves this file.

```sql
SELECT f.title, f.is_published, count(r.id) AS submissions
FROM forms f
LEFT JOIN published_versions v ON v.form_id = f.id
LEFT JOIN responses r ON r.published_version_id = v.id
GROUP BY f.id;
```

## Configuration

Copy the relevant .env.example to .env to override these defaults. The frontend URL is the exact allowed browser origin. Rebuild Next.js after changing its public API URL.

| App | Variable | Default |
|---|---|---|
| Backend | DATABASE_URL | sqlite:///./formora.db |
| Backend | SIGNING_SECRET | Random per process. Set a stable private value of at least 32 characters across restarts and workers to keep open tabs valid. |
| Backend | FRONTEND_URL | http://localhost:3000 |
| Backend | DEFAULT_CREATOR_EMAIL | creator@example.com |
| Frontend | NEXT_PUBLIC_API_URL | http://localhost:8000/api/v1 |

## Architecture and API

```mermaid
flowchart TD
    Page["Next.js App Router and Tailwind"] --> Query["TanStack Query"]
    Query --> Client["Typed API client"]
    Client --> Health["FastAPI health router"]
    Health --> DB["SQLAlchemy session"]
    Client --> Router
    Swagger["Interactive docs"] --> Router["Creator routers"]
    Router --> Services["Draft and publication services"]
    Router --> Results["Response pages and summaries"]
    Results --> DB
    Client --> Public["Public form router"]
    Public --> Responses["Snapshot validation and submissions"]
    Responses --> DB
    Services --> Snapshot
    Services --> DB
    Seed["Seed command"] --> Snapshot["Snapshot service"]
    Seed --> DB
    Snapshot --> DB
    DB --> SQLite[("SQLite")]
    Alembic["Alembic"] --> SQLite
```

Creator routes cover drafts, publishing and results. The public endpoints fetch a published form and accept submissions. GET /api/v1/health checks database connectivity. Interactive OpenAPI documentation is at [localhost:8000/docs](http://localhost:8000/docs). Pydantic Settings reads environment configuration. SQLAlchemy uses synchronous sessions. Alembic owns schema changes. Run migrations from the repository backend directory before starting the API.

## Schema

```mermaid
erDiagram
    USERS ||--o{ FORMS : owns
    FORMS ||--o{ QUESTIONS : contains
    QUESTIONS ||--o{ CHOICES : offers
    FORMS ||--o{ PUBLISHED_VERSIONS : preserves
    PUBLISHED_VERSIONS ||--o{ RESPONSES : receives
    RESPONSES ||--o{ ANSWERS : includes
    ANSWERS ||--o{ ANSWER_CHOICES : selects
```

- Users have unique emails. Forms have unique public slugs and a workspace index on owner, deletion time and update time. Foreign keys restrict deletion of owners with forms and forms with versions.
- Draft questions and choices have UUIDs and unique positions per parent. Deleting a draft parent cascades to its editable children. Positions represent order independently of identity.
- Published versions have unique numbers per form. JSON captures ordered questions, settings and choices. Triggers reject updates and deletes. Responses reference the version with restricted deletion. The version, submission time and ID index supports stable paging. A unique version and submission key pair guards against retries.
- Each response has at most one answer per question. Scalar values use typed columns for aggregation. A question and type index supports grouping. Multi-select stores one answer_choices row per selected ID. Its composite key prevents repeated choices and a choice index supports counts. Deleting a response cascades to answers and selections.
- Historical question and choice UUIDs refer to the snapshot. They deliberately have no foreign keys to mutable drafts. The seed tests check membership. The public API validates each submission against its issued snapshot. SQLite enforces declared foreign keys per connection. Timestamps use UTC.

## Checks

From backend, use the following commands. pytest creates temporary databases through real migrations.

```sh
uv run mypy app
uv run ruff check .
uv run ruff format --check .
uv run alembic check
uv run pytest -q
uv build
```

From frontend, run these checks.

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

The GitHub Actions workflow covers both packages. See [INTERVIEW.md](INTERVIEW.md) for a walkthrough and trade-offs.

## Browser checks

With the frontend and backend running on ports 3000 and 8000, run `npx playwright install chromium` and `npm run test:e2e` inside frontend. Use a disposable database because these tests create forms. Set CHROMIUM_PATH to use an existing compatible Chromium executable. Use a fresh seeded database. The publish and submit test opens the saved response in Results. The response table uses the most recent published heading for each stable question ID. Individual responses always use original labels. Summaries span all versions and separate question types. See [reporting assumptions](docs/api.md#results).

For a single local run in Bash on Linux or WSL, install both dependency sets, build the frontend and install Chromium first. Stop both servers. Run `bash scripts/browser-check.sh` from the repository root. The script owns its temporary database, starts both production processes, runs the browser suite, restarts the API and compares the saved submission. It deletes its test database on exit.

Review [the visual comparison](docs/visual-review.md), [verification table](docs/verification.md) and [interview questions](INTERVIEW.md).

## Accessibility checks

Run `npm run test:e2e -- accessibility` in frontend with both servers running on disposable seeded data. Playwright runs axe on representative screens, then checks actual keyboard and touch behaviour. The full suite also exercises keyboard reordering, publishing, submission and results. CI is configured to run both builds, unit tests, browser tests and the restart check.

Under Design, choose Custom theme to check text and accent against the background. Improve contrast appears below 4.5 to 1 and changes only the colours below that threshold. The control is optional. Check the actual form in preview before publishing. Automated checks do not certify every custom theme, device or screen reader.
