from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    app_base_url: str = "http://localhost:3000"
    api_base_url: str = "http://localhost:8000"

    database_url: str = "sqlite+aiosqlite:///./amzbugbot_dev.db"
    redis_url: str = "redis://localhost:6379/0"

    admin_api_key: str = "change-me-admin-secret"
    ip_hash_salt: str = "change-me-ip-hash-salt"

    # Amazon MX providers: mock | keepa | creators_api
    amazon_provider: str = "mock"
    amazon_mx_associate_tag: str = "amzbugbotmx-20"
    keepa_api_key: str = ""
    amazon_creators_credential_id: str = ""
    amazon_creators_credential_secret: str = ""
    amazon_creators_version: str = "3.1"

    # Mercado Libre MX providers: mock | official | apify
    ml_provider: str = "mock"
    ml_client_id: str = ""
    ml_client_secret: str = ""
    ml_affiliate_tag: str = "amzbugbotmx"
    apify_api_token: str = ""

    # LLM providers: mock | openai
    llm_provider: str = "mock"
    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    openai_model: str = "gpt-4o-mini"

    admin_notify_webhook_url: str = ""

    # Cache TTLs (seconds)
    search_cache_ttl: int = 6 * 3600
    click_dedup_ttl: int = 600


@lru_cache
def get_settings() -> Settings:
    return Settings()
