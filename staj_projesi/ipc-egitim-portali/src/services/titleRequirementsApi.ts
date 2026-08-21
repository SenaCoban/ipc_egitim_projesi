import { baseApi } from './baseApi';

export const titleRequirementsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getTitleRequirements: builder.query<any, void>({
      query: () => '/title-training-requirements',
      providesTags: ['Egitim'], // Eğitim kategorisinde olduğu için bu tag'i kullandık
    }),
    createTitleRequirement: builder.mutation<any, { unvan: string; training_id: number }>({
      query: (body) => ({ url: '/title-training-requirements', method: 'POST', body }),
      invalidatesTags: ['Egitim'],
    }),
    deleteTitleRequirement: builder.mutation<void, number>({
      query: (id) => ({ url: `/title-training-requirements/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Egitim'],
    }),
  }),
  overrideExisting: false,
});

export const { useGetTitleRequirementsQuery, useCreateTitleRequirementMutation, useDeleteTitleRequirementMutation } = titleRequirementsApi;