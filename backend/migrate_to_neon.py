
import os
from sqlalchemy import create_engine, select, func, text
from sqlalchemy.exc import SQLAlchemyError

# Import models so all tables are registered.
from app import models
from app.database import Base

SQLITE_PATH = os.path.join(
    os.path.dirname(__file__),
    "family_finance.db"
)

NEON_URL = os.getenv("DATABASE_URL")

if not os.path.exists(SQLITE_PATH):
    raise FileNotFoundError(
        f"SQLite database not found: {SQLITE_PATH}"
    )

if not NEON_URL:
    raise ValueError(
        "DATABASE_URL is not configured."
    )

# Normalize Neon URL for psycopg 3.
if NEON_URL.startswith("postgres://"):
    NEON_URL = NEON_URL.replace(
        "postgres://", "postgresql+psycopg://", 1
    )
elif NEON_URL.startswith("postgresql://"):
    NEON_URL = NEON_URL.replace(
        "postgresql://", "postgresql+psycopg://", 1
    )

source_engine = create_engine(
    f"sqlite:///{SQLITE_PATH}"
)

target_engine = create_engine(
    NEON_URL,
    pool_pre_ping=True
)


def migrate():
    print("\nStarting Family Wallet migration...\n")

    tables = Base.metadata.sorted_tables

    with source_engine.connect() as source:
        # Check that all source tables exist.
        existing_source = set(
            source.execute(text("""
                SELECT name
                FROM sqlite_master
                WHERE type = 'table'
            """)).scalars()
        )

        for table in tables:
            if table.name not in existing_source:
                raise RuntimeError(
                    f"Source table missing: {table.name}"
                )

        # Create target tables if they do not exist.
        Base.metadata.create_all(target_engine)

        with target_engine.begin() as target:

            # Refuse to overwrite existing records.
            for table in tables:
                count = target.execute(
                    select(func.count()).select_from(table)
                ).scalar_one()

                if count > 0:
                    raise RuntimeError(
                        f"Neon table '{table.name}' "
                        f"already contains {count} records. "
                        "Migration stopped to prevent duplicates."
                    )

            total_records = 0

            # Copy records in foreign-key dependency order.
            for table in tables:
                rows = source.execute(
                    select(table)
                ).mappings().all()

                if rows:
                    target.execute(
                        table.insert(),
                        [dict(row) for row in rows]
                    )

                count = len(rows)
                total_records += count

                print(
                    f"Migrated {table.name}: {count} records"
                )

            # Reset PostgreSQL ID sequences after preserving IDs.
            for table in tables:
                if "id" not in table.c:
                    continue

                table_name = table.name

                target.execute(
                    text(f"""
                        SELECT setval(
                            pg_get_serial_sequence(
                                '"{table_name}"', 'id'
                            ),
                            COALESCE(
                                (SELECT MAX(id)
                                 FROM "{table_name}"),
                                1
                            ),
                            EXISTS(
                                SELECT 1
                                FROM "{table_name}"
                            )
                        )
                    """)
                )

            print("\nVerifying migrated records...\n")

            for table in tables:
                source_count = source.execute(
                    select(func.count()).select_from(table)
                ).scalar_one()

                target_count = target.execute(
                    select(func.count()).select_from(table)
                ).scalar_one()

                print(
                    f"{table.name}: "
                    f"SQLite={source_count}, "
                    f"Neon={target_count}"
                )

                if source_count != target_count:
                    raise RuntimeError(
                        f"Record count mismatch: {table.name}"
                    )

    print("\n====================================")
    print("MIGRATION COMPLETED SUCCESSFULLY")
    print(f"Total records migrated: {total_records}")
    print("====================================\n")


if __name__ == "__main__":
    try:
        migrate()
    except Exception as error:
        print("\nMIGRATION FAILED:")
        print(str(error))
        raise
    finally:
        source_engine.dispose()
        target_engine.dispose()
