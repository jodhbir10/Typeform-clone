# Formora · Phase 2

## Run the creator API on Windows

Stop the previous backend with Ctrl+C. Extract Formora-Phase-2.zip into a new directory. Keep the Phase 1 folder as a backup. The example assumes both directories are on D and the original database uses the default path.

```powershell
cd D:\Formora-Phase-2\formora\backend
python -m uv sync --locked
```

To keep your old data, run the following once before starting the new server. The example skips an existing destination database. Close any SQLite editor first. For a fresh demo, skip this copy step.

```powershell
$old = 'D:\Formora-Phase-1\formora\backend\formora.db'
if (!(Test-Path .\formora.db)) {
    Copy-Item -LiteralPath $old -Destination .\formora.db -ErrorAction Stop
}
```

If the copy reports an error, check the source path before proceeding. If you changed DATABASE_URL or DEFAULT_CREATOR_EMAIL in Phase 1, use the corresponding database and creator email. No schema change is needed.

```powershell
python -m uv run alembic upgrade head
python -m uv run python -m app.seed
python -m uv run uvicorn app.main:app --reload
```

The seed skips populated databases. Open http://localhost:8000/docs and expand Forms and Questions. You can test the API without starting Next.js. The frontend at http://localhost:3000 still displays the connection check.

## Check a draft in Swagger

Choose Try it out and then Execute for each request. Paths below start at /api/v1/creator/forms. Copy IDs from the response body.

1. GET the collection. With the demo seed, the response counts are 15, 15 and 0.
2. POST to the collection with `{"title":"Phase 2 check"}`. Expect 201, a form ID and draft_revision 0.
3. POST to /{form_id}/questions with expected_revision 0 and the body below. Expect 201 and revision 1.

```json
{
  "type": "multiple_choice",
  "title": "Pick a colour",
  "choices": [{"label": "Blue"}, {"label": "Green"}]
}
```

4. Repeat step 3 with revision 0. Expect 409. GET the form to confirm only one question exists.
5. PUT to /{form_id}/questions/{question_id}/choices/reorder with revision 1. Submit `{"ids":["green-id","blue-id"]}` using the actual choice UUIDs in reverse order. Expect Green first and revision 2.
6. Restart the backend and GET the form. Check that the order persisted. DELETE only your test form using revision 2. Expect 204 and then 404 on GET.
