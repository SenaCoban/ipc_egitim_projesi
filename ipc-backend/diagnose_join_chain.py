import oracledb
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

conn = oracledb.connect(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")
cur = conn.cursor()

cur.execute('SELECT COUNT(*) FROM "user" WHERE IS_ACTIVE = 1')
print("Aktif kullanici sayisi:", cur.fetchone()[0])

cur.execute('SELECT COUNT(*) FROM "user" WHERE IS_ACTIVE = 1 AND TEAM_ID IS NOT NULL')
print("Aktif VE team_id dolu:", cur.fetchone()[0])

cur.execute("""
    SELECT COUNT(*) FROM "user" u
    JOIN TEAM t ON u.TEAM_ID = t.ID
    JOIN DEPARTMENT d ON t.DEPARTMENT_ID = d.ID
    WHERE u.IS_ACTIVE = 1
""")
print("Aktif + team + department zinciri tam olan:", cur.fetchone()[0])

cur.execute("""
    SELECT COUNT(*) FROM TRAININGHISTORY th
    JOIN "user" u ON th.USER_ID = u.ID
    WHERE u.IS_ACTIVE = 1
""")
print("Aktif kullanicinin traininghistory kaydi:", cur.fetchone()[0])

cur.execute("""
    SELECT COUNT(*) FROM TRAININGHISTORY th
    JOIN "user" u ON th.USER_ID = u.ID
    JOIN TEAM t ON u.TEAM_ID = t.ID
    JOIN DEPARTMENT d ON t.DEPARTMENT_ID = d.ID
    WHERE u.IS_ACTIVE = 1
""")
print("Aktif + team + department + traininghistory tam zincir:", cur.fetchone()[0])

conn.close()