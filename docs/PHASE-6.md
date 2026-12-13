# Typeform clone · Phase 6

## Start on Windows

Stop both old servers with Ctrl+C. Extract Typeform-Phase-6.zip into `D:\Typeform-Phase-6`. Keep the old folder. Use Python with uv 0.13.13 and Node 24.24.0.

To keep your Phase 5 forms, copy the stopped backend's formora.db and .env (if present) into the new backend folder before starting it. Keep your custom database path and creator email if applicable. Skip the copy for a fresh seeded demo. No schema changes are required.

Open PowerShell in the new backend. The one-time secret lets already-open forms submit across server restarts. Keep it private and save it in the backend only. If you already have a .env, add SIGNING_SECRET there separately.

```powershell
cd D:\Typeform-Phase-6\formora\backend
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
cd D:\Typeform-Phase-6\formora\frontend
npm.cmd ci
npm.cmd run build
npm.cmd run start
```

Open http://localhost:3000 in your browser. Use localhost consistently because the allowed browser origin must match. API docs are at http://localhost:8000/docs.

## Verify by hand

1. In the workspace, press Tab until Create form has focus. Press Enter. Type a name or press Escape to return to the same button. Try the three-dot menu with Up, Down and Escape.
2. In the builder, open Design, then Custom theme. Set text to the background colour. Use Improve contrast. Confirm the background stays the same. Reset the theme if you want the original defaults.
3. Open Preview and switch widths. Check that each question gets focus. Press Enter on a blank required field. Try Shift+Enter for a new line in long text.
4. In Event Registration, select a city. Go back, search for another city, then press Escape. Your earlier selection should remain.
5. Open Results. Scroll the response table sideways. Open a row using the keyboard, close it with Escape, then check Response summary.
6. In browser device mode, try 375, 768 and 1440 pixels. Turn on reduced motion and check that the questions change without sliding.

Use fictional data. Creator authentication is mocked. The public URL runs locally until deployment. The browser tests use an isolated database and simulated touch. A real phone keyboard and a screen reader still need hands-on testing.
