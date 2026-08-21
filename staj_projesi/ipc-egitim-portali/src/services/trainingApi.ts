import axios, { type AxiosError } from 'axios';
import { baseApi, TOKEN_KEY } from './baseApi';
import type { ApiError } from '@/types';

// ─────────────────────────────────────────────
//  Raw Backend Response (snake_case, bilingual)
// ─────────────────────────────────────────────

export interface RawTrainingResponse {
  // Identity — English (new) / Turkish (legacy)
  id?: string | number;
  personnel_id?: string | number;
  sicil_no?: string | number;
  personel_id?: string | number;

  // Name
  full_name?: string;
  ad_soyad?: string;
  personel?: string;
  ad?: string;
  soyad?: string;

  // Title
  title?: string;
  unvan?: string;

  // Department
  department_id?: string | number;
  bolum_id?: string | number;
  bolumId?: string | number;
  department_name?: string;
  bolum?: string;
  bolum_adi?: string;

  // Team
  team_name?: string;
  takim?: string;

  // Training
  training_name?: string;
  egitim_adi?: string;
  egitimAd?: string;

  // Status
  status?: string | null;
  durum?: string | null;

  // Score
  score?: number | null;
  not?: number | null;
  puan?: number | null;

  // Dates
  last_attempt_date?: string;
  son_tarih?: string;
  sonTarih?: string;
  validity_end_date?: string;
  gecerlilik_tarihi?: string;
  gecerlilikBitis?: string;

  // Active flag
  is_active?: boolean;
  aktif_mi?: boolean;
  aktifMi?: boolean;

  [key: string]: unknown;
}

// ─────────────────────────────────────────────
//  Frontend Domain Types
// ─────────────────────────────────────────────

export interface TrainingApiRecord {
  historyId: string;
  personnelId: string;
  inka_per_id?: string;
  personnelName: string;
  title: string;
  departmentId: string;
  departmentName: string;
  teamName: string;
  trainings: string;
  status: string;
  statusCategory: string;
  score: number | null;
  lastAttemptDate: string;
  validityEndDate: string;
  isActive: boolean;
}

export interface CreateTrainingPayload {
  egitim_adi: string;
  hedef_bolumler: string[];
  hedef_takimlar: string[];
  hedef_personeller: string[];
  eposta_gonderilsin_mi: boolean;
  erisim_linki: string;
}

export interface CreateTrainingResponse {
  message?: string;
  success?: boolean;
}

// ─────────────────────────────────────────────
//  Status Helpers
// ─────────────────────────────────────────────

export const STATUS_TR_MAP: Record<string, string> = {
  'passed': 'Geçti',
  'failed': 'Kaldı',
  'failed:first': 'Kaldı',
  'failed:retry': 'Kaldı',
  'expired': 'Yenileme Gerekli',
  'not_taken': 'Almadı',
};

function determineStatusCategory(status: string): string {
  const s = status.toLowerCase();

  if (s === 'failed' || s.includes('kaldı') || s === 'kaldı') return 'Kaldı';

  if (
    s === 'expired' ||
    s.includes('yenile') ||
    s === 'yenilemedi' ||
    s === 'yenileme gerekli'
  ) return 'Yenilemedi';

  if (s === 'not_taken' || s === 'almadı' || s === 'almadi') return 'Almadı';

  return 'Geçti';
}

// ─────────────────────────────────────────────
//  Transform
// ─────────────────────────────────────────────

function transformTrainingList(response: unknown): TrainingApiRecord[] {
  const list = Array.isArray(response)
    ? response
    : ((response as { data?: RawTrainingResponse[] })?.data ?? []);

  return list.map((item: RawTrainingResponse) => {
    // status: önce camelCase, yoksa legacy alanlara bak
    const rawStatus = String(
      (item as any).status ?? item['Durum'] ?? item.status ?? item.durum ?? 'Almadı'
    );
    const statusVal = STATUS_TR_MAP[rawStatus] ?? rawStatus;

    // statusCategory: backend zaten hesaplayıp gönderiyorsa onu kullan, yoksa hesapla
    const statusCategory = (item as any).statusCategory
      ? String((item as any).statusCategory)
      : determineStatusCategory(String(statusVal));

    const rawScore = (item as any).score ?? item.score ?? item.not ?? item.puan ?? null;
    const score = typeof rawScore === 'number' ? rawScore : null;

    // isActive: backend camelCase gönderiyor, önce onu kontrol et
    const isActive =
      typeof (item as any).isActive === 'boolean' ? (item as any).isActive :
      typeof item.is_active === 'boolean' ? item.is_active :
      typeof item.aktif_mi  === 'boolean' ? item.aktif_mi  :
      typeof item.aktifMi   === 'boolean' ? item.aktifMi   :
      true;

    return {
      historyId: String((item as any).historyId ?? item['id'] ?? ''),
      inka_per_id: String(item['inka_per_id'] ?? ''),
      personnelId: String(
        (item as any).personnelId ?? item.personnel_id ?? item.sicil_no ?? item.personel_id ?? item.id ?? ''
      ),
      personnelName: String(
        (item as any).personnelName ?? item['Personel'] ?? item.full_name ?? item.ad_soyad ?? item.personel ?? ''),
      title: String((item as any).title ?? item['Ünvan'] ?? item.title ?? item.unvan ?? ''),
      departmentId:   String((item as any).departmentId ?? item.department_id  ?? item.bolum_id ?? item.bolumId ?? ''),
      departmentName: String((item as any).departmentName ?? item['Bölüm'] ?? item.department_name ?? item.bolum ?? ''),
      teamName: String((item as any).teamName ?? item['Takım'] ?? item.team_name ?? item.takim ?? ''),
      trainings: String((item as any).trainings ?? item['Eğitim'] ?? item.training_name ?? item.egitim_adi ?? ''),
      status:         String(statusVal),
      statusCategory,
      score,
      lastAttemptDate: (() => {
        const d = (item as any).lastAttemptDate ?? item['Son Tarih'] ?? item.last_attempt_date ?? item.son_tarih ?? '';
        return d ? String(d).split('T')[0] : '—';
      })() ?? '—',
      validityEndDate: (() => {
        const d = (item as any).validityEndDate ?? item['Geçerlilik Bitiş Tarihi'] ?? item.validity_end_date ?? item.gecerlilik_tarihi ?? '';
        return d ? String(d).split('T')[0] : '—';
      })() ?? '—',
      isActive,
    };
  });
}

// ─────────────────────────────────────────────
//  API Endpoints
// ─────────────────────────────────────────────

export const trainingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
      getGeneralTrainings: builder.query<TrainingApiRecord[], boolean>({
      query: (includeInactive = false) => ({ url: `/reports/general-trainings?include_inactive=${includeInactive}`, method: 'GET' }),
      transformResponse: transformTrainingList,
      providesTags: ['Egitim'],
    }),
    getRequiredTrainings: builder.query<TrainingApiRecord[], boolean>({
      query: (includeInactive = false) => ({ url: `/training-histories/report?include_inactive=${includeInactive}`, method: 'GET' }),
      transformResponse: transformTrainingList,
      providesTags: ['Egitim'],
    }),
    exportGeneralTrainings: builder.mutation<Blob, void>({
  queryFn: async (_, _api, _extraOptions) => {
    const token = localStorage.getItem(TOKEN_KEY);
    try {
      const response = await axios.get<Blob>(
        `${import.meta.env.VITE_API_URL}/api/v1/reports/general-trainings/export`,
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
          data: axiosErr.message ?? 'Export failed',
        },
      };
    }
  },
}),
    createTrainingAnnouncement: builder.mutation<CreateTrainingResponse, CreateTrainingPayload>({
      query: (body) => ({ url: '/trainings', method: 'POST', body }),
      invalidatesTags: ['Egitim', 'Dashboard'],
    }),
    createTrainingHistory: builder.mutation<any, { user_id: number; training_id: number; exam_note: number; status: string; attempt: number; inka_bolum_id?: number; inka_ekip_id?: number }>({
      query: (body) => ({ url: '/training-histories', method: 'POST', body }),
      invalidatesTags: ['Egitim', 'Dashboard'],
    }),
    getAnnouncementLog: builder.query<Array<{ id: number; training_title: string; recipient_count: number; email_sent: boolean; access_link: string | null; created_at: string; created_by: string | null }>, void>({
      query: () => ({ url: '/trainings/announcement-log?limit=10', method: 'GET' }),
      providesTags: ['Egitim'],
    }),
    updateTrainingHistory: builder.mutation<any, { id: string; status?: string; exam_note?: number }>({
      query: ({ id, ...body }) => ({ url: `/training-histories/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Egitim', 'Dashboard'],
    }),
    getTrainingHistoryAuditLog: builder.query<any[], string>({
      query: (historyId) => ({ url: `/training-histories/${historyId}/audit-log`, method: 'GET' }),
      providesTags: ['Egitim'],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetGeneralTrainingsQuery,
  useGetRequiredTrainingsQuery,
  useExportGeneralTrainingsMutation,
  useCreateTrainingAnnouncementMutation,
  useGetAnnouncementLogQuery,
  useUpdateTrainingHistoryMutation,
  useGetTrainingHistoryAuditLogQuery,
  useCreateTrainingHistoryMutation,
} = trainingApi;


