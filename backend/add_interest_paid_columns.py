
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "family_finance.db"

connection = sqlite3.connect(DB_PATH)
cursor = connection.cursor()

try:
    for table in ("payments", "loan_payments"):
        cursor.execute(f"PRAGMA table_info({table})")
        existing_columns = {
            row[1] for row in cursor.fetchall()
        }

        if "interest_paid" not in existing_columns:
            cursor.execute(
                f"""
                ALTER TABLE {table}
                ADD COLUMN interest_paid FLOAT NOT NULL DEFAULT 0.0
                """
            )
            print(f"Added interest_paid to {table}")
        else:
            print(f"interest_paid already exists in {table}")

    connection.commit()
    print("\nDatabase updated successfully.")
    print("Existing records have been preserved.")

except Exception:
    connection.rollback()
    raise

finally:
    connection.close()
