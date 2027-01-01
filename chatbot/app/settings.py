from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        env_ignore_empty=True,
        extra="ignore",
    )

    faq_excel_path: Path = PROJECT_ROOT / "data/niagara-faq.xlsx"
    openrouter_token: SecretStr = Field(min_length=1)
    openrouter_model: str = "deepseek/deepseek-v4.1-flash-1017"
    params_path: Path = PROJECT_ROOT / "profiles/catalog.json"
    frontend_origin: str = "http://localhost:3000"
    # Sayt serveri bilan umumiy kalit. Bo'sh bo'lsa (mahalliy ish) tekshirilmaydi.
    chatbot_api_key: SecretStr = SecretStr("")
    # Butun server uchun umumiy chegara (barcha mehmonlar birga).
    requests_per_minute: int = Field(default=30, ge=1)
    requests_per_day: int = Field(default=1000, ge=1)
