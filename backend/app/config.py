from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str = "sqlite:///./formora.db"
    frontend_url: str = "http://localhost:3000"
    default_creator_email: str = "creator@example.com"


settings = Settings()
