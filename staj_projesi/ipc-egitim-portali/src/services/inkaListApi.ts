import { baseApi } from './baseApi';

export const inkaListApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getInkaPersonnel: builder.query<any[], void>({
      query: () => ({ url: '/users/inka-list', method: 'GET' }),
    }),
    getInkaTeams: builder.query<any[], void>({
      query: () => ({ url: '/teams/inka-list', method: 'GET' }),
    }),
    getInkaDepartments: builder.query<any[], void>({
      query: () => ({ url: '/departments/inka-list', method: 'GET' }),
    }),
    // Yeni eklenen Kaydetme / Atama Mutation endpoint'i
    assignDepartmentTrainer: builder.mutation<any, { bolum_id: string; per_id: string }>({
      query: (body) => ({
        url: '/departments/assign-trainer',
        method: 'POST',
        body,
      }),
    }),
  }),
  overrideExisting: false,
});

export const { 
  useGetInkaPersonnelQuery, 
  useGetInkaTeamsQuery, 
  useGetInkaDepartmentsQuery,
  useAssignDepartmentTrainerMutation 
} = inkaListApi;