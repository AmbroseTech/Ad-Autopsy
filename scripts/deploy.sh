#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [ ! -f ".env" ]; then
  echo "ERROR: .env file not found. Copy .env.example to .env and configure your secrets first." >&2
  exit 1
fi

set -a
source .env
set +a

if [ "${APP_ENV:-development}" = "production" ]; then
  if [ -z "${SECRET_KEY:-}" ] || [[ "$SECRET_KEY" == *"replace-with"* ]] || [[ "$SECRET_KEY" == *"dev-insecure"* ]]; then
    echo "ERROR: Refusing to deploy in production with an insecure SECRET_KEY." >&2
    exit 1
  fi
fi

echo "==> Building and starting AdAutopsy stack..."
docker compose up -d --build

echo "==> Waiting for backend health..."
for i in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:8000/health >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

echo "==> Running Alembic database migrations..."
docker compose exec -T backend alembic upgrade head

echo "==> Verifying service health..."
curl -fsS http://127.0.0.1:8000/health
echo ""
echo "AdAutopsy deployment healthy on port 8080 (Nginx), 3000 (Frontend), 8000 (Backend)."
