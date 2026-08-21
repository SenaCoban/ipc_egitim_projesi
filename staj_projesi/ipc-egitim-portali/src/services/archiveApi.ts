import axios, { type AxiosError } from 'axios';
import { baseApi, TOKEN_KEY } from './baseApi';
import type { ApiError } from '@/types';

// ─────────────────────────────────────────────
//  Raw Backend Response (snake_case, bilingual)
// ─────────────────────────────────────────────

export interface RawTrainingHistory {
  id?: string | number;
  // Personnel
  personnel_id?: string | number;
  sicil_no?: string | number;
  full_name?: string;
  ad_soyad?: string;
  title?: string;
  unvan?: string;
  department_name?: string;
  bolum?: string;
  bolum_adi?: string;
  team_name?: string;
  takim?: string;
  // Training
  training_name?: string;
  egitim_adi?: string;
  egitim?: string;
  // Status
  status?: string;
  durum?: string;
  // Score
  score?: number | null;
  puan?: number | null;
  not?: number | null;
  // Dates
  attempt_date?: string;
  training_date?: string;
  tarih?: string;
  created_at?: string;
  attempt?: number;
  validity_end_date?: string;
  gecerlilik_tarihi?: string;
  gecerlilikBitis?: string;
  [key: string]: unknown;
}

// ─────────────────────────────────────────────
//  Frontend Domain Type  (one record = one attempt)
// ─────────────────────────────────────────────

/** Tek bir eğitim denemesine karşılık gelen normalize kayıt.
 *  `historyId`, sertifika indirmede kullanılan birincil anahtardır:
 *  GET /api/v1/reports/certificates/{historyId}/download
 */
export interface TrainingHistoryRecord {
  historyId: string;
  personnelId: string;
  personnelName: string;
  title: string;
  department: string;
  team: string;
  trainingName: string;
  result: 'Geçti' | 'Kaldı' | 'Yenileme Gerekli';
  score: number | null;
  attemptDate: string;
  validityEndDate: string | null;
  attemptNumber: number;
}

// ─────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────

function normalizeResult(status: string): 'Geçti' | 'Kaldı' | 'Yenileme Gerekli' {
  const s = status.toLowerCase().trim();
  if (
    s === 'passed' || s === 'geçti' || s === 'gecti' ||
    s === 'başarılı' || s === 'basarili' || s === 'success' ||
    s === 'completed'
  ) return 'Geçti';
  if (s === 'expired' || s === 'yenileme gerekli' || s === 'yenilemedi') return 'Yenileme Gerekli';
  return 'Kaldı';
}

// ─────────────────────────────────────────────
//  Transform  (snake_case → camelCase)
// ─────────────────────────────────────────────

function transformHistories(response: unknown): TrainingHistoryRecord[] {
  const list: RawTrainingHistory[] = Array.isArray(response)
    ? response
    : ((response as { data?: RawTrainingHistory[] })?.data ?? []);

  return list.map((item) => {

    return {
      historyId:     String(item.id ?? item['id'] ?? ''),
      personnelId:   String(item.user_id ?? item['Personel'] ?? ''),
      personnelName: String(item['Personel'] ?? item.full_name ?? item.ad_soyad ?? ''),
      title:         String(item['Ünvan'] ?? item.title ?? item.unvan ?? ''),
      department:    String(item['Bölüm'] ?? item.department_name ?? item.bolum ?? ''),
      team:          String(item['Takım'] ?? item.team_name ?? item.takim ?? ''),
      trainingName:  String(item['Eğitim'] ?? item.training_name ?? item.egitim_adi ?? ''),
      result:        normalizeResult(String(item['Durum'] ?? item.status ?? item.durum ?? 'Kaldı')),
      score:         typeof (item.exam_note ?? item.score) === 'number' ? (item.exam_note ?? item.score) as number : null,
      attemptDate: String(item['Son Tarih'] ?? item.created_at ?? '').split('T')[0] || '',
      validityEndDate: (item['Geçerlilik Bitiş Tarihi'] ? String(item['Geçerlilik Bitiş Tarihi']).split('T')[0] : null) ?? null,
      attemptNumber: Number(item.attempt ?? 1),
    };
  });
}

// ─────────────────────────────────────────────
//  API Endpoints
// ─────────────────────────────────────────────

export const archiveApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /** GET /api/v1/training-histories — tüm eğitim deneme kayıtları */
    getTrainingHistories: builder.query<TrainingHistoryRecord[], void>({
      query: () => ({ url: '/training-histories?skip=0&limit=100&include_inactive=false', method: 'GET' }),
      transformResponse: transformHistories,
      providesTags: ['Egitim'],
    }),

    /** GET /api/v1/reports/certificates/{historyId}/download — sertifika blob */
    downloadCertificate: builder.mutation<Blob, { historyId: string }>({
      queryFn: async ({ historyId }) => {
        const token = localStorage.getItem(TOKEN_KEY);
        try {
          const response = await axios.get<Blob>(
            `${import.meta.env.VITE_API_URL}/api/v1/reports/certificates/${historyId}/download`,
            {
              responseType: 'blob',
              headers: token ? { Authorization: `Bearer ${token}` } : {},
            }
          );
          return { data: response.data };
        } catch (err) {
          const axiosErr = err as AxiosError<ApiError>;
          return {
            error: {
              status: axiosErr.response?.status ?? 500,
              data: axiosErr.message ?? 'Sertifika indirilemedi',
            },
          };
        }
      },
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetTrainingHistoriesQuery,
  useDownloadCertificateMutation,
} = archiveApi;
