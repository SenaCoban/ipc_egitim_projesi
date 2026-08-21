import oracledb
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

inka = oracledb.connect(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")
cur = inka.cursor()

cur.execute('SELECT COUNT(*) FROM department')
print("Toplam department satiri:", cur.fetchone()[0])

cur.execute('SELECT id, name FROM department ORDER BY name')
print("\nDepartment listesi:")
for row in cur.fetchall():
    print(" ", row)

cur.execute('SELECT COUNT(*) FROM team')
print("\nToplam team satiri:", cur.fetchone()[0])

cur.execute("""
    SELECT department_id, COUNT(*) 
    FROM team 
    GROUP BY department_id 
    ORDER BY COUNT(*) DESC
""")
print("\nDepartment basina team sayisi:")
for row in cur.fetchall():
    print(" ", row)

inka.close()