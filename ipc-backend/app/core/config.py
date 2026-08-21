""" Configuration file for application settings. """

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings. (from .env)"""

    # Application Spec
    APP_NAME: str
    DEBUG: bool
    API_VERSION: str
    DEFAULT_PAGINATION_LIMIT: int
    DEFAULT_PAGINATION_OFFSET: int
    SECRET_KEY: str = "change-this-secret-key"

    
    @property
    def PAGINATION_LIMIT(self) -> int:
        return self.DEFAULT_PAGINATION_LIMIT

    @property
    def PAGINATION_OFFSET(self) -> int:
        return self.DEFAULT_PAGINATION_OFFSET

    # Database URL's
    ORACLE_SYNC_URL: str
    ORACLE_ASYNC_URL: str
    APEX_DATABASE_URL: str

    # LDAP authentication
    LDAP_ENABLED: bool = False
    LDAP_SERVER_URI: str | None = None
    LDAP_DOMAIN: str | None = None
    LDAP_USER_DN_TEMPLATE: str | None = None
    LDAP_USE_SSL: bool = False
    LDAP_VALIDATE_CERT: bool = True

    # Local bootstrap user for frontend/backend integration tests
    SEED_MANAGER2_USER: bool = True
    SEED_MANAGER2_PASSWORD: str = "Manager123!"

    # Training renewal reminder window used by mail reminders and dashboard notifications
    TRAINING_REMINDER_WINDOW_DAYS: int = 14

    # Mail/SMTP settings
    MAIL_BACKEND: str = "smtp"
    MAIL_HOST: str = "localhost"
    MAIL_PORT: int = 1025
    MAIL_USERNAME: str = ""
    MAIL_PASSWORD: str = ""
    MAIL_USE_TLS: bool = False
    MAIL_FROM: str = "no-reply@example.com"

    # set .env
    model_config = SettingsConfigDict(env_file=".env", extra="allow")

@lru_cache()  # boosts performance by preventing redundant reading of settings.
def get_settings() -> Settings:
    """Retrieve cached application settings. """
    return Settings()

settings = get_settings()