/**
 * ============================================================
 *  Karel IPC Eğitim Portalı — Login Sayfası
 *
 *  İş Kuralları (backend tarafından zorunlu):
 *  - Kullanıcı aktif (is_active = true) olmalıdır.
 *  - Dashboard erişimi için unvanda Yönetici / Müdür /
 *    Direktör / Baş Teknisyen / Vardiya Amiri / Takım Lideri
 *    gibi bir ibare geçmelidir; aksi hâlde 403 döner.
 *
 *  HTTP Hata Eşlemeleri:
 *  - 401 → Kullanıcı adı/şifre hatalı veya hesap pasif
 *  - 403 → Yetersiz yetki (yönetici unvanı gerekli)
 * ============================================================
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LogIn, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLoginMutation } from '@/services/authApi';
import { setToken, setUser } from '@/store/authSlice';
import { useAppDispatch } from '@/store/hooks';
import { TOKEN_KEY } from '@/services/baseApi';

// ─────────────────────────────────────────────
//  Form Şeması
// ─────────────────────────────────────────────

const loginSchema = z.object({
  /** Kullanıcı adı veya e-posta girebilir */
  username: z.string().min(1, 'Kullanıcı adı / e-posta boş bırakılamaz'),
  password: z.string().min(1, 'Şifre boş bırakılamaz'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

// ─────────────────────────────────────────────
//  Backend Hata Tipi (fetchBaseQuery HTTP hataları)
// ─────────────────────────────────────────────

interface BackendError {
  /** HTTP durum kodu (401, 403, 422 vb.) */
  status?: number;
  /** Backend yanıt gövdesi */
  data?: {
    detail?: string;
    message?: string;
  };
}

// ─────────────────────────────────────────────
//  Login Sayfası
// ─────────────────────────────────────────────

export default function Login() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [login, { isLoading }] = useLoginMutation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError]   = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  // ─────────────────────────────────────────────
  //  Form Gönderim Fonksiyonu
  // ─────────────────────────────────────────────

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);

    try {
      const result = await login({
        email: values.username,
        password: values.password,
      }).unwrap();

      /**
       * Token'ı localStorage'a kaydet — baseApi.ts prepareHeaders bu key'i okur.
       * Redux state'ini de güncelle — AppLayout gibi bileşenler buradan okur.
       */
      localStorage.setItem(TOKEN_KEY, result.access_token);
      dispatch(setToken(result.access_token));
      dispatch(setUser({
        id: result.user.id,
        username: result.user.username,
        email: result.user.email,
        ad_soyad: result.user.ad_soyad,
        unvan: result.user.unvan,
        role: result.role,
        role_label: result.role_label,
        screens: result.screens,
      }));

      navigate('/');
    } catch (err) {
      const httpErr = err as BackendError;

      if (httpErr.status === 403) {
        setServerError(
          'Bu panele erişim yetkiniz bulunmamaktadır. Yönetici, Müdür veya Takım Lideri unvanı gereklidir.'
        );
      } else if (httpErr.status === 401) {
        setServerError(
          'Kullanıcı adı / şifre hatalı veya hesabınız pasif durumdadır.'
        );
      } else {
        /** Beklenmedik hatalarda backend mesajını göster, yoksa genel mesaj */
        setServerError(
          httpErr.data?.detail ??
          httpErr.data?.message ??
          'Giriş sırasında beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.'
        );
      }
    }
  };

  // ─────────────────────────────────────────────
  //  Render
  // ─────────────────────────────────────────────

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">

        {/* Logo / Başlık */}
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground text-xl">
            K
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">IPC Eğitim Portalı</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">Karel Elektronik</p>
          </div>
        </div>

        {/* Form Kartı */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <h2 className="mb-5 text-base font-semibold text-card-foreground">Oturum Aç</h2>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>

            {/* Sunucu Hata Mesajı */}
            {serverError && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            {/* Kullanıcı Adı / E-posta */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-card-foreground">
                Kullanıcı Adı veya E-posta
              </label>
              <input
                {...register('username')}
                type="text"
                autoComplete="username"
                placeholder="kullanici.adi veya ad@karel.com.tr"
                className={cn(
                  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm',
                  'placeholder:text-muted-foreground text-foreground',
                  'focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent',
                  'transition-colors',
                  errors.username && 'border-destructive focus:ring-destructive'
                )}
              />
              {errors.username && (
                <p className="flex items-center gap-1 text-xs font-medium text-destructive">
                  <AlertCircle className="h-3 w-3" />
                  {errors.username.message}
                </p>
              )}
            </div>

            {/* Şifre */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-card-foreground">
                Şifre
              </label>
              <div className="relative">
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className={cn(
                    'w-full rounded-md border border-input bg-background py-2 pl-3 pr-10 text-sm',
                    'placeholder:text-muted-foreground text-foreground',
                    'focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent',
                    'transition-colors',
                    errors.password && 'border-destructive focus:ring-destructive'
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                >
                  {showPassword
                    ? <EyeOff className="h-4 w-4" />
                    : <Eye className="h-4 w-4" />
                  }
                </button>
              </div>
              {errors.password && (
                <p className="flex items-center gap-1 text-xs font-medium text-destructive">
                  <AlertCircle className="h-3 w-3" />
                  {errors.password.message}
                </p>
              )}
            </div>

            {/* Giriş Butonu */}
            <button
              type="submit"
              disabled={isLoading}
              className={cn(
                'w-full inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 mt-2',
                'bg-primary text-primary-foreground text-sm font-semibold',
                'hover:bg-primary/90 active:bg-primary/80',
                'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
                'disabled:opacity-60 disabled:cursor-not-allowed',
                'transition-all duration-150'
              )}
            >
              <LogIn className={cn('h-4 w-4', isLoading && 'animate-pulse')} />
              {isLoading ? 'Giriş yapılıyor...' : 'Giriş Yap'}
            </button>

          </form>
        </div>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          Karel Elektronik — IPC Eğitim Yönetim Sistemi
        </p>

      </div>
    </div>
  );
}
