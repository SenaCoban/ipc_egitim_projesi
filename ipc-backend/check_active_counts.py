import oracledb
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

inka = oracledb.connect(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")
cur = inka.cursor()

cur.execute('SELECT IS_ACTIVE, COUNT(*) FROM "user" GROUP BY IS_ACTIVE')
print("IS_ACTIVE dagilimi:")
for is_active, cnt in cur.fetchall():
    print(f"  IS_ACTIVE={is_active}: {cnt} kisi")

cur.execute('SELECT COUNT(*) FROM "user" WHERE IS_ACTIVE = 1 AND TEAM_ID IS NOT NULL')
print("\nAktif VE bir takima bagli kisi sayisi:", cur.fetchone()[0])

cur.execute('SELECT COUNT(DISTINCT TEAM_ID) FROM "user" WHERE IS_ACTIVE = 1')
print("Aktif kullanicilarin bagli oldugu farkli takim sayisi:", cur.fetchone()[0])

inka.close()