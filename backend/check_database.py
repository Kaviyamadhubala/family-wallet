
import sqlite3
import os

DB_PATH = os.path.join(
    os.path.dirname(__file__),
    "family_finance.db"
)

if not os.path.exists(DB_PATH):
    print("ERROR: family_finance.db not found!")
    print("Expected location:", DB_PATH)
    raise SystemExit(1)

conn = sqlite3.connect(DB_PATH)
cursor = conn.cursor()

print("\n========== FAMILY WALLET DATABASE CHECK ==========\n")
print("Database file:", DB_PATH)

cursor.execute("""
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
    AND name NOT LIKE 'sqlite_%'
    ORDER BY name
""")

tables = cursor.fetchall()

for (table_name,) in tables:
    cursor.execute(f'SELECT COUNT(*) FROM "{table_name}"')
    count = cursor.fetchone()[0]

    cursor.execute(f'PRAGMA table_info("{table_name}")')
    columns = cursor.fetchall()

    print(f"\nTable: {table_name}")
    print(f"Records: {count}")
    print("Columns:")

    for column in columns:
        print(f"  - {column[1]} ({column[2]})")

print("\n========== DATABASE CHECK COMPLETED ==========\n")

conn.close()
