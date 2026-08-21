"""
Legacy IPC egitim verisini (APXTEST) INKATEST.TRAININGHISTORY'ye
tasimadan once DRY-RUN raporu uretir. HICBIR SEY YAZMAZ.

Calistirmadan once: pip install oracledb --break-system-packages
"""
import oracledb
import re

import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

APX = dict(user="APEX_KAREL", password="Ora!123", dsn="192.168.200.91:1521/apxtest")
INKA = dict(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")

# legacy tablo -> TRAINING.ID eslemesi
LEGACY_TABLES = {
    "XXIPC_EGITIM_IPCA610": 1,
    "XXIPC_EGITIM_IPCA610_JSDT001": 2,
    "XXIPC_EGITIM_IPC7711": 3,
    "XXIPC_EGITIM_IPC620": 4,
}

def normalize(name: str) -> str:
    name = re.sub(r"\(.*?\)", "", name or "")
    name = (name or "").replace("i", "İ").replace("ı", "I")
    return " ".join(name.strip().upper().split())

def main():
    apx = oracledb.connect(**APX)
    diag = apx.cursor()
    diag.execute("SELECT PARAMETER, VALUE FROM NLS_DATABASE_PARAMETERS WHERE PARAMETER LIKE '%CHARACTERSET%'")
    for param, value in diag.fetchall():
        print(f"[DEBUG] {param} = {value}")

    diag2 = apx.cursor()
    diag2.execute("SELECT AD_SOYAD FROM XXIPC_EGITIM_IPCA610 WHERE AD_SOYAD LIKE '%YURTALAN%'")
    for (name,) in diag2.fetchall():
        print(f"[DEBUG] raw name: {name!r}")
        print(f"[DEBUG] raw bytes: {name.encode('utf-8', errors='replace')}")
    inka = oracledb.connect(**INKA)

    # INKATEST kullanicilarini isimden ID'ye haritala
    cur = inka.cursor()
    cur.execute('SELECT ID, AD_SOYAD FROM "user"')
    user_map = {normalize(name): uid for uid, name in cur.fetchall()}

    matched, unmatched = [], []

    for table, training_id in LEGACY_TABLES.items():
        c = apx.cursor()
        c.execute(f'SELECT AD_SOYAD, "SONUÇ", TARIH FROM {table}')
        for ad_soyad, sonuc, tarih in c.fetchall():
            uid = user_map.get(normalize(ad_soyad))
            row = {
                "tablo": table, "ad_soyad": ad_soyad, "sonuc": sonuc,
                "tarih": tarih, "training_id": training_id, "user_id": uid,
            }
            (matched if uid else unmatched).append(row)

    print("\n--- USER TABLOSUNDAKI GERCEK ISIMLER (placeholder olmayanlar) ---")
    real_users = {k: v for k, v in user_map.items() if not k.startswith("PERSONEL_")}
    for norm_name, uid in real_users.items():
        print(f"  {norm_name!r} -> user_id={uid}")

    print(f"\nToplam user kaydi: {len(user_map)}  |  Gercek isimli: {len(real_users)}")

    print("\n--- BU GERCEK ISIMLER LEGACY TABLOLARDA VAR MI? ---")
    all_legacy_names = set()
    for r in matched + unmatched:
        all_legacy_names.add(normalize(r["ad_soyad"]))
    for norm_name in real_users:
        found = norm_name in all_legacy_names
        print(f"  {norm_name:30s} legacy'de var mi: {found}")

    print("\n--- KISMI (SOYAD) ARAMA ---")
    target_surnames = ["DEMİRHAN", "AYGEN", "ÇIRPAN", "ÖZTÜRK", "KUL", "VARKAN"]
    for r in matched + unmatched:
        norm = normalize(r["ad_soyad"])
        for surname in target_surnames:
            if surname in norm:
                print(f"  eslesme adayi: {r['ad_soyad']!r}  (normalize: {norm!r})  tablo={r['tablo']}")

    print(f"\nEslesen: {len(matched)}  |  Esleşmeyen: {len(unmatched)}\n")

    print("--- ESLESMEYEN ISIMLER (once bunlari kontrol edin) ---")
    seen = set()
    for r in unmatched:
        key = r["ad_soyad"]
        if key not in seen:
            seen.add(key)
            print(f"  {r['tablo']:35s} {r['ad_soyad']}")

    print(f"\n--- ESLESEN ORNEK (ilk 10) ---")
    for r in matched[:10]:
        print(f"  {r['ad_soyad']:30s} -> user_id={r['user_id']} training_id={r['training_id']} sonuc={r['sonuc']} tarih={r['tarih']}")

    apx.close()
    inka.close()

if __name__ == "__main__":
    main()