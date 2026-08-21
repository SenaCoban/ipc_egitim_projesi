/**
 * ============================================================
 *  Karel IPC Eğitim Portalı — Dashboard API
 *
 *  Endpoint'ler:
 *    GET /api/v1/dashboard/training-kpis
 *    GET /api/v1/dashboard/department-breakdown
 * ============================================================
 */

import { baseApi } from './baseApi';

// ═══════════════════════════════════════════════════════════
//  Backend Yanıt Şemaları (snake_case, iki dilli)
// ═══════════════════════════════════════════════════════════

/**
 * GET /dashboard/training-kpis endpoint'inden gelen ham kayıt.
 * Backend alan adları hem İngilizce hem Türkçe varyantlarını kapsar.
 */
export interface DashboardKpiResponse {
  training_name?: string;
  egitim_adi?: string;
  training?: string;
  passed?: number;
  passed_count?: number;
  gecti?: number;
  failed?: number;
  failed_count?: number;
  kaldi?: number;
  expired?: number;
  expired_count?: number;
  yenilemedi?: number;
  not_taken?: number;
  not_taken_count?: number;
  almadi?: number;
  completion_rate?: number;
  tamamlanma_orani?: number;
  [key: string]: unknown;
}

/**
 * GET /dashboard/department-breakdown endpoint'inden gelen ham kayıt.
 */
export interface DepartmentBreakdownResponse {
  department_name?: string;
  bolum_adi?: string;
  department?: string;
  bolum?: string;
  passed?: number;
  passed_count?: number;
  failed?: number;
  expired?: number;
  not_taken?: number;
  total_users?: number;
  total?: number;
  total_count?: number;
  completion_rate?: number;
  tamamlanma_orani?: number;
  [key: string]: unknown;
}

// ═══════════════════════════════════════════════════════════
//  Frontend Domain Tipleri (camelCase)
// ═══════════════════════════════════════════════════════════

/** Frontend için normalize edilmiş eğitim KPI verisi */
export interface TrainingKpi {
  training: string;
  passed: number;
  failed: number;
  expired: number;
  notTaken: number;
  completionRate: number;
}

/** Frontend için normalize edilmiş bölüm sertifikasyon dağılımı */
export interface DepartmentBreakdown {
  /** Grafik ekseni için kısaltılmış bölüm adı */
  name: string;
  /** Tooltip için tam bölüm adı */
  fullName: string;
  /** Sertifikasyon tamamlanma oranı (0–100) */
  rate: number;
  totalUsers: number;
  passed: number;
  failed: number;
  expired: number;
  notTaken: number;
}

/**
 * Tüm eğitimlerin birleşik toplamı.
 * Dashboard bileşeninde useMemo ile hesaplanarak Pie chart'a beslenir.
 */
export interface DashboardSummary {
  totalPassed: number;
  totalFailed: number;
  totalExpired: number;
  totalNotTaken: number;
  /** Geçen personel / toplam katılan oranı (%) */
  overallRate: number;
}

// ═══════════════════════════════════════════════════════════
//  Transform Fonksiyonları  (backend → frontend)
// ═══════════════════════════════════════════════════════════

function transformKpis(response: unknown): TrainingKpi[] {
  const list: DashboardKpiResponse[] = Array.isArray(response)
    ? response
    : ((response as { data?: DashboardKpiResponse[] })?.data ?? []);

  return list.map((item) => {
    const passed   = Number(item.passed    ?? item.passed_count   ?? item.gecti      ?? 0);
    const failed   = Number(item.failed    ?? item.failed_count   ?? item.kaldi      ?? 0);
    const expired  = Number(item.expired   ?? item.expired_count  ?? item.yenilemedi ?? 0);
    const notTaken = Number(item.not_taken ?? item.not_taken_count ?? item.almadi    ?? 0);
    const total    = passed + failed + expired + notTaken;

    const completionRate =
      typeof item.completion_rate   === 'number' ? item.completion_rate :
      typeof item.tamamlanma_orani  === 'number' ? item.tamamlanma_orani :
      total > 0 ? Math.round((passed / total) * 100) : 0;

    return {
      training: String(item.training_name ?? item.egitim_adi ?? item.training ?? ''),
      passed,
      failed,
      expired,
      notTaken,
      completionRate,
    };
  });
}

function transformDepartmentBreakdown(response: unknown): DepartmentBreakdown[] {
  const list: DepartmentBreakdownResponse[] = Array.isArray(response)
    ? response
    : ((response as { data?: DepartmentBreakdownResponse[] })?.data ?? []);

  return list.map((item) => {
    const fullName = String(
      item.department_name ?? item.bolum_adi ?? item.department ?? item.bolum ?? ''
    );
    const passed = Number(item.passed ?? item.passed_count ?? 0);
    const total  = Number(item.passed ?? 0) + Number(item.failed ?? 0) + Number(item.expired ?? 0) + Number(item.not_taken ?? 0);
    const rate   =
      typeof item.completion_rate  === 'number' ? item.completion_rate :
      typeof item.tamamlanma_orani === 'number' ? item.tamamlanma_orani :
      total > 0 ? Math.round((passed / total) * 100) : 0;

    return {
      name: fullName.split(' ').slice(0, 4).join(' '),
      fullName,
      rate,
      totalUsers: Number(item.total_users ?? 0),
      passed: Number(item.passed ?? 0),
      failed: Number(item.failed ?? 0),
      expired: Number(item.expired ?? 0),
      notTaken: Number(item.not_taken ?? 0),
    };
  });
}

// ═══════════════════════════════════════════════════════════
//  Active Training  (yeni — GET /dashboard/active-trainings)
// ═══════════════════════════════════════════════════════════

/** Backend ham yanıtı — snake_case, iki dilli */
export interface ActiveTrainingResponse {
  id?: string | number;
  title?: string;
  egitim_adi?: string;
  training_name?: string;
  validity_months?: number;
  gecerlilik_ay?: number;
  target_departments?: string[];
  hedef_bolumler?: string[];
  target_teams?: string[];
  hedef_takimlar?: string[];
  target_personnel?: string[];
  hedef_personeller?: string[];
  email_sent?: boolean;
  eposta_gonderildi?: boolean;
  access_link?: string;
  erisim_linki?: string;
  created_at?: string;
  olusturma_tarihi?: string;
  [key: string]: unknown;
}

/** Frontend normalize tipi */
export interface ActiveTraining {
  id: string;
  title: string;
  validityMonths: number;
  targetDepartmentCount: number;
  targetTeamCount: number;
  targetPersonnelCount: number;
  emailSent: boolean;
  accessLink: string;
  createdAt: string;
}

function transformActiveTrainings(response: unknown): ActiveTraining[] {
  const list: ActiveTrainingResponse[] = Array.isArray(response)
    ? response
    : ((response as { data?: ActiveTrainingResponse[] })?.data ?? []);

  return list.map((item) => {
    const depts  = item.target_departments ?? item.hedef_bolumler    ?? [];
    const teams  = item.target_teams       ?? item.hedef_takimlar    ?? [];
    const people = item.target_personnel   ?? item.hedef_personeller ?? [];
    return {
      id:                    String(item.id ?? ''),
      title:                 String(item.title ?? item.egitim_adi ?? item.training_name ?? ''),
      validityMonths:        Number(item.validity_months ?? item.gecerlilik_ay ?? 0),
      targetDepartmentCount: Array.isArray(depts)  ? depts.length  : 0,
      targetTeamCount:       Array.isArray(teams)  ? teams.length  : 0,
      targetPersonnelCount:  Array.isArray(people) ? people.length : 0,
      emailSent:             Boolean(item.email_sent ?? item.eposta_gonderildi ?? false),
      accessLink:            String(item.access_link ?? item.erisim_linki ?? ''),
      createdAt:             String(item.created_at ?? item.olusturma_tarihi ?? ''),
    };
  });
}

// ═══════════════════════════════════════════════════════════
//  API Endpoints
// ═══════════════════════════════════════════════════════════

interface DashboardQueryArgs {
  includeInactive?: boolean;
}

export const dashboardApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getTrainingKpis: builder.query<TrainingKpi[], DashboardQueryArgs>({
      query: ({ includeInactive = false } = {}) => ({
        url: '/dashboard/training-kpis',
        method: 'GET',
        params: includeInactive ? { include_inactive: true } : undefined,
      }),
      transformResponse: transformKpis,
      providesTags: ['Egitim'],
    }),

    getDepartmentBreakdown: builder.query<DepartmentBreakdown[], DashboardQueryArgs>({
      query: ({ includeInactive = false } = {}) => ({
        url: '/dashboard/department-breakdown',
        method: 'GET',
        params: includeInactive ? { include_inactive: true } : undefined,
      }),
      transformResponse: transformDepartmentBreakdown,
      providesTags: ['Egitim'],
    }),

    getActiveTrainings: builder.query<ActiveTraining[], void>({
      query: () => ({ url: '/dashboard/active-trainings', method: 'GET' }),
      transformResponse: transformActiveTrainings,
      providesTags: ['Dashboard'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetTrainingKpisQuery,
  useGetDepartmentBreakdownQuery,
  useGetActiveTrainingsQuery,
} = dashboardApi;
