import { baseApi } from './baseApi';
import type { FetchArgs } from '@reduxjs/toolkit/query/react';

export interface User {
  id: number;
  username: string;
  email: string;
  ad_soyad: string;
  unvan: string;
  permissions?: string[];
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: 'bearer';
  role: string;
  role_label: string;
  screens: string[];
  user: User;
}

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<LoginResponse, LoginRequest>({
      query: (credentials) => ({
        url: '/auth/login', // Bu, /api/v1/auth/login adresine gider
        method: 'POST',
        body: new URLSearchParams({
          username: credentials.email,
          password: credentials.password,
        }).toString(),
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }),
    }),
    
    getMe: builder.query<User, void>({
      query: (): FetchArgs => ({
        url: '/auth/me',
        method: 'GET',
      }),
    }),
  }),

  overrideExisting: true,
});

export const { useLoginMutation, useGetMeQuery } = authApi;