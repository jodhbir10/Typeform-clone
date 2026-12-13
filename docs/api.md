# Creator API

All paths in this table are relative to /api/v1/creator/forms. The collection itself has no trailing slash. Use GET /api/v1/health for readiness and /docs for interactive requests.

| Path | Methods | Purpose |
|---|---|---|
| Collection | GET, POST | Search forms or create a titled draft |
| /{form_id} | GET, PATCH, DELETE | Read, update or soft-delete |
| /{form_id}/duplicate | POST | Copy editable content to a new draft |
| /{form_id}/questions | GET, POST | Ordered questions or append |
| /{form_id}/questions/reorder | PUT | Set the complete order |
| /{form_id}/questions/{question_id} | GET, PATCH, DELETE | Read, update or delete |
| /{form_id}/questions/{question_id}/duplicate | POST | Append a copy with new IDs |
| /{form_id}/questions/{question_id}/choices | GET, POST | Read ordered choices or append a label |
| /{form_id}/questions/{question_id}/choices/{choice_id} | PATCH, DELETE | Rename or remove a choice |
| /{form_id}/questions/{question_id}/choices/reorder | PUT | Set the complete choice order |

## Conventions

- Use search, page (starts at 1), page_size (1–100), sort (updated_at, title or response_count) and direction (asc or desc). Defaults are page 1, 20 items, newest first. SQLite's default case folding is strongest for ASCII. Percent and underscore are literal search characters.
- Every write to an existing form requires the expected_revision query parameter, including duplication. Use the last draft_revision returned by the server. A successful mutation increments it once. Copying a form leaves the source unchanged. The new draft starts at zero.
- Creates and duplicates return 201. Other successful edits return 200 with the complete draft, including after deleting a question or choice. Form deletion returns 204. Missing or inaccessible records return 404.
- PATCH changes supplied fields only. Theme supports background, accent and text as six-digit hex colours plus font. Set a theme property to null to remove it. Screen fields are title, description and button. Set welcome_screen to null to disable it.
- Question types are short_text, long_text, email, number, multiple_choice, dropdown, yes_no and rating. A rating defaults to five. Null clears optional limits. Empty question titles and choices are allowed while drafting. Both choice types keep options when switching between them. Switching to a non-choice type removes draft choices. Snapshots remain unchanged.
- A reorder body contains an ids array with all sibling UUIDs exactly once. Positions start at zero. To update choices after creation, use the choice endpoints.
- A 409 conflict requires reloading the server draft and reconciling unsaved changes. Validation failures return 422. Errors contain code, message and an errors array with field and message for each issue. See [the manual check](PHASE-2.md).

## Atomic builder saves

PUT /api/v1/creator/forms/{form_id}/draft?expected_revision=N accepts title, theme, welcome_screen, thank_you_screen and questions. Each question includes a UUID, all settings and an ordered choices array containing UUIDs and labels. The frontend strips server-owned properties and positions. This is a complete replacement of editable content. Omitting an existing question or option from its array removes it from the draft. Use PATCH for isolated fields.

The server validates the form revision, ownership, IDs and settings inside one transaction. New rows use client-generated UUIDs to keep rapid edits associated with the right item before the first save returns. The result is the complete draft with a new revision. Stale writes return 409, invalid batches return 422 and neither changes the saved form.

## Publication and responses

Creator paths below start with /api/v1/creator/forms. Both POST actions require the current expected_revision query parameter. A stale draft returns 409. An incomplete draft returns 422 on publish.

| Method | Path | Success |
|---|---|---|
| GET | /{form_id}/publication | 200 with slug, status and latest version metadata |
| GET | /{form_id}/versions | 200 with newest version metadata first |
| POST | /{form_id}/publish | 201 with publication status |
| POST | /{form_id}/unpublish | 200 with closed status |

GET /api/v1/public/forms/{slug} returns form, version_id and token. Unknown links return 404. Closed links return 410. POST to the same path with /responses appended. Send the issued version_id and token, a submission_key UUID and an answers array. Each item contains question_id and value. Use strings for text and email, booleans for yes/no, numbers for numeric questions, integers for ratings and arrays of choice UUID strings for dropdowns and multiple choice. Omit unanswered optional fields.

Invalid answers return 422 with a field such as answers.{question_id}. Success returns only an accepted flag. A new response returns 201. Retrying the same submission key and answers on the same version returns 200. Changing accepted answers under the same key returns 409. Signed older versions remain usable while the form is open.

## Results

All three reads are under /api/v1/creator/forms/{form_id}. Unknown or deleted forms return 404. Creator access is mocked. These routes need authentication before handling real personal data.

| GET path | Result |
|---|---|
| /responses | Form title, filtered total, versions, page, page size, ordered columns and submission rows |
| /responses/{response_id} | Original form title, ordered questions, submission time, version and answers. Cross-form IDs return 404. |
| /summary | All-time response total and per-question statistics across every published version |

Page starts at 1. The page_size default is 10, maximum 100. Search with search (up to 200 characters) on text and email answers. SQLite case folding is limited for non-ASCII characters. The days filter uses a rolling UTC window of 1 to 3650 days. The version filter takes a positive publication number. All filters combine before pagination. Out-of-range pages have an empty items list. Invalid query values return 422.

Response keys are stable question UUIDs. Choice answers are arrays of original labels. Skipped answers are absent. The table also uses a dash for questions absent from an older version. Open the detail to see exactly which questions were asked. Newest submissions come first, with a UUID tie-breaker for equal timestamps. Offset pagination can shift when new submissions arrive.

The summary groups by stable question ID and type. The latest published wording for each group is shown. Renamed choices retain their counts by choice ID. The denominator is the number of nonblank answers to that question. A multi-select response contributes once per selected option. Recent text lists the newest five nonblank answers. No data gives a null average. Rating averages combine raw scores across scales and use the highest published scale for display. Scales above 100 show only observed scores. Avoid changing the scale when the results need to be comparable.
