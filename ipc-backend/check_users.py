import oracledb
import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

inka = oracledb.connect(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")
cur = inka.cursor()

cur.execute('SELECT COUNT(*) FROM "user"')
print("Toplam user sayisi:", cur.fetchone()[0])

cur.execute('SELECT ID, AD_SOYAD, INKA_PER_ID FROM "user" ORDER BY ID')
for row in cur.fetchall():
    print(row)

inka.close()