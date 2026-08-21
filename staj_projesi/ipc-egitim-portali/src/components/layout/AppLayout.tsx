/**
 * ============================================================
 *  Karel IPC Eğitim Portalı — Ana Layout Bileşeni
 *
 *  Yapı:
 *  ┌──────────┬────────────────────────────────┐
 *  │          │          Header Bar            │
 *  │          ├────────────────────────────────┤
 *  │ Sidebar  │                                │
 *  │ (Sabit)  │          <Outlet />            │
 *  │          │        (Sayfa İçeriği)         │
 *  │          │                                │
 *  └──────────┴────────────────────────────────┘
 *
 *  - Sidebar: Sabit, sol tarafta, navigasyon linkleri
 *  - Header: Sticky, üst kısımda, bildirim + kullanıcı bilgisi
 *  - İçerik: <Outlet /> ile alt route'ları render eder
 *  - Tamamen Tailwind CSS semantic token'lar ile stillendirilmiş
 *  - Mobil responsive: slide-in sidebar + overlay
 * ============================================================
 */

import { useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  UserCheck,
  BookOpen,
  FilePlus,
  Archive,
  Menu,
  X,
  ChevronDown,
  LogOut,
  Building2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearToken, selectCurrentUser } from '@/store/authSlice';
import NotificationBell from './NotificationBell';
import { BarChart3 } from 'lucide-react';

// ─────────────────────────────────────────────
//  Navigasyon Yapılandırması
// ─────────────────────────────────────────────

interface NavItem {
  /** Menüde gösterilecek etiket */
  label: string;
  /** React Router yolu */
  to: string;
  /** Lucide ikon bileşeni */
  icon: React.ComponentType<{ className?: string }>;
  /** Bu ekranı görebilmek için gereken screen anahtarları */
  screens: string[];
}

/**
 * Sidebar navigasyon öğeleri.
 * Yeni sayfalar eklemek için buraya yeni bir obje eklemek yeterlidir.
 */
const NAV_ITEMS: readonly NavItem[] = [
  {
    label: 'Dashboard',
    to: '/',
    icon: LayoutDashboard,
    screens: ['dashboard'],
  },
  {
    label: 'Genel Eğitimler',
    to: '/genel-egitimler',
    icon: BookOpen,
    screens: ['general_trainings'],
  },
  {
    label: 'Eğitim Oluştur',
    to: '/egitim-olustur',
    icon: FilePlus,
    screens: ['training_create'],
  },
  {
    label: 'Bölüm Yönetimi',
    to: '/bolum-yonetimi',
    icon: Building2,
    screens: ['general_trainings'],
  },
  {
    label: 'Arşiv',
    to: '/arsiv',
    icon: Archive,
    screens: ['archive', 'personal_archive'],
  },
  {
    label: 'Raporlar',
    to: '/reports',
    icon: BarChart3,
    screens: ['general_trainings'],
  },
  {
    label: 'Unvan Eğitim Tanımları',
    to: '/unvan-egitim-tanimlari',
    icon: UserCheck, 
    screens: ['title_requirements'],
  },
] as const;

// ─────────────────────────────────────────────
//  Sidebar Bileşeni
// ─────────────────────────────────────────────

interface SidebarProps {
  /** Mobilde sidebar'ın açık/kapalı durumu */
  isOpen: boolean;
  /** Mobilde sidebar'ı kapatma fonksiyonu */
  onClose: () => void;
}

function Sidebar({ isOpen, onClose }: SidebarProps) {
  const currentUser = useAppSelector(selectCurrentUser);
  const allowedScreens = currentUser?.screens ?? [];
  const visibleNavItems = NAV_ITEMS.filter((item) =>
    item.screens.some((s) => allowedScreens.includes(s))
  );
  return (
    <>
      {/* Mobil overlay — sidebar açıkken arka planı karartır */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar paneli */}
      <aside
        className={cn(
          // Temel stiller
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-sidebar text-sidebar-foreground',
          'border-r border-sidebar-border',
          // Geçiş animasyonu
          'transition-transform duration-300 ease-in-out',
          // Mobilde gizle/göster
          isOpen ? 'translate-x-0' : '-translate-x-full',
          // Desktop'ta her zaman göster
          'lg:translate-x-0'
        )}
      >
        {/* ── Logo / Başlık Alanı ── */}
        <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-6">
          {/* Karel logosu — görsel */}
          <img 
            src="/karel2.png" 
            alt="Karel Logo" 
            className="h-9 w-9 rounded-lg object-contain" 
          />
          <div className="flex flex-col">
            <span className="text-sm font-bold tracking-wide">
              IPC Eğitim Portalı
            </span>
            <span className="text-xs text-sidebar-foreground/60">
              Karel Elektronik
            </span>
          </div>

          {/* Mobilde kapatma butonu */}
          <button
            onClick={onClose}
            className="ml-auto rounded-md p-1 hover:bg-sidebar-accent lg:hidden"
            aria-label="Menüyü kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ── Navigasyon Linkleri ── */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/40">
            Ana Menü
          </p>
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  // Temel link stili
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium',
                  'transition-colors duration-150',
                  // Aktif ve hover durumları
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-sm'
                    : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )
              }
            >
              <item.icon className="h-5 w-5 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* ── Alt Alan — Versiyon Bilgisi ── */}
        <div className="border-t border-sidebar-border px-6 py-4">
          <p className="text-xs text-sidebar-foreground/40">
            v1.0.0 — Karel Elektronik
          </p>
        </div>
      </aside>
    </>
  );
}

// ─────────────────────────────────────────────
//  Header Bileşeni
// ─────────────────────────────────────────────

interface HeaderProps {
  /** Mobilde sidebar'ı açma fonksiyonu */
  onMenuToggle: () => void;
}

function Header({ onMenuToggle }: HeaderProps) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const currentUser = useAppSelector(selectCurrentUser);
  const dispatch  = useAppDispatch();
  const navigate  = useNavigate();

  function handleLogout() {
    dispatch(clearToken());   // Redux state + localStorage temizlenir
    navigate('/login', { replace: true });
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-border bg-background/95 px-6 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      {/* Mobil hamburger menü butonu */}
      <button
        onClick={onMenuToggle}
        className="rounded-md p-2 hover:bg-accent lg:hidden"
        aria-label="Menüyü aç"
      >
        <Menu className="h-5 w-5 text-foreground" />
      </button>

      {/* Sol taraf — sayfa başlığı */}
      <div className="flex-1">
        <h1 className="text-lg font-semibold text-foreground">
          IPC Eğitim Yönetim Sistemi
        </h1>
      </div>

      {/* Sağ taraf — Bildirim & Kullanıcı Bilgisi */}
      <div className="flex items-center gap-3">
        {/* Bildirim çanı — NotificationBell ile yönetilir */}
        <NotificationBell />

        {/* Kullanıcı profil alanı */}
        <div className="relative">
          <button
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-accent transition-colors"
            aria-label="Profil menüsü"
            aria-expanded={isProfileOpen}
          >
            {/* Kullanıcı avatarı */}
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              {currentUser?.ad_soyad ? currentUser.ad_soyad.split(' ').map((w) => w[0] ?? '').slice(0, 2).join('') : '—'}
            </div>
            {/* Kullanıcı adı ve rolü */}
            <div className="hidden text-left sm:block">
              <p className="text-sm font-medium text-foreground">
                {currentUser?.ad_soyad ?? '—'}
              </p>
              <p className="text-xs text-muted-foreground">
                {currentUser?.role_label ?? '—'}
              </p>
            </div>
            <ChevronDown
              className={cn(
                'hidden h-4 w-4 text-muted-foreground transition-transform sm:block',
                isProfileOpen && 'rotate-180'
              )}
            />
          </button>

            {/* Dropdown menü */}
                      {isProfileOpen && (
                        <div className="absolute right-0 mt-2 w-48 rounded-lg border border-border bg-popover p-1 shadow-lg">
                          <button
                            onClick={handleLogout}
                            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                          >
                            <LogOut className="h-4 w-4" />
                            Çıkış Yap
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </header>
              );
            }

// ─────────────────────────────────────────────
//  Ana Layout Bileşeni (Export)
// ─────────────────────────────────────────────

/**
 * Uygulamanın ana iskelet bileşeni.
 * createBrowserRouter içinde kök route'un element'i olarak kullanılır.
 * Alt route'lar <Outlet /> ile render edilir.
 */
export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 15 dakika hareketsizlik süresi (15 * 60 * 1000 milisaniye)
  const TIMEOUT_DURATION = 15 * 60 * 1000;

  const handleTimeoutLogout = () => {
    dispatch(clearToken());
    navigate('/login', { replace: true });
  };

  const resetTimer = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    // Sayaç başlatılır; 15 dk boyunca işlem yapılmazsa oturum kapatılır
    timeoutRef.current = setTimeout(handleTimeoutLogout, TIMEOUT_DURATION);
  };

  useEffect(() => {
    // Kullanıcının etkileşimde bulunabileceği olaylar
    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart'];

    events.forEach((event) => {
      window.addEventListener(event, resetTimer);
    });

    // Sayfa ilk yüklendiğinde zamanlayıcıyı başlat
    resetTimer();

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      events.forEach((event) => {
        window.removeEventListener(event, resetTimer);
      });
    };
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Ana içerik alanı — sidebar genişliği kadar sola boşluk bırakır */}
      <div className="lg:pl-64">
        {/* Header */}
        <Header onMenuToggle={() => setSidebarOpen(true)} />

        {/* Sayfa içeriği — alt route'lar burada render edilir */}
        <main className="p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}