# Formora · Phase 5

## Start on Windows

Stop both old servers with Ctrl+C. Extract Formora-Phase-5.zip into `D:\Formora-Phase-5`. Keep the old folder. Use Python with uv 0.13.13 and Node 24.24.0.

To keep your Phase 4 forms, copy the stopped backend's formora.db and .env (if present) into the new backend folder before starting it. Keep your custom database path and creator email if applicable. Skip the copy for a fresh seeded demo. No schema changes are required.

Open PowerShell in the new backend. The one-time secret lets already-open forms submit across server restarts. Keep it private and save it in the backend only. If you already have a .env, add SIGNING_SECRET there separately.

```powershell
cd D:\Formora-Phase-5\formora\backend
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
cd D:\Formora-Phase-5\formora\frontend
npm.cmd ci
npm.cmd run build
npm.cmd run start
```

Open http://localhost:3000 in your browser. Use localhost consistently because the allowed browser origin must match. API docs are at http://localhost:8000/docs.

## Check Results by hand

These numbers assume a fresh demo. A database you copied will show your own submissions.

1. In the workspace, select the response count for Customer Feedback. Expect 15 submissions, with 10 on the first page and 5 on the second. Scroll sideways and choose email as the first column.
2. Search for Asha Rao. Open her row and check that Builder and Templates are both listed. Press Escape to return. Reset the search and try the time and version filters.
3. Open Response summary. Expect a rating average of 3.73 out of 5, Builder at 60% and 12 comments. The summary covers all submissions. Multiple selections can add up to more than 100%.
4. In Event Registration, check the group sizes. The minimum is 1, maximum 5 and average 2.07. Employee Engagement Survey should show an empty state.
5. Publish a new form and answer it in an InPrivate window. Open Results, check your row and republish with a changed question title. The old response should retain its original question wording.

Use fictional data. Creator access is mocked. Public links work locally until deployment. The code and Git history are in the ZIP. See INTERVIEW.md for explanations from all five phases.
