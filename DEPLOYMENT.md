# AdAutopsy Production Deployment Guide

This guide turns AdAutopsy into a repeatable production deployment on any Docker-capable Linux VPS (Ubuntu 22.04/24.04, DigitalOcean, Hetzner, AWS EC2, Railway/Render, or Fly.io) with environment variables, secrets, database migrations, background workers, and backend-only payment gateway handling.

## 1. Prerequisites

- Linux host with Docker Engine 24+ and Docker Compose v2 (`docker compose version`)
- Domain name pointed at your host (with TLS via Caddy, Certbot/Nginx, or Cloudflare Tunnel)
- Strong secrets generated via `openssl rand -hex 32`

## 2. Environment Variables & Secrets

Create `.env` on the target host from `.env.example` (`chmod 600 .env` — never commit `.env`):

| Variable | Required | Purpose |
| --- | --- | --- |
| `APP_ENV` | Yes | Set to `production` (disables dev billing simulator) |
| `SECRET_KEY` | Yes | 64-char hex JWT signing key |
| `POSTGRES_PASSWORD` | Yes | Strong PostgreSQL password |
| `DATABASE_URL` | Yes | `postgresql+psycopg2://adautopsy:<pw>@postgres:5432/adautopsy` |
| `CORS_ORIGINS` | Yes | Comma-separated public origins (e.g. `https://app.yourdomain.com`) |
| `PESAPAL_CONSUMER_KEY` | Optional (for live billing) | Backend-only Pesapal v3 consumer key |
| `PESAPAL_CONSUMER_SECRET` | Optional (for live billing) | Backend-only Pesapal v3 consumer secret |
| `PESAPAL_BASE_URL` | Optional | `https://pay.pesapal.com/v3` (prod) or `https://cybqa.pesapal.com/pesapalv3` (sandbox) |
| `PESAPAL_CALLBACK_URL` | Optional | `https://app.yourdomain.com/app/billing?status=returned` |
| `PESAPAL_IPN_URL` | Optional | `https://app.yourdomain.com/api/v1/billing/webhooks/provider` |

> **Backend-only payment security:** Payment provider credentials and gateway identity stay strictly inside the backend service. Never expose `PESAPAL_*` variables as `NEXT_PUBLIC_*`.

## 3. One-Command Production Deploy

```bash
cp .env.example .env
# Edit .env with your production secrets and domain
chmod 600 .env
./scripts/deploy.sh
```

`scripts/deploy.sh` performs:
1. Validates required secrets in `.env` (blocks default/insecure `SECRET_KEY` in production).
2. Builds and starts `postgres`, `redis`, `backend`, `worker`, `frontend`, and `nginx`.
3. Runs `alembic upgrade head` inside the `backend` container.
4. Verifies `/health` returns HTTP 200.

## 4. Backups & Rollback

- **PostgreSQL backup:**
  ```bash
  docker compose exec -T postgres pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip > backup_$(date +%F).sql.gz
  ```
- **Rollback:** Check out the previous release tag and re-run `./scripts/deploy.sh`.
