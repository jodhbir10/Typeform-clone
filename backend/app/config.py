import secrets

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str = "sqlite:///./formora.db"
    frontend_url: str = "http://localhost:3000"
    default_creator_email: str = "creator@example.com"

    signing_secret: str = Field(
        default_factory=lambda: secrets.token_urlsafe(32), min_length=32
    )


settings = Settings()
