/**
 * ============================================================
 *  Karel IPC Eğitim Portalı — Ana Uygulama Bileşeni
 *
 *  Uygulamanın giriş noktası.
 *  createBrowserRouter ile oluşturulan router'ı
 *  RouterProvider aracılığıyla uygulamaya bağlar.
 *
 *  Global provider'lar (Redux, vb.) main.tsx'te sarmalanmıştır.
 * ============================================================
 */

import { RouterProvider } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import router from '@/router/AppRouter';
import TitleTrainingRequirements from '@/pages/TitleTrainingRequirements'; 


export default function App() {
  return (
    <>
      <RouterProvider router={router} />
      {/* Toast bildirimleri — tüm rotalar için global, sağ üst köşe */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          success: {
            style: {
              background: '#f0fdf4',
              color:      '#166534',
              border:     '1px solid #bbf7d0',
              fontWeight: 500,
              fontSize:   '0.875rem',
            },
            iconTheme: { primary: '#16a34a', secondary: '#f0fdf4' },
          },
          error: {
            style: {
              background: '#fef2f2',
              color:      '#991b1b',
              border:     '1px solid #fecaca',
              fontWeight: 500,
              fontSize:   '0.875rem',
            },
            iconTheme: { primary: '#dc2626', secondary: '#fef2f2' },
          },
        }}
      />
    </>
  );
}
