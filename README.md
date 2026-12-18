# AdAutopsy

**Find out why your ads work, why they fail, and how to make them better.**

AdAutopsy is an AI-powered advertising intelligence and creative optimization platform with a deterministic media & copy diagnostic engine, 10-dimension Ad Health Score, evidence-backed findings, AI Improvement Studio, Hook Lab, Creative Battle, CSV performance analytics, A/B Experiment Lab, white-label agency PDF reports, and backend-only subscription billing.

## Architecture

- **Frontend (`frontend/`)**: Next.js 15 (App Router), React 19, TypeScript strict mode, Tailwind CSS, Recharts, Lucide icons.
- **Backend (`backend/`)**: FastAPI, SQLAlchemy 2, Alembic migrations, Pydantic v2, Pillow + FFmpeg media inspection, ReportLab PDF export, Celery + Redis workers.
- **Infrastructure**: Docker Compose (`postgres`, `redis`, `backend`, `worker`, `frontend`, `nginx`), GitHub Actions CI/CD.
- **Security**: Argon2/bcrypt password hashing, JWT auth, RBAC & workspace isolation, strict SSRF URL validation, rate limiting, security headers, audit logging.
- **Billing**: Configurable SaaS subscription plans (`Free`, `Pro`, `Agency`, `Business`) with backend-only payment gateway integration (Pesapal v3 + local development fallback).

## Quick Start (Local)

```bash
# 1. Backend
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/alembic upgrade head
.venv/bin/python seed.py
.venv/bin/uvicorn app.main:app --reload --port 8000

# 2. Frontend (in a second terminal)
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` — demo login: `demo@adautopsy.io` / `DemoPass123!`.

## Docker Compose

```bash
cp .env.example .env
make up
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for production deployment, environment variables, secrets, and backups.

## Running Tests & Linting

```bash
make lint
make test
```
