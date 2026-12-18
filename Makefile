.PHONY: up down logs migrate seed test lint reset deploy

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f --tail=100

migrate:
	cd backend && .venv/bin/alembic upgrade head

seed:
	cd backend && .venv/bin/python seed.py

test:
	cd backend && .venv/bin/pytest -v
	cd frontend && npm run test && npm run typecheck

lint:
	cd backend && .venv/bin/ruff check app tests seed.py
	cd frontend && npm run typecheck

reset:
	docker compose down -v
	rm -f backend/adautopsy.db

deploy:
	./scripts/deploy.sh
