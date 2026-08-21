import oracledb
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

conn = oracledb.connect(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")
cur = conn.cursor()

cur.execute("SELECT column_name, data_type FROM all_tab_columns WHERE table_name = 'DEPARTMENT' ORDER BY column_id")
for row in cur.fetchall():
    print(row)

conn.close()