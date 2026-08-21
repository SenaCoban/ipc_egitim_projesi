/**
 * ============================================================
 *  Karel IPC Eğitim Portalı — Uygulama Giriş Noktası
 *
 *  Global provider'lar burada sarmalanır:
 *  - StrictMode: React geliştirme uyarıları
 *  - Redux Provider: Global state yönetimi
 *
 *  NOT: BrowserRouter burada değil, createBrowserRouter
 *  ile AppRouter.tsx'te tanımlanmıştır.
 * ============================================================
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from '@/store';
import App from './App';
import './index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error(
    'Root element bulunamadı. index.html dosyasında id="root" olan bir element olduğundan emin olun.'
  );
}

createRoot(rootElement).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>
);
