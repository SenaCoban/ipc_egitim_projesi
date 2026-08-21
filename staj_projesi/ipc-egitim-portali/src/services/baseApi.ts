import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

export const TOKEN_KEY = 'ipc_auth_token';

export const baseApi = createApi({
  /** Redux store'daki reducer anahtarı — state.api */
  reducerPath: 'api',

  baseQuery: fetchBaseQuery({
    baseUrl: `${import.meta.env.VITE_API_URL}/api/v1`,

    /**
     * Her HTTP isteğinden önce çalışır.
     * localStorage'da token bulunursa tüm isteklere
     * "Authorization: Bearer <token>" başlığı eklenir.
     */
    prepareHeaders: (headers) => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      return headers;
    },
  }),

  /** Cache invalidation etiketleri */
  tagTypes: ['Personel', 'Egitim', 'Dashboard', 'Notification'] as const,

  /** Endpoint'ler feature servislerinde injectEndpoints ile tanımlanır */
  endpoints: () => ({}),
});
