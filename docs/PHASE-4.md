# Formora · Phase 4

## Start on Windows

Stop both old servers with Ctrl+C. Extract Formora-Phase-4.zip into `D:\Formora-Phase-4`. Keep the old folder. Use Python with uv 0.13.13 and Node 24.24.0.

To keep your Phase 3 forms, copy the stopped backend's formora.db into the new backend folder before starting it. Keep your custom database path and creator email if applicable. Skip the copy for a fresh seeded demo. No schema changes are required.

Open PowerShell in the new backend. The one-time secret lets already-open forms submit across server restarts. Keep it private and save it in the backend only. If you already have a .env, add SIGNING_SECRET there separately.

```powershell
cd D:\Formora-Phase-4\formora\backend
python -m pip install uv==0.13.13
python -m uv sync --locked
if (!(Test-Path .env)) {
    python -c "import secrets; print('SIGNING_SECRET=' + secrets.token_urlsafe(32))" |
        Set-Content -Encoding ascii .env
}
python -m uv run alembic upgrade head
python -m uv run python -m app.seed
python -m uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Leave that window running. Open a second PowerShell window.

```powershell
cd D:\Formora-Phase-4\formora\frontend
npm.cmd ci
npm.cmd run build
npm.cmd run start
```

Open http://localhost:3000 in your browser. Use localhost consistently because the allowed browser origin must match. API docs are at http://localhost:8000/docs.

## Verify the flow

1. Open Customer Feedback. Note the response count first. Try Preview at both widths. Finish it and check the count stays the same.
2. Create a form. Add Yes/No and Short Text. Try publishing a blank question, then enter titles and make the second question required. Publish and copy the link.
3. Paste it into an InPrivate window on this computer. Press Y, wait for the next question and press Enter on an empty answer. Enter a name and submit. Refresh the workspace and confirm one response.
4. Change a title. Reload the public link before and after publishing again. Only the second reload should show the new title.
5. In Share, unpublish and reload the link. Check for the closed message. Republish and check the same URL opens again.
6. Try Event Registration. Search for a city, use arrows and Enter, then go back to check the answer. Shift+Enter adds a line in long text. For a retry check, go offline before submitting, reconnect and choose Retry without reloading.

The public link is local until deployment. Creator access is mocked. Use fictional data. Answers stay in memory during navigation and retries. Refreshing discards unfinished answers. Detailed results follow in Phase 5.
