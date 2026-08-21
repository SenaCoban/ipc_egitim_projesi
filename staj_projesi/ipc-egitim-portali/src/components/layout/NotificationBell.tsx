import { useState, useRef, useEffect } from 'react';
import {
  Bell,
  BellOff,
  CheckCheck,
  Info,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useGetNotificationsQuery, type AppNotification } from '@/services/notificationApi';

// ─────────────────────────────────────────────
//  Yardımcı Fonksiyonlar
// ─────────────────────────────────────────────

function formatRelativeTime(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  const diffMs    = Date.now() - date.getTime();
  const diffMins  = Math.floor(diffMs / 60_000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays  = Math.floor(diffHours / 24);
  if (diffMins  < 1)  return 'Az önce';
  if (diffMins  < 60) return `${diffMins} dk önce`;
  if (diffHours < 24) return `${diffHours} sa önce`;
  if (diffDays  < 7)  return `${diffDays} gün önce`;
  return date.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });
}

function NotificationTypeIcon({ type }: { type: string }) {
  switch (type) {
    case 'success': return <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />;
    case 'warning': return <AlertCircle className="h-3.5 w-3.5 text-amber-500"   />;
    case 'error':   return <AlertCircle className="h-3.5 w-3.5 text-destructive"  />;
    default:        return <Info        className="h-3.5 w-3.5 text-indigo-500"   />;
  }
}

// ─────────────────────────────────────────────
//  NotificationBell Bileşeni
// ─────────────────────────────────────────────

export default function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: notifications = [], isLoading } = useGetNotificationsQuery(undefined, {
    pollingInterval: 60_000,
  });

  const unreadCount = notifications.filter((n: AppNotification) => !n.isRead).length;
  const badgeText   = unreadCount > 99 ? '99+' : unreadCount > 0 ? String(unreadCount) : null;

  // Dışarı tıklandığında kapat
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">

      {/* ── Zil Butonu ── */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative rounded-full p-2 hover:bg-accent transition-colors"
        aria-label="Bildirimler"
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <Bell
          className={cn(
            'h-5 w-5 transition-colors',
            isOpen ? 'text-foreground' : 'text-muted-foreground'
          )}
        />

        {/* Okunmamış sayaç badge'i */}
        {badgeText && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-[3px] text-[10px] font-bold leading-none text-white">
            {badgeText}
          </span>
        )}
      </button>

      {/* ── Bildirim Paneli ── */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 rounded-xl border border-border bg-popover shadow-xl z-50">

          {/* Panel Başlığı */}
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="text-sm font-semibold text-popover-foreground">Bildirimler</span>
            {unreadCount > 0 && (
              <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-bold text-destructive">
                {unreadCount} okunmamış
              </span>
            )}
          </div>

          {/* İçerik Alanı */}
          <div className="max-h-[340px] overflow-y-auto">
            {isLoading ? (
              // Skeleton
              <div className="space-y-3 p-4">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex gap-3 animate-pulse">
                    <div className="h-7 w-7 rounded-full bg-muted shrink-0" />
                    <div className="flex-1 space-y-2 pt-1">
                      <div className="h-3 w-2/3 rounded bg-muted" />
                      <div className="h-2 w-full rounded bg-muted" />
                      <div className="h-2 w-1/3 rounded bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            ) : notifications.length === 0 ? (
              // Boş durum
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center px-6">
                <BellOff className="h-9 w-9 text-muted-foreground/25" />
                <p className="text-sm font-medium text-muted-foreground">
                  Yeni bildiriminiz yok
                </p>
                <p className="text-xs text-muted-foreground/60">
                  Yeni bildirimler burada görünecektir.
                </p>
              </div>
            ) : (
              // Bildirim listesi
              <ul className="divide-y divide-border">
                {notifications.map((notif: AppNotification) => (
                  <li
                    key={notif.id}
                    className={cn(
                      'flex gap-3 px-4 py-3 transition-colors',
                      !notif.isRead
                        ? 'bg-accent/20 hover:bg-accent/30'
                        : 'hover:bg-accent/50'
                    )}
                  >
                    {/* Tip İkonu */}
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-background">
                      <NotificationTypeIcon type={notif.type} />
                    </div>

                    {/* İçerik */}
                    <div className="flex-1 min-w-0">
                      {notif.title && (
                        <p className="text-xs font-semibold text-popover-foreground truncate">
                          {notif.title}
                        </p>
                      )}
                      {notif.message && (
                        <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                          {notif.message}
                        </p>
                      )}
                      {notif.createdAt && (
                        <p className="mt-1 text-[10px] text-muted-foreground/50">
                          {formatRelativeTime(notif.createdAt)}
                        </p>
                      )}
                    </div>

                    {/* Okunmamış göstergesi */}
                    {!notif.isRead && (
                      <div className="mt-2 h-2 w-2 shrink-0 rounded-full bg-destructive" />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Panel Alt Kısmı */}
          {notifications.length > 0 && (
            <div className="border-t border-border px-4 py-2.5">
              <button className="flex w-full items-center justify-center gap-1.5 rounded-md py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground hover:bg-accent">
                <CheckCheck className="h-3.5 w-3.5" />
                Tümünü okundu olarak işaretle
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
