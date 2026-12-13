# Assignment verification

13 December 2026. Pass means checked locally unless explicitly marked hosted. Fail includes unverified requirements. The original PDF asks for a public repository and hosted application, so the submission remains incomplete.

| Assignment requirement | Status | Evidence |
|---|---|---|
| Next.js, TypeScript, FastAPI and SQLite | Pass | Clean local clone built both packages and started both production processes. |
| Create titled form and ordered questions | Pass | public.pw.ts creates a new survey and checks its order. |
| Add, edit, drag, duplicate and delete questions | Pass | builder.pw.ts tests pointer dragging, persistence and actions. |
| All eight question types | Pass | Question API tests cover every type. Seed tests check mixed forms. Browser tests exercise public and preview controls. |
| Required, descriptions and help text | Pass | Draft API round trips, builder checks and required-field browser validation. |
| Live preview | Pass | Mobile and desktop preview test checks unchanged response count. |
| Workspace status and counts | Pass | List API tests and workspace captures in visual review. |
| Create, rename, duplicate and delete forms | Pass | Form lifecycle, duplication, deletion and history tests. |
| Publish, share, unpublish and retain definitions | Pass | Public browser test copies a real local link and verifies closing and republishing. Snapshot tests protect previous versions. |
| Public full-screen single-question animated flow | Pass | Guest browser context, transition checks and reduced-motion test. |
| Keyboard controls and progress | Pass | Keyboard submission, dropdown, back navigation and visual review. |
| Client and server validation | Pass | Required-field browser tests and parameterized API validation tests. |
| Submit, thank-you and no respondent login | Pass | A separate context submits using Y, text and Enter and reaches confirmation. Retry test covers a lost response. |
| Table and individual responses | Pass | Browser tests open the new row and verify both answers. Narrow viewport test checks table access. |
| Per-question statistics | Pass | Summary tests cover distributions, aggregates, optional responses and version history. |
| Persist forms and responses locally | Pass | Restart check reopens the same SQLite file and compares saved response JSON. |
| Clean builder, forms, modals, toasts and inline editing | Pass | Builder and accessibility suites plus visual review. |
| Themes and editable ending | Pass | Browser tests edit welcome, ending, palette and font. |
| Exact visual and interaction parity | Fail | Screens were compared at three widths. Some screens extend supplied references. Commercial tabs are missing and exact parity is unverified. |
| Seed data and relational design | Pass | Seed idempotency, content, rollback, foreign key and migration tests. |
| Original implementation | Pass | Local Git history records incremental implementation. README credits the separate brand assets. No independent plagiarism scan. |
| Modular architecture and readable code | Pass | Reviewed routes, services, schemas and feature folders. Type checks and lint passed. Evaluator judgement remains open. |
| Setup, stack, assumptions, architecture, schema and API docs | Pass | README diagrams, API guide, deployment guide and local clone run. |
| Candidate understands every line | Fail | Interview notes supplied. Only the candidate can demonstrate this in evaluation. |
| Public GitHub repository and public fresh clone | Pass | Cloned the public repository without credentials. GitHub Actions run [49136864718](https://github.com/jodhbir10/Typeform-clone/actions/runs/49136864718) succeeded. |
| Hosted public link | Pass | The Vercel workspace loaded the Railway data. An isolated Chromium session completed all six Customer Feedback questions by keyboard. The API returned 201, the thank-you screen appeared and Results showed the new submission. |
| Hosted restart | Pass | After the operator restarted Railway, a fresh browser session opened the same response in Results. The API returned the same ID, all six original answers and 16 total submissions for Customer Feedback. |
| Hosted redeploy | Fail | Unverified at this checkpoint. Repeat the ID and answer check after the next deployment. |
| Submit both URLs by the deadline | Fail | Both URLs are verified. External submission is pending. The deadline was supplied separately to the candidate. |

## Additional checks

The local run passed 64 pytest cases, 12 Vitest tests and 15 Playwright tests. Both type checks, Ruff, ESLint, Alembic drift check, Python packaging and Next.js production build passed. The production script also refused to start without a volume path.

Creator authentication is mocked as permitted. Optional integrations, webhooks, teams, payments, uploads and advanced logic are excluded. Custom colours and fonts are implemented. CSV export, completion tracking, application dark mode and branching are deferred until all core checks pass. Physical keyboards on mobile devices, screen readers and other browser engines remain unverified.
