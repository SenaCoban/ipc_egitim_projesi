import { baseApi } from './baseApi';

// ─────────────────────────────────────────────
//  Tipler
// ─────────────────────────────────────────────

export interface RawUser {
  id?: number | string;
  username?: string;
  full_name?: string;
  ad_soyad?: string;
  name?: string;
  role?: string;
  rol?: string;
  title?: string;
  unvan?: string;
  is_active?: boolean;
  aktif_mi?: boolean;
  [key: string]: unknown;
}

export interface UserProfile {
  id: string;
  username: string;
  fullName: string;
  role: string;
  title: string;
  initials: string;
  isActive: boolean;
}

// ─────────────────────────────────────────────
//  Transform
// ─────────────────────────────────────────────

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function transformUsers(response: unknown): UserProfile[] {
  const list = Array.isArray(response)
    ? response
    : ((response as { data?: RawUser[] })?.data ?? []);

  return list.map((item: RawUser) => {
    const fullName = String(
      item.full_name ?? item.ad_soyad ?? item.name ?? item.username ?? ''
    );
    return {
      id:       String(item.id ?? ''),
      username: String(item.username ?? ''),
      fullName,
      role:     String(item.role ?? item.rol ?? ''),
      title:    String(item.title ?? item.unvan ?? ''),
      initials: getInitials(fullName),
      isActive: Boolean(item.is_active ?? item.aktif_mi ?? true),
    };
  });
}

// ─────────────────────────────────────────────
//  API Endpoints
// ─────────────────────────────────────────────

export const usersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getUsers: builder.query<UserProfile[], { departmentId?: string; teamId?: string } | void>({
      query: (params) => ({
        url: '/users',
        method: 'GET',
        params: {
          ...(params?.departmentId ? { department_id: params.departmentId } : {}),
          ...(params?.teamId ? { team_id: params.teamId } : {}),
        },
      }),
      transformResponse: transformUsers,
      providesTags: ['Egitim'],
    }),
  }),
  overrideExisting: false,
});

export const { useGetUsersQuery } = usersApi;
