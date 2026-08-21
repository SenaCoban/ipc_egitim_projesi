"""
Legacy IPC egitim verisini (APXTEST) INKATEST.TRAININGHISTORY'ye
GERCEKTEN yazar. Once dry-run ile eslesenleri kontrol ettiginizden emin olun.

Calistirmadan once: pip install oracledb --break-system-packages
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

STATUS_MAP = {
    "GEÇTİ": "passed",
    "KALDI": "failed:first",
}


def normalize(name: str) -> str:
    name = re.sub(r"\(.*?\)", "", name or "")
    name = (name or "").replace("i", "İ").replace("ı", "I")
    return " ".join(name.strip().upper().split())


def main():
    apx = oracledb.connect(**APX)
    inka = oracledb.connect(**INKA)

    cur = inka.cursor()
    cur.execute('SELECT ID, AD_SOYAD FROM "user"')
    user_map = {normalize(name): uid for uid, name in cur.fetchall()}

    to_insert = []
    for table, training_id in LEGACY_TABLES.items():
        c = apx.cursor()
        c.execute(f'SELECT AD_SOYAD, "SONUÇ", TARIH FROM {table}')
        for ad_soyad, sonuc, tarih in c.fetchall():
            uid = user_map.get(normalize(ad_soyad))
            if not uid:
                continue
            status = STATUS_MAP.get((sonuc or "").strip().upper())
            if not status:
                print(f"[UYARI] Bilinmeyen sonuc degeri atlandi: {sonuc!r} ({ad_soyad})")
                continue
            exam_note = 100 if status == "passed" else 0
            to_insert.append(
                {
                    "user_id": uid,
                    "training_id": training_id,
                    "status": status,
                    "exam_note": exam_note,
                    "created_at": tarih,
                    "ad_soyad": ad_soyad,
                }
            )

    from collections import Counter
    year_counts = Counter(r["created_at"].year for r in to_insert)
    print("Yil bazli eslesen kayit:", dict(sorted(year_counts.items())))

    print(f"\nToplam eklenecek kayit: {len(to_insert)}\n")
    for r in to_insert:
        print(f"  user_id={r['user_id']:>4} training_id={r['training_id']} status={r['status']:12s} tarih={r['created_at']} ({r['ad_soyad']})")

    if not to_insert:
        print("\nEklenecek kayit yok, cikiliyor.")
        return

    onay = input(f"\n{len(to_insert)} kayit INKATEST.TRAININGHISTORY tablosuna INSERT edilecek. Devam edilsin mi? (evet/hayir): ")
    if onay.strip().lower() != "evet":
        print("Iptal edildi, hicbir sey yazilmadi.")
        return

    icur = inka.cursor()
    icur.execute("SELECT NVL(MAX(ID), 0) FROM TRAININGHISTORY")
    (next_id,) = icur.fetchone()
    next_id += 1

    inserted = 0
    for r in to_insert:
        # Ayni user+training icin zaten kayit var mi kontrol et (mukerrer onlemek icin)
        icur.execute(
            "SELECT COUNT(*) FROM TRAININGHISTORY WHERE USER_ID = :p_uid AND TRAINING_ID = :p_tid AND CREATED_AT = :p_cat",
            {"p_uid": r["user_id"], "p_tid": r["training_id"], "p_cat": r["created_at"]},
        )
        (exists_count,) = icur.fetchone()
        if exists_count > 0:
            print(f"  [ATLANDI - zaten var] user_id={r['user_id']} training_id={r['training_id']} tarih={r['created_at']}")
            continue

        icur.execute(
            """
            INSERT INTO TRAININGHISTORY (ID, USER_ID, TRAINING_ID, STATUS, EXAM_NOTE, ATTEMPT, CREATED_AT, UPDATED_AT)
            VALUES (:p_id, :p_uid, :p_tid, :p_status, :p_note, 1, :p_cat, :p_cat)
            """,
            {
                "p_id": next_id,
                "p_uid": r["user_id"],
                "p_tid": r["training_id"],
                "p_status": r["status"],
                "p_note": r["exam_note"],
                "p_cat": r["created_at"],
            },
        )
        next_id += 1
        inserted += 1

    inka.commit()
    print(f"\nTamamlandi. {inserted} yeni kayit eklendi, {len(to_insert) - inserted} kayit zaten mevcut oldugu icin atlandi.")

    apx.close()
    inka.close()


if __name__ == "__main__":
    main()