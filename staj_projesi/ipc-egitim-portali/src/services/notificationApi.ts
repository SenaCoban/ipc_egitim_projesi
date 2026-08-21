import { baseApi } from './baseApi';

// ─────────────────────────────────────────────
//  Backend Yanıt Şeması  (snake_case, iki dilli)
// ─────────────────────────────────────────────

export interface NotificationResponse {
  id?: string | number;
  title?: string;
  baslik?: string;
  message?: string;
  body?: string;
  mesaj?: string;
  is_read?: boolean;
  read?: boolean;
  okundu?: boolean;
  created_at?: string;
  olusturma_tarihi?: string;
  /** "info" | "success" | "warning" | "error" */
  type?: string;
  tur?: string;
  [key: string]: unknown;
}

// ─────────────────────────────────────────────
//  Frontend Domain Tipi  (camelCase)
// ─────────────────────────────────────────────

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  type: string;
}

// ─────────────────────────────────────────────
//  Transform  (backend → frontend)
// ─────────────────────────────────────────────

function transformNotifications(response: unknown): AppNotification[] {
  const list: NotificationResponse[] = Array.isArray(response)
    ? response
    : ((response as { data?: NotificationResponse[] })?.data ?? []);

  return list.map((item) => ({
    id:        String(item.id ?? ''),
    title:     String(item.title   ?? item.baslik ?? ''),
    message:   String(item.message ?? item.body   ?? item.mesaj ?? ''),
    isRead:    Boolean(item.is_read ?? item.read  ?? item.okundu ?? false),
    createdAt: String(item.created_at ?? item.olusturma_tarihi ?? ''),
    type:      String(item.type ?? item.tur ?? 'info'),
  }));
}

// ─────────────────────────────────────────────
//  API Endpoint
// ─────────────────────────────────────────────

export const notificationApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getNotifications: builder.query<AppNotification[], void>({
      query: () => ({ url: '/notifications', method: 'GET' }),
      transformResponse: transformNotifications,
      providesTags: ['Notification'],
    }),
  }),
  overrideExisting: false,
});

export const { useGetNotificationsQuery } = notificationApi;
