import { baseApi } from './baseApi';

// ─────────────────────────────────────────────
//  Tipler
// ─────────────────────────────────────────────

export interface RawDepartment {
  id?: number | string;
  name?: string;
  adi?: string;
  ad?: string;
  bolum_adi?: string;
  [key: string]: unknown;
}

export interface Department {
  id: string;
  name: string;
}

// ─────────────────────────────────────────────
//  Transform
// ─────────────────────────────────────────────

function transformDepartments(response: unknown): Department[] {
  const list = Array.isArray(response)
    ? response
    : ((response as { data?: RawDepartment[] })?.data ?? []);

  return list.map((item: RawDepartment) => ({
    id: String(item.id ?? ''),
    name: String(item.name ?? item.adi ?? item.ad ?? item.bolum_adi ?? ''),
  }));
}

// ─────────────────────────────────────────────
//  API Endpoints
// ─────────────────────────────────────────────

export const departmentApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDepartments: builder.query<Department[], void>({
      query: () => ({ url: '/departments', method: 'GET' }),
      transformResponse: transformDepartments,
      providesTags: ['Egitim'],
    }),
  }),
  overrideExisting: false,
});

export const { useGetDepartmentsQuery } = departmentApi;
