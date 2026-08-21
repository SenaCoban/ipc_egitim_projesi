"""
XXIPC_EGITIM_KATILIMCI + XXIPC_EGITIM_PLAN (APXTEST) verisini
INKATEST.TRAININGHISTORY'ye tasir. PER_ID -> "user".INKA_PER_ID ile eslesir.

Once DRY-RUN olarak calisir (hicbir yazma yapmaz), rapor sonunda
onay isteyip gercek INSERT'i yapar.

Calistirmadan once: pip install oracledb --break-system-packages
"""
import oracledb
import sys
import io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

APX = dict(user="APEX_KAREL", password="Ora!123", dsn="192.168.200.91:1521/apxtest")
INKA = dict(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")

# EGITIM_BASLIK_ID -> TRAINING.ID eslemesi (IK_EGITIM_BASLIK'tan dogrulandi)
BASLIK_TO_TRAINING = {
    842: 1,  # IPC A 610 Egitimi
    502: 2,  # IPC A 610 / J-STD-001
    420: 3,  # IPC 7711/7721
    370: 4,  # IPC/WHMA-A-620
}

STATUS_MAP = {
    "GEÇTİ": "passed",
    "KALDI": "failed:first",
}


def main():
    apx = oracledb.connect(**APX)
    inka = oracledb.connect(**INKA)

    # user.INKA_PER_ID -> user.ID haritasi
    cur = inka.cursor()
    cur.execute('SELECT ID, INKA_PER_ID FROM "user" WHERE INKA_PER_ID IS NOT NULL')
    per_id_to_user_id = {per_id: uid for uid, per_id in cur.fetchall()}

    c = apx.cursor()
    c.execute(
        """
        SELECT
            k.PER_ID,
            k.GECTI_GECEMEDI,
            p.BASLANGIC_TARIH,
            p.EGITIM_BASLIK_ID
        FROM XXIPC_EGITIM_KATILIMCI k
        JOIN XXIPC_EGITIM_PLAN p ON p.IPC_PLAN_ID = k.IPC_PLAN_ID
        WHERE k.GECTI_GECEMEDI IS NOT NULL
        """
    )
    rows = c.fetchall()

    to_insert = []
    skipped_no_training = 0
    skipped_no_user = 0
    skipped_bad_status = 0

    for per_id, sonuc, tarih, baslik_id in rows:
        training_id = BASLIK_TO_TRAINING.get(baslik_id)
        if not training_id:
            skipped_no_training += 1
            continue

        user_id = per_id_to_user_id.get(per_id)
        if not user_id:
            skipped_no_user += 1
            continue

        status = STATUS_MAP.get((sonuc or "").strip().upper())
        if not status:
            skipped_bad_status += 1
            continue

        to_insert.append(
            {
                "user_id": user_id,
                "per_id": per_id,
                "training_id": training_id,
                "status": status,
                "created_at": tarih,
            }
        )

    print(f"Toplam legacy satir: {len(rows)}")
    print(f"  - Bizim 4 IPC egitimine ait olmayan (atlandi): {skipped_no_training}")
    print(f"  - user tablosunda karsiligi olmayan PER_ID (atlandi): {skipped_no_user}")
    print(f"  - Bilinmeyen sonuc degeri (atlandi): {skipped_bad_status}")
    print(f"  -> Eklenebilecek kayit: {len(to_insert)}\n")

    print("--- EKLENECEK KAYITLAR ---")
    for r in to_insert:
        print(
            f"  user_id={r['user_id']:>4} (per_id={r['per_id']:>6}) "
            f"training_id={r['training_id']} status={r['status']:12s} tarih={r['created_at']}"
        )

    if not to_insert:
        print("\nEklenecek kayit yok, cikiliyor.")
        return

    onay = input(
        f"\n{len(to_insert)} kayit INKATEST.TRAININGHISTORY tablosuna INSERT edilecek. "
        f"Devam edilsin mi? (evet/hayir): "
    )
    if onay.strip().lower() != "evet":
        print("Iptal edildi, hicbir sey yazilmadi.")
        return

    icur = inka.cursor()
    icur.execute("SELECT NVL(MAX(ID), 0) FROM TRAININGHISTORY")
    (next_id,) = icur.fetchone()
    next_id += 1

    inserted = 0
    already_exists = 0
    for r in to_insert:
        icur.execute(
            "SELECT COUNT(*) FROM TRAININGHISTORY "
            "WHERE USER_ID = :p_uid AND TRAINING_ID = :p_tid AND CREATED_AT = :p_cat",
            {"p_uid": r["user_id"], "p_tid": r["training_id"], "p_cat": r["created_at"]},
        )
        (exists_count,) = icur.fetchone()
        if exists_count > 0:
            already_exists += 1
            continue

        exam_note = 100 if r["status"] == "passed" else 0
        icur.execute(
            """
            INSERT INTO TRAININGHISTORY
                (ID, USER_ID, TRAINING_ID, STATUS, EXAM_NOTE, ATTEMPT, CREATED_AT, UPDATED_AT)
            VALUES
                (:p_id, :p_uid, :p_tid, :p_status, :p_note, 1, :p_cat, :p_cat)
            """,
            {
                "p_id": next_id,
                "p_uid": r["user_id"],
                "p_tid": r["training_id"],
                "p_status": r["status"],
                "p_note": exam_note,
                "p_cat": r["created_at"],
            },
        )
        next_id += 1
        inserted += 1

    inka.commit()
    print(f"\nTamamlandi. {inserted} yeni kayit eklendi, {already_exists} kayit zaten mevcut oldugu icin atlandi.")

    apx.close()
    inka.close()


if __name__ == "__main__":
    main()