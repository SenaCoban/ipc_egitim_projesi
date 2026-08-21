import { baseApi } from './baseApi';

export const reportsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getLegacyReports: builder.query<any[], void>({
      query: () => ({ url: '/reports/legacy', method: 'GET' }),
    }),
    getLegacyFullReport: builder.query<any[], void>({
      query: () => ({ url: '/reports/legacy-full', method: 'GET' }),
    }),
    getGuncelReport: builder.query<any[], void>({
      query: () => ({ url: '/reports/guncel', method: 'GET' }),
    }),
  }),
  overrideExisting: false,
});

export const { useGetLegacyReportsQuery, useGetLegacyFullReportQuery, useGetGuncelReportQuery } = reportsApi;