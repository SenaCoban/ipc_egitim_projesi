/**
 * ============================================================
 *  Karel IPC Eğitim Portalı — Veri Tipleri
 *  Tüm domain modelleri ve yardımcı tipler bu dosyada tanımlanır.
 *  'any' kullanımı kesinlikle yasaktır.
 * ============================================================
 */

// ─────────────────────────────────────────────
//  Eğitim Durum ve Tür Tanımları
// ─────────────────────────────────────────────

/**
 * Bir personelin belirli bir IPC eğitimi için durumunu belirtir.
 * - Geçti: Eğitimi başarıyla tamamlamış
 * - Kaldı: Eğitime girip başarısız olmuş
 * - Yenilemedi: Süresi dolmuş eğitimi yenilememiş
 * - Almadı: Eğitime hiç katılmamış
 */
export type EgitimDurumu = 'Geçti' | 'Kaldı' | 'Yenilemedi' | 'Almadı';

/**
 * IPC (Interconnecting and Packaging for Electronic Circuits)
 * eğitim türlerini tanımlayan union type.
 * Her bir tür, IPC standartlarına karşılık gelir.
 */
export type IpcEgitimTuru =
  | 'IPC-A-610'   
  | 'IPC-A-610 & J-STD-001'   
  | 'IPC-7711/7721'        
  | 'IPC/WHMA-A-620'   

/**
 * Bir personelin tek bir eğitim kaydını temsil eder.
 */
export interface EgitimKaydi {
  /** Eğitim kaydının benzersiz tanımlayıcısı */
  readonly id: string;
  /** Eğitimin IPC türü */
  egitimTuru: IpcEgitimTuru;
  /** Eğitimin mevcut durumu */
  durum: EgitimDurumu;
  /** Eğitimin alındığı tarih (ISO 8601 formatında) */
  egitimTarihi: string | null;
  /** Eğitimin geçerlilik bitiş tarihi (ISO 8601 formatında) */
  gecerlilikBitisTarihi: string | null;
  /** Eğitimi veren sertifikalı eğitmenin adı */
  egitmenAdi: string | null;
  /** Eğitimde alınan puan (0-100 arası) */
  puan: number | null;
  /** Sertifika numarası (eğer verilmişse) */
  sertifikaNo: string | null;
}

// ─────────────────────────────────────────────
//  Personel Tanımları
// ─────────────────────────────────────────────

/**
 * Karel bünyesinde çalışan bir personelin tam bilgilerini temsil eder.
 */
export interface Personel {
  /** Personelin benzersiz tanımlayıcısı */
  readonly id: string;
  /** Personel sicil numarası */
  sicilNo: string;
  /** Personelin adı */
  ad: string;
  /** Personelin soyadı */
  soyad: string;
  /** Çalıştığı departman */
  departman: string;
  /** Unvanı (örn: "Üretim Teknisyeni", "Kalite Mühendisi") */
  unvan: string;
  /** Personelin e-posta adresi */
  email: string;
  /** Personele ait tüm eğitim kayıtları */
  egitimler: EgitimKaydi[];
  /** Personelin aktif çalışan olup olmadığı */
  aktifMi: boolean;
  /** Kayıt oluşturulma tarihi (ISO 8601) */
  olusturmaTarihi: string;
  /** Son güncelleme tarihi (ISO 8601) */
  guncellemeTarihi: string;
}

// ─────────────────────────────────────────────
//  API Yardımcı Tipleri
// ─────────────────────────────────────────────

/**
 * API'den dönen tek bir kaynağı saran genel yanıt tipi.
 * Backend ile kontrat sağlamak için kullanılır.
 */
export interface ApiResponse<T> {
  /** İşlem başarılı mı? */
  success: boolean;
  /** Dönen veri */
  data: T;
  /** Varsa hata veya bilgi mesajı */
  message: string | null;
}

/**
 * API'den dönen sayfalanmış (paginated) yanıt tipi.
 * Tablo ve liste görünümlerinde kullanılır.
 */
export interface PaginatedResponse<T> {
  /** İşlem başarılı mı? */
  success: boolean;
  /** Dönen veri listesi */
  data: T[];
  /** Toplam kayıt sayısı */
  totalCount: number;
  /** Mevcut sayfa numarası (1 tabanlı) */
  page: number;
  /** Sayfa başına kayıt sayısı */
  pageSize: number;
  /** Toplam sayfa sayısı */
  totalPages: number;
}

/**
 * API hata yanıtının yapısı.
 * RTK Query'nin error handling mekanizmasında kullanılır.
 */
export interface ApiError {
  /** HTTP durum kodu */
  status: number;
  /** Hata mesajı */
  message: string;
  /** Varsa detaylı hata bilgileri (validasyon hataları vb.) */
  errors: Record<string, string[]> | null;
}
