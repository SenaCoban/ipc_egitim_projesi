import oracledb
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

inka = oracledb.connect(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")
cur = inka.cursor()
cur.execute("""
    SELECT EXTRACT(YEAR FROM CREATED_AT) AS yil, COUNT(*) AS adet
    FROM TRAININGHISTORY
    GROUP BY EXTRACT(YEAR FROM CREATED_AT)
    ORDER BY yil
""")
for yil, adet in cur.fetchall():
    print(f"  {int(yil)}: {adet}")
inka.close()