"""
APEX_KAREL (legacy) tablosunda olup INKATEST.user tablosunda karşılığı olmayan 
PER_ID'leri tespit ederek user tablosuna toplu ekler ve ardından 
geçmiş eğitim verilerini TRAININGHISTORY tablosuna aktarır.
"""
import oracledb
import sys
import io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

APX = dict(user="APEX_KAREL", password="Ora!123", dsn="192.168.200.91:1521/apxtest")
INKA = dict(user="IK", password="121212", dsn="192.168.250.37:1521/INKATEST")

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

    apx_cur = apx.cursor()
    inka_cur = inka.cursor()

    print("1. Adım: Legacy tablodan sistemde olmayan PER_ID'ler tespit ediliyor...")
    
    # 1. Mevcut user tablosundaki INKA_PER_ID'leri al
    inka_cur.execute('SELECT INKA_PER_ID FROM "user" WHERE INKA_PER_ID IS NOT NULL')
    mevcut_per_idler = {row[0] for row in ink_cur_fetchall_saf(inka_cur)} # veya doğrudan set comprehension
    
    # Güvenli set oluşturma
    inka_cur.execute('SELECT INKA_PER_ID FROM "user" WHERE INKA_PER_ID IS NOT NULL')
    mevcut_per_idler = {row[0] for row in inka_cur.fetchall()}

    # 2. Legacy'deki benzersiz PER_ID'leri al
    apx_cur.execute("SELECT DISTINCT PER_ID FROM XXIPC_EGITIM_KATILIMCI WHERE PER_ID IS NOT NULL")
    legacy_per_idler = [row[0] for row in apx_cur.fetchall()]

    eksik_per_idler = [pid for pid in legacy_per_idler if pid not in mevcut_per_idler]
    print(f"-> Sistemde kaydı olmayan toplam {len(eksik_per_idler)} personel bulundu.")

    if eksik_per_idler:
        onay_user = input(f"\n{len(eksik_per_idler)} adet eksik personel 'user' tablosuna eklensin mi? (evet/hayir): ")
        if onay_user.strip().lower() == "evet":
            inka_cur.execute("SELECT NVL(MAX(ID), 0) FROM \"user\"")
            (next_user_id,) = inka_cur.fetchone()
            next_user_id += 1

            eklenen_kul = 0
            for per_id in eksik_per_idler:
                username = f"Personel_{per_id}"
                try:
                    inka_cur.execute(
                        """
                        INSERT INTO "user" (ID, INKA_PER_ID, USERNAME, ROLE, IS_ACTIVE)
                        VALUES (:p_id, :p_per_id, :p_uname, 'employee', 1)
                        """,
                        {"p_id": next_user_id, "p_per_id": per_id, "p_uname": username}
                    )
                    next_user_id += 1
                    eklenen_kul += 1
                except Exception as e:
                    print(f"Hata (PER_ID: {per_id}): {e}")
            
            inka.commit()
            print(f"-> Başarıyla {eklenen_kul} yeni kullanıcı 'user' tablosuna eklendi.\n")
        else:
            print("Kullanıcı ekleme adımı atlandı. Bazı geçmiş veriler user eşleşmesi olmadığı için atlanabilir.")

    print("2. Adım: Eğitim geçmişi verileri aktarılıyor...")
    
    # Güncel user haritasını tekrar çek
    inka_cur.execute('SELECT ID, INKA_PER_ID FROM "user" WHERE INKA_PER_ID IS NOT NULL')
    per_id_to_user_id = {per_id: uid for uid, per_id in inka_cur.fetchall()}

    apx_cur.execute(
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
    rows = apx_cur.fetchall()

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

    print(f"Toplam legacy satır: {len(rows)}")
    print(f"  - Bizim 4 IPC eğitimine ait olmayan (atlandı): {skipped_no_training}")
    print(f"  - user tablosunda karşılığı olmayan PER_ID (atlandı): {skipped_no_user}")
    print(f"  - Bilinmeyen sonuç değeri (atlandı): {skipped_bad_status}")
    print(f"  -> Eklenebilecek eğitim kaydı: {len(to_insert)}\n")

    if not to_insert:
        print("Eklenecek eğitim kaydı yok, çıkılıyor.")
        apx.close()
        inka.close()
        return

    onay_egitim = input(f"\n{len(to_insert)} eğitim kaydı INKATEST.TRAININGHISTORY tablosuna INSERT edilecek. Devam edilsin mi? (evet/hayir): ")
    if onay_egitim.strip().lower() != "evet":
        print("İptal edildi, eğitimler yazılmadı.")
        apx.close()
        inka.close()
        return

    inka_cur.execute("SELECT NVL(MAX(ID), 0) FROM TRAININGHISTORY")
    (next_id,) = inka_cur.fetchone()
    next_id += 1

    inserted = 0
    already_exists = 0
    for r in to_insert:
        inka_cur.execute(
            "SELECT COUNT(*) FROM TRAININGHISTORY "
            "WHERE USER_ID = :p_uid AND TRAINING_ID = :p_tid AND CREATED_AT = :p_cat",
            {"p_uid": r["user_id"], "p_tid": r["training_id"], "p_cat": r["created_at"]},
        )
        (exists_count,) = inka_cur.fetchone()
        if exists_count > 0:
            already_exists += 1
            continue

        exam_note = 100 if r["status"] == "passed" else 0
        inka_cur.execute(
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
    print(f"\nTamamlandı. {inserted} yeni eğitim kaydı eklendi, {already_exists} kayıt zaten mevcut olduğu için atlandı.")

    apx.close()
    inka.close()

if __name__ == "__main__":
    main()

# Yardımcı fonksiyon
def ink_cur_fetchall_saf(cursor):
    return cursor.fetchall()