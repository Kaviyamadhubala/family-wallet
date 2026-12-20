
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

# Read database URL from environment.
# If DATABASE_URL is not configured, use local SQLite.
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "sqlite:///./family_finance.db"
)

# Convert PostgreSQL URLs to the psycopg 3 SQLAlchemy driver.
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace(
        "postgres://",
        "postgresql+psycopg://",
        1
    )

elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace(
        "postgresql://",
        "postgresql+psycopg://",
        1
    )

# Create database engine.
engine = create_engine(
    DATABASE_URL,
    connect_args=(
        {"check_same_thread": False}
        if DATABASE_URL.startswith("sqlite")
        else {}
    ),
    pool_pre_ping=True
)

# Create database session.
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

# Base class for SQLAlchemy models.
Base = declarative_base()


# Database dependency for FastAPI routes.
def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()
