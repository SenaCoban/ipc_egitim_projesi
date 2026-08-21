import oracledb
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

conn = oracledb.connect(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")
cur = conn.cursor()

cur.execute("""
    SELECT d.id, d.name, COUNT(*) as kisi_sayisi
    FROM "user" u
    JOIN TEAM t ON u.TEAM_ID = t.ID
    JOIN DEPARTMENT d ON t.DEPARTMENT_ID = d.ID
    WHERE u.IS_ACTIVE = 1
    GROUP BY d.id, d.name
    ORDER BY kisi_sayisi DESC
""")
for row in cur.fetchall():
    print(row)

conn.close()