import sqlite3

c = sqlite3.connect(r"c:\Projects\helthjem_api\apps\api\data\app.db")
print("tables", [r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table'")])
for t in ["verification", "session", "user"]:
    try:
        cols = [r[1] for r in c.execute(f"pragma table_info({t})")]
        print(t, cols)
        rows = list(c.execute(f"select * from {t} order by rowid desc limit 8"))
        for row in rows:
            print(" ", row)
    except Exception as e:
        print(t, e)
