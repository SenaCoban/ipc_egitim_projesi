import oracledb
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

conn = oracledb.connect(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")
cur = conn.cursor()

print("--- 3 bilinen ust departman ve INKA_BOLUM_ID ---")
cur.execute("""
    SELECT ID, NAME, INKA_BOLUM_ID FROM DEPARTMENT
    WHERE NAME IN (
        'ÖZEL ELEKTRONİK ÜRETİM DRKL.',
        'SERİ ELEKTRONİK ÜRETİM DRKL.',
        'KALİTE, İSG VE SÜRDÜRÜLEBİLİRLİK DRKL.'
    )
""")
for row in cur.fetchall():
    print(row)

print("\n--- IK_BOLUM sutunlari ---")
cur.execute("SELECT column_name, data_type FROM all_tab_columns WHERE table_name = 'IK_BOLUM' ORDER BY column_id")
for row in cur.fetchall():
    print(row)

conn.close()