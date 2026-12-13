# Publish the assignment demo

## Cost and retention

Checked 13 December 2026. Use [Vercel Hobby](https://vercel.com/docs/plans/hobby) for a personal demo and [Railway Free](https://docs.railway.com/pricing/free-plan) for a single API service with one 0.5 GB volume. Expected subscription cost is $0 if eligible. Railway lists $5 in monthly usage, sleeping when idle and suspension after exhausting the allowance. Check the plan shown in your dashboard. Railway warns that trial-created volumes can be deleted 30 days after trial credits expire. Confirm retention before relying on trial storage. Back up important data separately. Do not enter card information or upgrade unless you accept the quoted cost.

This assignment has a shared mock creator. Anyone with access can read results and edit or delete demo forms. Use fictional responses only. Never import a personal database or commit credentials.

## 1. GitHub

Use the included Git history. In the extracted formora directory, with Git and GitHub CLI installed, run the following once for a new public repository.

```powershell
git status
gh auth login --web --git-protocol https
gh repo create typeform-builder-demo --public --source=. --remote=origin --push
gh repo view --web
```

Confirm the repository opens signed out. For an existing remote, use git push after checking its URL. To check the public clone, copy its HTTPS clone URL from Code, then run git clone followed by that URL in another folder. Follow the README there.

## 2. Railway

1. Create a project on the Free plan. Connect the public repository as a service. In Settings set Root Directory to `/backend`. Railway [detects the Dockerfile](https://docs.railway.com/builds/dockerfiles) there. Leave build and start overrides empty. An early build before configuration may fail. Finish the settings and redeploy.
2. Attach one [persistent volume](https://docs.railway.com/volumes/reference) to this service at `/data`. Keep one replica. Railway supplies RAILWAY_VOLUME_MOUNT_PATH. Never set that variable manually on the host. The start script derives `sqlite:////data/formora.db` from the mount. It runs migrations and the idempotent seed at runtime, before starting Uvicorn on PORT.
3. Generate a public domain in Networking. Record the HTTPS origin. Set Healthcheck Path to `/api/v1/health`. Use a target port matching PORT if prompted, e.g. explicitly set both to 8000.
4. Generate a private secret locally using `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Save the output in Railway service variable SIGNING_SECRET. Keep it unchanged on redeploy. Leave DEFAULT_CREATOR_EMAIL at its default. Complete FRONTEND_URL after creating the Vercel project.
5. Preserve the same service and volume on subsequent deployments. With a single SQLite volume, expect brief downtime on restarts. Back up the volume before changing migrations.

## 3. Vercel

1. Import the same repository under Add New Project. Set [Root Directory](https://vercel.com/docs/monorepos) to `frontend`, framework Next.js and Node 24.x. Use the committed lockfile with `npm ci` and `npm run build`. Keep the default output directory.
2. Set production NEXT_PUBLIC_API_URL to the Railway HTTPS origin followed by `/api/v1`, without a trailing slash. Deploy. Changing this value requires rebuilding the frontend.
3. Copy the stable Vercel production origin including https, with no path or trailing slash. Set it as Railway FRONTEND_URL. Apply the Railway changes. Wait for a healthy deploy. Use the production domain for testing because preview origins are excluded from CORS.
4. Check the API health URL for a status of ok and the Vercel /status page for a successful database connection. Check the browser network tab for failed requests if a cold start delays the first request. Retry after the service has awakened.

## 4. Acceptance test

1. Create a temporary form with required short text and yes/no questions. Reorder, publish and copy the link. Record the response count.
2. Open the copied /to/ link in a private browser window. Use Y or N and enter a unique fictional value such as demo-7319. Press Enter to submit. Check the thank-you message.
3. In Results confirm exactly one additional row. Check the value in the detail view and the count in Response summary.
4. Restart the Railway service from its deployment menu. Wait for health, then reopen Results in a new browser context. Verify the same row, count and public URL. Repeat after a redeploy with the original volume attached.
5. Record the verified demo and public repository URLs in the README. Check both signed out before submission. Never submit localhost URLs.
