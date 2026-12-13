#!/bin/sh
set -eu

# Railway provides this path at runtime when a volume is attached.
: "${RAILWAY_VOLUME_MOUNT_PATH:?Attach a persistent volume first}"
: "${SIGNING_SECRET:?Set a persistent signing secret}"
: "${FRONTEND_URL:?Set the exact frontend origin}"
test -d "$RAILWAY_VOLUME_MOUNT_PATH" || exit 1
export DATABASE_URL="sqlite:///$RAILWAY_VOLUME_MOUNT_PATH/formora.db"

alembic upgrade head
python -m app.seed
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
