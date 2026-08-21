"""
1) IK_PER_M uzerinden legacy egitim kayitlarindaki isimlere karsilik gelen
   ama "user" tablosunda hesabi olmayan kisiler icin PASIF (IS_ACTIVE=0)
   user hesabi acar.
2) Ardindan migration_insert.py mantigiyla ayni AD_SOYAD uzerinden
   TRAININGHISTORY kayitlarini ekler.

Once DRY-RUN gosterir, onay isteyip yazar.
"""
import oracledb
import re
import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

APX = dict(user="APEX_KAREL", password="Ora!123", dsn="192.168.200.91:1521/apxtest")
INKA = dict(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")

LEGACY_TABLES = {
    "XXIPC_EGITIM_IPCA610": 1,
    "XXIPC_EGITIM_IPCA610_JSDT001": 2,
    "XXIPC_EGITIM_IPC7711": 3,
    "XXIPC_EGITIM_IPC620": 4,
}
STATUS_MAP = {"GEÇTİ": "passed", "KALDI": "failed:first"}


def normalize(name: str) -> str:
    name = re.sub(r"\(.*?\)", "", name or "")
    name = (name or "").replace("i", "İ").replace("ı", "I")
    return " ".join(name.strip().upper().split())


def get_hash(password: str) -> str:
    try:
        sys.path.insert(0, ".")
        from app.core.security import get_hash as app_get_hash
        return app_get_hash(password)
    except Exception:
        from passlib.hash import bcrypt
        return bcrypt.hash(password)


def main():
    apx = oracledb.connect(**APX)
    inka = oracledb.connect(**INKA)
    cur = inka.cursor()

    # IK_PER_M: per_id -> (ad, soyad)
    cur.execute("SELECT PER_ID, AD, SOYAD FROM IK_PER_M")
    perm_rows = cur.fetchall()
    name_to_perid = {normalize(f"{ad} {soyad}"): pid for pid, ad, soyad in perm_rows}
    perid_to_name = {pid: (ad, soyad) for pid, ad, soyad in perm_rows}

    # zaten hesabi olanlar
    cur.execute('SELECT INKA_PER_ID FROM "user" WHERE INKA_PER_ID IS NOT NULL')
    existing_perids = {r[0] for r in cur.fetchall()}

    # legacy tablolardaki tum distinct isimleri per_id'ye cevir
    needed_perids = set()
    for table in LEGACY_TABLES:
        c = apx.cursor()
        c.execute(f"SELECT DISTINCT AD_SOYAD FROM {table}")
        for (ad_soyad,) in c.fetchall():
            pid = name_to_perid.get(normalize(ad_soyad))
            if pid and pid not in existing_perids:
                needed_perids.add(pid)

    print(f"Hesap acilacak kisi sayisi: {len(needed_perids)}")
    print("Ornek (ilk 10):")
    for pid in list(needed_perids)[:10]:
        ad, soyad = perid_to_name[pid]
        print(f"  per_id={pid}  ad_soyad={ad} {soyad}  username=per{pid}")

    if not needed_perids:
        print("Eklenecek yeni hesap yok.")
        return

    onay = input(f"\n{len(needed_perids)} PASIF user hesabi olusturulacak. Devam edilsin mi? (evet/hayir): ")
    if onay.strip().lower() != "evet":
        print("Iptal edildi.")
        return

    cur.execute('SELECT NVL(MAX(ID), 0) FROM "user"')
    (next_id,) = cur.fetchone()
    next_id += 1

    placeholder_hash = get_hash("DegistirilecekSifre123!")
    created = 0
    for pid in needed_perids:
        ad, soyad = perid_to_name[pid]
        ad_soyad = f"{ad} {soyad}".strip()
        cur.execute(
            """
            INSERT INTO "user" (ID, NAME, SURNAME, AD_SOYAD, UNVAN, USERNAME,
                                 HASHED_PASSWORD, EMAIL, IS_ACTIVE, TEAM_ID, INKA_PER_ID)
            VALUES (:id, :name, :surname, :ad_soyad, 'Personel', :username,
                    :hashed_pw, :email, 0, NULL, :inka_per_id)
            """,
            {
                "id": next_id, "name": ad, "surname": soyad, "ad_soyad": ad_soyad,
                "username": f"per{pid}", "hashed_pw": placeholder_hash,
                "email": f"per{pid}@legacy.karel.local", "inka_per_id": pid,
            },
        )
        next_id += 1
        created += 1

    inka.commit()
    print(f"\n{created} pasif user hesabi olusturuldu.")
    print("Simdi migration_insert.py'yi tekrar calistirin; artik bu kisiler icin de eslesme bulunacak.")

    apx.close()
    inka.close()


if __name__ == "__main__":
    main()