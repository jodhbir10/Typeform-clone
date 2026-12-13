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

## Phase 2 · Creator APIs

### What was built

The creator can search, paginate, sort, create, rename, duplicate and soft-delete forms. Questions and choices have independent endpoints, stable IDs and ordered positions. A form copy starts unpublished with a clean history. Try [the Swagger walkthrough](docs/PHASE-2.md) to demonstrate stale edit protection.

### Explain a save

1. The router reads the path IDs, expected_revision and Pydantic body. The schema forbids unknown fields so a caller cannot set owner_id or publication status.
2. The editing context in services/drafts.py opens a transaction. Its first SQL operation updates the visible form only if its revision matches. RETURNING gives the service the updated form. A stale request gets 409. A deleted or foreign form gets 404.
3. The service looks up the child within that form. A question edit applies only supplied fields and checks the resulting settings. For example, a new maximum must respect a minimum already in the database.
4. SQLAlchemy flushes edits before the draft queries. Two ordered queries gather questions and choices. The service returns the current draft and its new revision. The transaction commits on normal exit. Any exception rolls back the revision and the content together.

### Alternatives and trade-offs

- A separate revision read followed by an unconditional update could lose an edit when two tabs save together. The conditional write closes that gap. One form-wide revision can reject unrelated concurrent edits, an acceptable trade-off for a single creator.
- The whole draft comes back after a child edit. This makes client reconciliation simple and costs more bandwidth for long forms. A larger system could return a changed row plus revision.
- Moving rows directly can violate the unique position constraint during a swap. Fractional ordering reduces writes but needs occasional rebalancing. Dense integer positions are easy to inspect, and the two-pass method is adequate for these forms.
- Deleting a form marks it closed and records deleted_at. This protects historical data. A separate retention policy would be necessary for permanent erasure.

### Questions an interviewer might ask

**How does a reorder work?** Compare both the submitted count and ID set against the current siblings. Move existing positions above the previous maximum, flush, and write final positions starting at zero. The transaction hides temporary positions from other readers.

**Why isn't set equality alone enough?** An array containing A, B and B has the same set as A and B. Comparing lengths also catches repeated IDs.

**What if the client sends an invalid maximum?** Validation runs against the merged question. The transaction rolls back, so a corrected edit can reuse the original revision.

**What survives a type change?** The question UUID remains. Dropdown and multiple choice share options. Switching to a different family clears incompatible settings and draft choices. Historical options remain in the published snapshot.

**Why use a correlated count?** Each form's count spans all published versions. Counting responses through versions avoids multiplying results by the number of questions or choices.

**How are cross-form edits prevented?** Form queries constrain the configured owner and deletion status. Question queries constrain the form. Choice lookups constrain the question. This scopes data but cannot establish a real caller's identity.

**Which bug did testing catch?** The database's second-precision automatic timestamp could replace a newer microsecond timestamp on a rapid rename. The revision update now controls the time. A regression test also verifies that changing a colour preserves the font.

### Verification

A fresh local clone passed 42 backend tests and 4 frontend tests, both type checks, both linters, migration checks and production builds. An HTTP test used a copy of the Phase 1 SQLite file, restarted Uvicorn, verified the reordered choices, then removed its test form. The Windows shell instructions and hosted CI were not executed here.

## Phase 3 · Workspace and builder

### What was built

The workspace uses a paginated query keyed by search, page and sorting. Mutations invalidate the listing. The editor loads a server draft once, then edits a local copy. Shared dialogs, CSS tokens and a typed API client keep the UI consistent. QuestionCanvas edits content, Settings edits rules, and Sortable handles pointer and keyboard input. The screen-width toggle changes the editing canvas. The interactive respondent player belongs to Phase 4.

### Walk through a save

1. An input replaces the changed question in a new draft object. The browser renders it immediately. The hook saves a recovery copy and restarts a 500 ms timer.
2. The timer calls flush. If a save is running, the hook shares that promise. The running loop reads the newest draft after the current request finishes.
3. The client sends editable fields and the last acknowledged revision. The service checks ownership and claims the revision in one conditional update. Array order determines positions. Existing IDs survive moves, new items get UUIDs and a failed batch rolls back.
4. After a successful response, the revision advances. If the current object differs from the one sent, the loop sends the newer edit. Otherwise it clears the backup and displays Saved. Returning via Forms waits for the current save.
5. A failed request retains the local draft. A 409 keeps the browser copy available for download and recovery. Restoring a local copy after a conflict is an explicit replacement, not an automatic merge.

### Likely interview questions

**Why add a full draft endpoint when individual APIs exist?** A paste, move and rename can occur inside one debounce interval. One atomic write keeps all three consistent and avoids interdependent revisions. The cost is sending and processing the whole draft, which is reasonable for modest forms.

**Why use refs and state together?** State renders the editor. Refs let an asynchronous request read the latest draft and revision without relying on the values captured when the request started. One active promise prevents overlapping writes.

**Why generate IDs in the browser?** A question needs a stable key for focus, dragging and edits even before the server replies. The backend rejects duplicate identities and records owned by another form.

**Why avoid using the array index as a React key?** After a reorder, an index can refer to a different item. Using the UUID keeps editor state with the same question.

**Why use a native dialog?** It provides focus containment, Escape handling and a backdrop. The React component handles closing and the action buttons. On narrow screens the same panels are available in dialogs.

**What can still go wrong?** Local storage can be unavailable, full or cleared. The editor shows a warning when a backup cannot be written. Browsers can suppress exit prompts. A local backup is browser-specific and can contain private draft content. The API still uses mocked creator authentication.

**What did testing catch?** A delayed response could overwrite later keystrokes in a naive implementation. The browser suite deliberately pauses a write, types more, releases it and reloads. It also tests a failed save, a retry, recovery on reload and edits from two tabs.

## Phase 4 · Publishing and responses

### What changed

The builder drains pending edits before publishing. Share shows the public URL and whether more edits are waiting. Each publish writes an immutable version. The public player shows one prompt at a time and uses the same controls as preview. The server validates each answer, then saves a response and its answers together.

### Design decisions and alternatives

- A live draft would change the questions while someone was answering. A snapshot costs extra space, but captures the wording, options, display order and rules that the respondent actually saw.
- Reloading the newest version at submit time could reject an answer to a removed question. The browser sends a version ID and a signature bound to the link. An older issued version stays valid while the form is open. Closing a form blocks submissions, including from old tabs. Reopening permits previously issued signatures again.
- Preview passes no submission function. Separate preview controls would duplicate validation, navigation and keyboard behaviour.
- A disabled button alone cannot resolve a lost network confirmation. The same attempt keeps its UUID across retries. SQLite serializes the write and a unique key per version protects against duplicates. This is simple for a small demo. Heavy concurrent traffic would justify revisiting SQLite's single writer.
- The player keeps answers by question ID in memory. Storing answers on a shared computer would expose them to later visitors. Reloading loses unfinished work.

### Interview questions

**Why sign a public version?** The HMAC lets the server check that it issued this combination of slug and version. It proves no identity. Anyone with the public link can respond. Keep the secret stable across workers and restarts.

**How do you prevent stale publishing?** The client waits for autosave. The server checks the saved draft revision in a conditional update before reading the questions. A mismatch returns 409. Creating the snapshot and marking it live happen in one transaction.

**What happens if the server commits but the response is lost?** Retry sends the same key. The service compares normalized answers, including sorted choice IDs. Identical answers get a 200 receipt. Different answers with an accepted key get 409.

**Why validate twice?** The browser provides immediate feedback. The server must enforce the published rules even when someone bypasses the UI. It rejects unknown or repeated question IDs and validates required fields even when omitted.

**What about zero and No?** Both are meaningful. Blank checks look for absent values, empty text and empty selections. Python booleans are also integers, so numeric validation explicitly excludes them.

**How do keyboard shortcuts avoid interference?** Text fields keep their normal typing behaviour. The combobox owns its arrows. Shift+Enter inserts a new line in long text. An exiting slide becomes inert so only the new prompt receives focus.

## Phase 5 · Results and summaries

### What changed

The creator can open Results from the workspace, builder or Share. The response table supports search, date and version filters, a selectable first column and ten rows per page. The detail dialog shows the original form. The summary reports all-time totals, choice and rating distributions, number statistics and recent text.

### Why these design choices?

- The server applies filters before pagination. Filtering ten loaded rows in the browser would miss matches on later pages. Offset pagination is easy to explain and supports numbered pages. A cursor would handle high arrival rates better.
- The service reads a page of response IDs before joining answers. Joining first would let a multi-select response occupy several rows and could split it between pages.
- Immutable snapshots preserve question wording and option labels. Reading the live draft would change historical answers when a creator edited a label.
- A streamed summary avoids transferring every submission to the browser. It processes answers in batches of 500. It still scans all matching rows and loads the form's snapshots. For a very large deployment, consider database aggregation or maintained counters after profiling.

### Interview questions

**How do you handle a renamed or deleted question?** The table combines versions by stable ID. Newer headings come first. Removed questions stay accessible. Detail reads only the version that the respondent saw.

**What if the type changes?** Summary groups use both the ID and the type. Old text answers remain separate from a new numeric question. A change of rating scale still combines raw scores, so a new question is better for a different scale.

**How do you avoid double counting?** Joined answer choices are ordered together. The denominator increases once per new answer ID. Each selected choice then increments its own count. Nine Builder selections out of fifteen answers give 60%.

**How do you distinguish zero, No and skipped?** Numeric zero and false are stored values. Missing answers are absent from the response map. The UI checks for undefined before formatting the value.

**Why can a row appear in the summary after a table filter hides it?** The summary is labelled All time. Filters apply only to the Responses tab. Its count describes matching responses.

**Can someone read another form's response by changing an ID?** Detail checks the response's version against the requested form and checks creator scope. Authentication is mocked, so anyone with access to the creator API can still act as the demo creator.

**How would you prove persistence?** Submit through the public route, stop the API, reopen the same database and check the ID, full answer and summary. A hosted redeploy needs its own persistent-volume test.

## Phase 6 · Visual polish and accessibility

### What changed

The workspace makes room for longer names on phones. The builder has named side panels, visible keyboard focus and a selected question indicator. Dialogs focus their first task and return focus on close. Arrow keys navigate action menus. The public player exposes required fields, errors and the main landmark. A cancelled dropdown search preserves the selected answer. The theme editor reports contrast and can correct it with one action.

### Why these choices?

- Native dialogs supply a modal boundary and keyboard behaviour. Opening them in a layout effect lets us focus the intended field after the dialog becomes visible. A custom overlay would need its own focus management.
- One responsive layout keeps the same draft and answers when the viewport changes. Separate mobile forms could diverge or lose state. The table scrolls inside a labelled region so other controls stay in reach.
- Warning about contrast preserves the creator's choices. An automatic colour change on every keystroke would make it difficult to edit a palette. The optional fix changes only low-contrast foreground colours.
- Automated accessibility scans catch missing labels and many contrast problems. They cannot establish whether the interaction actually feels usable. Browser tests also operate the controls and check focus, answers and validation messages.

### Interview questions

**Why did autofocus need a fix?** React mounted the input while the native dialog was still closed. After opening, the browser focused the close button. The dialog now explicitly focuses the intended input after showModal runs.

**How does the contrast calculation work?** Convert the RGB channels to linear values and compute relative luminance. Add 0.05 to the lighter and darker values, then divide the first by the second. The helper compares each foreground against the background using 4.5 to 1 as a conservative target. For a correction it picks whichever of black or white has higher contrast.

**Why include the visible text in an accessible name?** Voice-control users may say the text they see. A descriptive label that omits a visible name or response count can prevent the command from matching.

**Why make the outgoing question inert?** Both screens can exist while the animation runs. Inert prevents users from interacting with the old question. The new screen receives focus. Reduced motion removes the slide.

**Why does Escape behave differently in a dropdown?** The first Escape cancels the search and keeps the previous answer. It stops the event so a parent preview dialog stays open. A later Escape can dismiss the dialog.

**What remains unverified?** Tests use Chromium with simulated touch, a shortened viewport and reduced motion. A physical keyboard overlay, screen-reader announcements and other browser engines need separate checks.

### Phase 6 branding revision

The assignment demo displays the Typeform icon and full wordmark. The README credits the brand owner. The interface and application logic remain independently implemented.

**Why use a shared logo component?** One SVG mask draws both parts in the current text colour, so the same asset can appear on light and dark forms. The image has an accessible name.

**Why keep the old database filename and storage keys?** Changing them during a visual rename could make an existing database or unsaved drafts appear missing. Keeping stable identifiers avoids a data migration.

## Phase 7 · Deployment and verification

### What changed

The Dockerfile installs locked production dependencies and copies only application and migration files. The startup script derives the SQLite path from the mounted volume, runs migrations, seeds an empty database and replaces the shell with Uvicorn. CI now includes the browser suite and a restart check.

### Why these choices

Vercel hosts the frontend. A separate Railway service can attach a persistent volume for SQLite. Storing the database inside an image would lose new responses when the image changes. Running migrations while building the image would operate before the runtime volume exists. One replica keeps access to the file predictable. A shared hosted database such as PostgreSQL could support more replicas but would change the assignment stack.

### Interview questions

**Why four slashes in the database URL?** SQLAlchemy uses three before a relative SQLite path. The extra slash starts the absolute path /data/formora.db.

**Why does the process fail if no volume path is supplied?** Starting with a temporary database could appear successful and lose submissions at the next deployment. Failing early makes incorrect configuration visible.

**What does the restart test establish?** A separate browser session submits a unique form. The script compares the API result before and after restarting the server on the same directory. This checks startup logic and local persistence. Hosted retention requires a separate restart and redeploy on the real volume.

**Why keep SIGNING_SECRET stable?** The backend needs to verify the tokens it issued before restarting. Rotating it can invalidate forms already open in browsers. Only the API receives this secret.

**Does CORS protect results?** No. It restricts which browser origins can read responses. Anyone can directly call the mock creator API. A real service would need authentication, per-form authorization and limits on submissions.
