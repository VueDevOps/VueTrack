import sqlite3

db = r"c:\Projects\helthjem_api\apps\api\data\app.db"
c = sqlite3.connect(db)
try:
    c.execute("ALTER TABLE parcels ADD COLUMN pickup_code text")
    c.commit()
    print("added pickup_code")
except Exception as e:
    print("alter:", e)

print("columns:", [r[1] for r in c.execute("pragma table_info(parcels)")])
try:
    print("migrations:", list(c.execute("select * from __drizzle_migrations")))
except Exception as e:
    print("migrations err:", e)
