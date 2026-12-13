# Formora · Phase 3

## Install on Windows

Stop both old terminals with Ctrl+C. Extract Formora-Phase-3.zip into D:\Formora-Phase-3. Keep your old folder as a backup. Use a new destination so the two applications never write to the same database.

In PowerShell, run the following. Use the previous Phase 1 or Phase 2 database only if you want to preserve your own forms. The example uses the default Phase 2 path. If you skipped Phase 2, change the source to Phase 1. Skip the copy for a fresh demo.

```powershell
cd D:\Formora-Phase-3\formora\backend
python -m uv sync --locked
$old = 'D:\Formora-Phase-2\formora\backend\formora.db'
if (!(Test-Path .\formora.db)) {
    Copy-Item -LiteralPath $old -Destination .\formora.db -ErrorAction Stop
}
```

If a requested copy fails, verify the source location before seeding. Anyone using a custom creator email or database location should carry over the corresponding settings. The schema is unchanged.

```powershell
python -m uv run alembic upgrade head
python -m uv run python -m app.seed
python -m uv run uvicorn app.main:app --reload
```

In another PowerShell window, start the frontend.

```powershell
cd D:\Formora-Phase-3\formora\frontend
npm.cmd ci
npm.cmd run dev -- --hostname 127.0.0.1
```

Open http://localhost:3000 in your browser. Type localhost exactly because the default CORS configuration allows this origin. The previous connection check is now at http://localhost:3000/status.

## Six checks to try

1. Switch between List and Grid. Search for Feedback, clear the search and create a new form.
2. Add Multiple Choice. Enter a question, description and two options. Turn on Required and Multiple selections. Drag an option using its grip or focus the grip and use Space, Arrow Down and Space.
3. Add Email, move it above the first question, then duplicate and delete the duplicate from its menu.
4. Edit the welcome and thank-you screens. Choose Design, try a colour preset, change the font under Custom theme and inspect the mobile canvas.
5. Wait for Saved and reload. Stop the API, type a change and wait for Failed. Restart the API and press Retry. Check that the edit survived. A reload before saving offers a recovery choice when local storage is available.
6. Return to Forms. Rename, duplicate and delete only your test forms. Check that a copy is a draft with zero responses.

The canvas is for editing. Interactive respondent preview and public links are Phase 4 work. Results are planned for Phase 5.
