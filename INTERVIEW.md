# Interview notes

## Phase 1 · Foundation and persistence

### What I would demonstrate

Start both processes using the README. Show the health request in the browser network panel. Then open the SQLite file, run the response count query, and run the seed command again. The counts remain 15, 15 and 0. The UI in this phase only checks connectivity.

### Walkthrough

1. frontend/src/app/layout.tsx wraps the page in Providers. Its state initializer creates one QueryClient per mounted provider. Recreating the client on each render would discard cached data.
2. page.tsx reads query state. client.ts applies a timeout and checks the returned JSON at runtime. TypeScript alone cannot verify a value sent over the network. A failed refetch can retain cached data, so the page checks isSuccess too. The regression test simulates success, failure and recovery.
3. backend/app/main.py restricts browser origins and mounts the health router under /api/v1. The router gets a session through FastAPI dependency injection. SELECT 1 FROM forms LIMIT 1 checks whether the schema is readable even with no rows.
4. database.py creates an engine and registers a connection event. SQLite needs foreign keys enabled separately on each connection. The short autocommit window lets the PRAGMA run outside an active transaction. Each request uses its own session. Disabling the thread check allows FastAPI worker threads to handle a request and does not make a shared session safe.
5. The models package registers all eight tables. Alembic compares their metadata with the database. The initial revision creates tables, constraints, indexes and two SQLite triggers. Triggers protect published rows against ordinary UPDATE and DELETE statements. Alembic autogeneration cannot verify trigger behaviour, so tests exercise both statements.
6. seed_data.py defines fictional inputs. seed.py flushes parent rows to obtain UUIDs, maps choice labels to their new IDs and commits the workspace once. A flush writes inside a transaction. A commit makes the whole change durable. An exception rolls the transaction back.
7. services/snapshot.py selects explicitly allowed fields in display order. The public definition contains UUID strings because JSON cannot directly represent Python UUID objects. The snapshot has its own format version so a later reader can interpret older structures.

### Decisions and alternatives

| Decision | Reason and rejected alternative |
|---|---|
| SQLAlchemy synchronous sessions | A small SQLite application benefits from direct transaction boundaries. Async database calls add complexity and still face SQLite write contention. |
| Alembic revisions | A clean database can reproduce schema changes. Creating tables at server startup would not record upgrades or install the custom triggers automatically. |
| Published JSON plus relational drafts | JSON preserves exactly what a respondent saw. Fully normalized version tables would enforce historical foreign keys at the cost of more joins. |
| Typed answers | SQL can aggregate ratings and numbers directly. A single JSON answer column would require extracting and checking types during analytics. |
| Selection table | One composite key per answer and choice prevents duplicates. Comma-separated labels are fragile when options are renamed or contain punctuation. |
| Local lockfiles | npm ci and uv sync --locked make dependency changes reviewable. Floating dependencies can silently change a build. |

### Questions an interviewer might ask

**Why use a UUID when each question has a position?** A reorder changes position. The UUID remains stable and links a historical answer to a question inside its snapshot.

**What happens if the creator deletes a question?** SQLite cascades deletion to editable choices. The published snapshot and submitted choices remain. The database test compares selections before and after deletion.

**Can the database guarantee that every historical choice was valid?** Only the relational parts. The submission service must check historical IDs against the corresponding snapshot. The current tests verify those IDs on seeded data. The submission endpoint is a later phase.

**What prevents a duplicate submission?** The unique version and submission key pair rejects a second insert. A later service must handle retries by looking up the first submission and checking the payload.

**Why skip seeding when a user exists?** Every valid workspace has an owner. Skipping protects edited data, including a workspace where the creator deleted every form. This seed is for initializing an empty database, not repairing a partially populated one.

**What is the difference between a draft revision and a published version?** The revision tracks edits and will support conflict detection. A published version records a frozen document that responses can reference. The initial seed creates version 1 for each published form.

**Is CORS authentication?** No. A non-browser client can still reach the API. Authentication is mocked for this demonstration.

**What would you optimize first?** The snapshot helper currently reads choices once per question. For very large forms, a single ordered query grouped by question ID would reduce database calls. Profile before adding that complexity.

### Evidence

A clean local clone passed 23 backend tests and 4 frontend tests, static checks, migration checks and both builds. Headless Chromium checked the production status page at 375, 768 and 1440 pixels and recovered from a simulated network failure. No hosted CI run, deployment, full form lifecycle or real phone check was performed in this phase.
