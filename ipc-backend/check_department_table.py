import oracledb
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

conn = oracledb.connect(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")
cur = conn.cursor()

cur.execute("SELECT COUNT(*) FROM DEPARTMENT")
print("Toplam department satiri:", cur.fetchone()[0])

cur.execute("SELECT id, name FROM DEPARTMENT ORDER BY id")
for row in cur.fetchall():
    print(row)

conn.close()