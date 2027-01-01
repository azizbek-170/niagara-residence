from functools import lru_cache

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: SecretStr
    cors_origins: list[str] = ["http://localhost:3000"]
    environment: str = "development"
    jwt_secret: SecretStr
    access_minutes: int = 15
    # Both empty: no message about new leads is sent.
    telegram_bot_token: SecretStr = SecretStr("")
    telegram_chat_id: str = ""
    # Header in which a trusted proxy puts the visitor's address ("cf-connecting-ip" behind
    # Cloudflare). Leave empty without a proxy: a visitor could set the header themselves.
    client_ip_header: str = ""
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @model_validator(mode="after")
    def validate_settings(self):
        if not self.database_url.get_secret_value().startswith("postgresql+psycopg://"):
            raise ValueError("Use PostgreSQL with psycopg")
        if len(self.jwt_secret.get_secret_value()) < 40:
            raise ValueError("JWT_SECRET needs at least 40 random characters")
        if self.jwt_secret.get_secret_value().startswith("REPLACE"):
            raise ValueError("JWT_SECRET is still the example value")
        if self.environment == "production" and any(
            not s.startswith("https://") for s in self.cors_origins
        ):
            raise ValueError("Production needs explicit HTTPS origins")
        return self


@lru_cache
def settings():
    return Settings()
