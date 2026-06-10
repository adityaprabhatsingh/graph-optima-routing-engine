import os
from pydantic_settings import BaseSettings
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./surveillance.db"
    JWT_SECRET: str = "4f9b8c2d1e0a8f7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    CROWD_SPIKE_THRESHOLD: int = 5
    LOITERING_TIME_LIMIT: int = 30

    class Config:
        # Load from .env file inside or outside backend directory
        env_file = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
        if not os.path.exists(env_file):
            env_file = ".env"
        extra = "ignore"

settings = Settings()

# If SQLite is relative, resolve it relative to the backend directory to prevent
# multiple databases from being created when running from different working directories.
if settings.DATABASE_URL.startswith("sqlite:///"):
    db_part = settings.DATABASE_URL.replace("sqlite:///", "")
    # If the path is relative (doesn't start with / or drive letters)
    if not os.path.isabs(db_part) and not db_part.startswith("/"):
        clean_db_part = db_part.replace("./", "")
        backend_dir = os.path.dirname(os.path.abspath(__file__))
        abs_db_path = os.path.join(backend_dir, clean_db_part)
        settings.DATABASE_URL = f"sqlite:///{abs_db_path}"

# Adjust connection arguments for SQLite if fallback is used
connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False

engine = create_engine(settings.DATABASE_URL, connect_args=connect_args)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
