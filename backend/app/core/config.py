from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "AdAutopsy"
    APP_ENV: str = "development"
    APP_VERSION: str = "1.0.0"
    API_V1_PREFIX: str = "/api/v1"
    DEBUG: bool = False

    # Database (defaults to local SQLite for zero-config dev/test; PostgreSQL in Docker/prod)
    DATABASE_URL: str = "sqlite:///./adautopsy.db"

    # Security & JWT
    SECRET_KEY: str = "dev-insecure-change-in-production-adautopsy-secret-key-32chars"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14
    JWT_ALGORITHM: str = "HS256"
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Storage
    UPLOAD_DIR: str = "./storage/uploads"
    REPORT_DIR: str = "./storage/reports"
    MAX_UPLOAD_SIZE_MB: int = 50
    ALLOWED_IMAGE_TYPES: str = "image/jpeg,image/png,image/webp,image/gif"
    ALLOWED_VIDEO_TYPES: str = "video/mp4,video/webm,video/quicktime"

    # Background tasks / Redis / Celery
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://localhost:6379/0"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/1"
    USE_CELERY: bool = False

    # Optional AI enrichment (Ollama or OpenAI-compatible; deterministic engine runs even when unset)
    AI_PROVIDER: str = "deterministic"  # deterministic | ollama | openai_compatible
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "llama3.2"
    OPENAI_API_BASE: str = ""
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    # Backend-only Payment Provider Configuration (never exposed to frontend UI)
    BILLING_PROVIDER: str = "auto"  # auto | pesapal | dev
    PESAPAL_CONSUMER_KEY: str = ""
    PESAPAL_CONSUMER_SECRET: str = ""
    PESAPAL_BASE_URL: str = "https://cybqa.pesapal.com/pesapalv3"  # sandbox default; prod: https://pay.pesapal.com/v3
    PESAPAL_IPN_ID: str = ""
    PESAPAL_CALLBACK_URL: str = "http://localhost:3000/app/billing?status=returned"
    PESAPAL_IPN_URL: str = "http://localhost:8000/api/v1/billing/webhooks/provider"
    PESAPAL_WEBHOOK_SECRET: str = ""

    # Optional Google OAuth 2.0 (Sign in with Google)
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://localhost:3000/auth/google/callback"

    # Rate Limiting
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = 120

    @property
    def google_oauth_enabled(self) -> bool:
        return bool(self.GOOGLE_CLIENT_ID.strip() and self.GOOGLE_CLIENT_SECRET.strip())

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def allowed_mime_types(self) -> set[str]:
        imgs = [m.strip() for m in self.ALLOWED_IMAGE_TYPES.split(",") if m.strip()]
        vids = [m.strip() for m in self.ALLOWED_VIDEO_TYPES.split(",") if m.strip()]
        return set(imgs + vids)

    def ensure_directories(self) -> None:
        Path(self.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
        Path(self.REPORT_DIR).mkdir(parents=True, exist_ok=True)


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.ensure_directories()
    return settings
