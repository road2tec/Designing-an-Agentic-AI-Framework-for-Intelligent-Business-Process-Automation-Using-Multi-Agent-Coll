from functools import lru_cache
from typing import Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ENVIRONMENT: Literal["development", "production", "test"] = "development"
    MONGODB_URI: str = Field(..., min_length=1)
    MONGODB_DB_NAME: str = Field(default="retail_db", min_length=1)
    API_GATEWAY_URL: str = Field(default="http://127.0.0.1:4000", min_length=1)
    INTERNAL_SERVICE_KEY: str = Field(..., min_length=16)
    DEMO_MODE: bool = True
    LLM_PROVIDER: str = "openai"
    LLM_API_KEY: str = ""
    LLM_MODEL: str = "gpt-4o-mini"
    EMBEDDING_MODEL: str = "text-embedding-3-small"

    @model_validator(mode="after")
    def validate_llm_key_when_not_demo(self) -> "Settings":
        if not self.DEMO_MODE and not self.LLM_API_KEY.strip():
            raise ValueError("LLM_API_KEY is required when DEMO_MODE is false")
        return self


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
