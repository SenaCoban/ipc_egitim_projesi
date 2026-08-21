/**
 * ============================================================
 *  Karel IPC Eğitim Portalı — Redux Store Yapılandırması
 *  configureStore ile merkezi store oluşturulur.
 *  baseApi reducer ve middleware'i otomatik olarak bağlanır.
 * ============================================================
 */

import { configureStore } from '@reduxjs/toolkit';
import { baseApi } from '@/services/baseApi';
import authReducer from '@/store/authSlice';

/**
 * Uygulamanın merkezi Redux store'u.
 *
 * Reducer yapısı:
 * - [baseApi.reducerPath]: RTK Query cache ve istek durumları
 * - (Gelecekte eklenecek slice'lar buraya eklenir)
 *
 * Middleware:
 * - baseApi.middleware: RTK Query'nin polling, cache invalidation
 *   ve otomatik refetch mekanizmalarını çalıştırır.
 */
export const store = configureStore({
  reducer: {
    /**
     * RTK Query reducer'ı.
     * API cache'i, yükleme durumları ve hata bilgilerini tutar.
     * Dinamik bir anahtar (baseApi.reducerPath = 'api') kullanılır
     * böylece baseApi'deki reducerPath ile her zaman senkron kalır.
     */
    [baseApi.reducerPath]: baseApi.reducer,
    auth: authReducer,
  },

  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(baseApi.middleware),
});

// ─────────────────────────────────────────────
//  Store Tip Tanımları
// ─────────────────────────────────────────────

/**
 * Store'un tamamının state ağacı tipi.
 * useAppSelector hook'unda kullanılır.
 *
 * @example
 *   const apiState = useAppSelector((state: RootState) => state.api);
 */
export type RootState = ReturnType<typeof store.getState>;

/**
 * Store'un dispatch fonksiyonunun tipi.
 * Thunk'lar ve async action'lar dahil tüm dispatch türlerini kapsar.
 *
 * @example
 *   const dispatch: AppDispatch = useAppDispatch();
 *   dispatch(someThunkAction());
 */
export type AppDispatch = typeof store.dispatch;
