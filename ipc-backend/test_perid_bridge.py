import oracledb
import re
import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

APX = dict(user="APEX_KAREL", password="Ora!123", dsn="192.168.200.91:1521/apxtest")
INKA = dict(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")

LEGACY_TABLES = ["XXIPC_EGITIM_IPCA610", "XXIPC_EGITIM_IPCA610_JSDT001",
                 "XXIPC_EGITIM_IPC7711", "XXIPC_EGITIM_IPC620"]

def normalize(name: str) -> str:
    name = re.sub(r"\(.*?\)", "", name or "")
    return " ".join((name or "").strip().upper().split())

inka = oracledb.connect(**INKA)
cur = inka.cursor()

# IK_PER_M: isim -> PER_ID
cur.execute("SELECT PER_ID, AD, SOYAD FROM IK_PER_M")
name_to_perid = {normalize(f"{ad} {soyad}"): per_id for per_id, ad, soyad in cur.fetchall()}
print("IK_PER_M toplam kayit:", len(name_to_perid))

# user.INKA_PER_ID -> user.ID
cur.execute('SELECT ID, INKA_PER_ID FROM "user" WHERE INKA_PER_ID IS NOT NULL')
perid_to_userid = {per_id: uid for uid, per_id in cur.fetchall()}

apx = oracledb.connect(**APX)
matched, matched_no_account, unmatched = 0, 0, 0
sample_unmatched = []

for table in LEGACY_TABLES:
    c = apx.cursor()
    c.execute(f'SELECT AD_SOYAD FROM {table}')
    for (ad_soyad,) in c.fetchall():
        per_id = name_to_perid.get(normalize(ad_soyad))
        if per_id is None:
            unmatched += 1
            if len(sample_unmatched) < 15:
                sample_unmatched.append(ad_soyad)
            continue
        if per_id in perid_to_userid:
            matched += 1
        else:
            matched_no_account += 1

print(f"\nIK_PER_M'de isim eslesti + user hesabi VAR: {matched}")
print(f"IK_PER_M'de isim eslesti ama user hesabi YOK: {matched_no_account}")
print(f"IK_PER_M'de hic bulunamadi: {unmatched}")
print("\nOrnek bulunamayan isimler:")
for n in sample_unmatched:
    print(" ", n)