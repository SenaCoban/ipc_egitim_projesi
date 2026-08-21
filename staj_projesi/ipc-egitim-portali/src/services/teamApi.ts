import { baseApi } from './baseApi';export interface RawTeam {
  id?: number | string;
  name?: string;
  adi?: string;
  ad?: string;
  takim_adi?: string;
  [key: string]: unknown;
}
export interface Team {
  id: string;
  name: string;
}
function transformTeams(response: unknown): Team[] {
  const list = Array.isArray(response)
    ? response
    : ((response as { data?: RawTeam[] })?.data ?? []);

  return list.map((item: RawTeam) => ({
    id: String(item.id ?? ''),
    name: String(item.name ?? item.adi ?? item.ad ?? item.takim_adi ?? ''),
  }));
}
export const teamApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getTeams: builder.query<Team[], { departmentId?: string } | void>({
      query: (params) => ({
        url: '/teams',
        method: 'GET',
        params: params?.departmentId ? { department_id: params.departmentId } : undefined,
      }),
      transformResponse: transformTeams,
      providesTags: ['Egitim'],
    }),
  }),
  overrideExisting: false,
});

export const { useGetTeamsQuery } = teamApi;