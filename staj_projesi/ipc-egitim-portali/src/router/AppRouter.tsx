import ReportsPage from '@/pages/Reports';
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';
import GeneralTrainings from '@/pages/GeneralTrainings';
import CreateTraining from '@/pages/CreateTraining';
import Dashboard from '@/pages/Dashboard';
import Archive from '@/pages/Archive';
import Login from '@/pages/Login';
import { TOKEN_KEY } from '@/services/baseApi';
import TitleTrainingRequirements from '@/pages/TitleTrainingRequirements';
import LegacyIpcReport from '@/components/layout/LegacyIpcReport';
import DepartmentsManagement from '@/pages/DepartmentsManagement'; // <-- Eklendi


// ─────────────────────────────────────────────
//  Protected Route Guard
// ─────────────────────────────────────────────

function ProtectedRoute() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

// ─────────────────────────────────────────────
//  Router Tanımı
// ─────────────────────────────────────────────

const router = createBrowserRouter([
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/',
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            index: true,
            element: <Dashboard />,
          },
          {
            path: 'genel-egitimler',
            element: <GeneralTrainings />,
          },
          {
            path: 'egitim-olustur',
            element: <CreateTraining />,
          },
          {
            path: 'arsiv',
            element: <Archive />,
          },
          {
            path: 'unvan-egitim-tanimlari',
            element: <TitleTrainingRequirements />,
          },
          {
            path: 'bolum-yonetimi', // <-- Rota eklendi
            element: <DepartmentsManagement />,
          },
          {
            path: 'legacy-ipc-rapor',
            element: <LegacyIpcReport />,
          },
          {
            path: 'reports',
            element: <ReportsPage />,
          },
        ],
      },
    ],
  },
]);

export default router;