// ─────────────────────────────────────────────
//  Karel IPC Eğitim Portalı — Eğitim Oluştur Sayfası
// ─────────────────────────────────────────────

import { useMemo, useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { useForm, useWatch, Controller, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  BookOpen,
  Mail,
  Link as LinkIcon,
  QrCode,
  Send,
  Building2,
  User,
  AlertCircle,
  Eye,
  Users,
  Calendar,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { QRCodeSVG } from 'qrcode.react';
import { useCreateTrainingAnnouncementMutation } from '@/services/trainingApi';
import { useGetInkaPersonnelQuery } from '@/services/inkaListApi';
import { useGetInkaTeamsQuery, useGetInkaDepartmentsQuery } from '@/services/inkaListApi';

// ─────────────────────────────────────────────
//  Sabit Eğitim Seçenekleri
// ─────────────────────────────────────────────

const TRAINING_OPTIONS = [
  { label: 'IPC-A-610',              value: 'IPC-A-610'          },
  { label: 'IPC-A-610 & J-STD-001', value: 'IPC-A-610 & J-STD-001' },
  { label: 'IPC-7711/7721',       value: 'IPC-7711/7721'      },
  { label: 'IPC/WHMA-A-620',      value: 'IPC/WHMA-A-620'     },
  { label: 'Birim ihtiyaçları ve süreç gereksinimlerine özel eğitim çözümleri', value: 'Birim ihtiyaçları ve süreç gereksinimlerine özel eğitim çözümleri'},
] as const;

// ─────────────────────────────────────────────
//  Tarih Görüntüleme Formatı (GG/AA/YYYY)
// ─────────────────────────────────────────────

function formatDateTR(isoDate: string): string {
  if (!isoDate) return '';
  const [year, month, day] = isoDate.split('-');
  if (!year || !month || !day) return isoDate;
  return `${day}.${month}.${year}`;
}

// ─────────────────────────────────────────────
//  Zod Doğrulama Şeması
// ─────────────────────────────────────────────

const trainingFormSchema = z
  .object({
    trainingName: z.string().min(1, 'Lütfen bir eğitim adı seçin'),
    customTrainingName: z.string().optional(),
    departments: z.array(z.union([z.string(), z.number()])),
    teams: z.array(z.union([z.string(), z.number()])),
    personnelList: z.array(z.union([z.string(), z.number()])),
    notifyByEmail: z.boolean(),
    accessLink: z
      .string()
      .min(1, 'Erişim linki boş bırakılamaz')
      .url('Lütfen geçerli bir URL girin (örn: https://karel.com.tr)'),
    startDate: z.string().min(1, 'Lütfen bir başlangıç tarihi seçin'),
    trainingCategory: z.enum(['ilk_kez', 'yenileme']),
  })
  .refine(
    (data) => {
      if (data.trainingName === 'Birim ihtiyaçları ve süreç gereksinimlerine özel eğitim çözümleri' && (!data.customTrainingName || !data.customTrainingName.trim())) {
        return false;
      }
      return true;
    },
    {
      message: 'Konu giriniz: ',
      path: ['customTrainingName'],
    }
  )
  .refine(
    (data) =>
      data.departments.length > 0 ||
      data.teams.length > 0 ||
      data.personnelList.length > 0,
    {
      message: 'Lütfen en az bir hedef kitle (Bölüm, Takım veya Personel) seçin',
      path: ['departments'],
    }
  );

type TrainingFormValues = z.infer<typeof trainingFormSchema>;

// ─────────────────────────────────────────────
//  Yardımcı Arama Yapılabilir Sorumlu Seçim Bileşeni
// ─────────────────────────────────────────────

function SearchableTrainerSelect({
  personnelList,
  selectedPerId,
  selectedPerName,
  onChange,
}: {
  personnelList: any[];
  selectedPerId: string;
  selectedPerName?: string;
  onChange: (perId: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    if (!query.trim()) return personnelList;
    const q = query.toLocaleLowerCase('tr');
    return personnelList.filter((p) => (p.adsoyad || '').toLocaleLowerCase('tr').includes(q));
  }, [personnelList, query]);

  return (
    <div className="relative text-xs w-48 shrink-0" ref={containerRef}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between rounded-md border border-input bg-background px-2.5 py-1.5 cursor-pointer hover:bg-muted/50 transition-colors"
      >
        <span className={cn('truncate', !selectedPerId && 'text-muted-foreground')}>
          {selectedPerId ? selectedPerName || 'Seçilen Sorumlu' : '-- Sorumlu Yok --'}
        </span>
        <span className="text-[10px] text-muted-foreground ml-1">▼</span>
      </div>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1 z-50 w-56 rounded-md border border-border bg-popover text-popover-foreground shadow-md p-1 space-y-1">
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="İsim ile ara..."
            className="w-full rounded border border-input bg-background px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <div className="max-h-40 overflow-y-auto space-y-0.5">
            <div
              onClick={() => {
                onChange('');
                setIsOpen(false);
                setQuery('');
              }}
              className="px-2 py-1.5 rounded cursor-pointer hover:bg-muted text-muted-foreground italic"
            >
              -- Sorumlu Yok --
            </div>
            {filtered.map((per) => (
              <div
                key={per.per_id}
                onClick={() => {
                  onChange(per.per_id);
                  setIsOpen(false);
                  setQuery('');
                }}
                className={cn(
                  'px-2 py-1.5 rounded cursor-pointer hover:bg-indigo-50 hover:text-indigo-900 dark:hover:bg-indigo-950 dark:hover:text-indigo-200 truncate',
                  String(selectedPerId) === String(per.per_id) && 'bg-indigo-100 dark:bg-indigo-900 font-semibold'
                )}
              >
                {per.adsoyad}
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="px-2 py-2 text-center text-muted-foreground">Personel bulunamadı</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
//  İzole Erişim Linki Alt Bileşenleri
// ─────────────────────────────────────────────

function AccessLinkQrCode({ control }: { control: Control<TrainingFormValues> }) {
  const enteredAccessLink = useWatch({ control, name: 'accessLink' });
  return (
    <div
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-white p-1"
      title="Erişim linki QR kodu"
    >
      {enteredAccessLink ? (
        <QRCodeSVG value={enteredAccessLink} size={28} />
      ) : (
        <QrCode className="h-5 w-5 text-muted-foreground" />
      )}
    </div>
  );
}

function AccessLinkPreviewButton({ control }: { control: Control<TrainingFormValues> }) {
  const enteredAccessLink = useWatch({ control, name: 'accessLink' });
  return enteredAccessLink ? (
    <a
      href={enteredAccessLink}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center justify-center gap-2 w-full rounded-md bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
    >
      Eğitime Git / Sınavı Başlat
    </a>
  ) : (
    <div className="rounded-md border border-dashed border-border p-3 text-center text-xs text-muted-foreground italic">
      Erişim linki girildiğinde burada aktif buton belirecektir.
    </div>
  );
}

// ─────────────────────────────────────────────
//  Canlı E-posta Önizleme Paneli
// ─────────────────────────────────────────────

function MailPreviewPanel({
  control,
  previewEmailList,
  calculatedDates,
  selectedTrainingName,
  previewRecipientName,
  mailMode,
  setMailMode,
  extraMailText,
  setExtraMailText,
}: {
  control: Control<TrainingFormValues>;
  previewEmailList: string[];
  calculatedDates: { startDate: string; endDate: string; daysCount: number };
  selectedTrainingName: string;
  previewRecipientName: string;
  mailMode: 'olustur' | 'iptal';
  setMailMode: (mode: 'olustur' | 'iptal') => void;
  extraMailText: string;
  setExtraMailText: (text: string) => void;
}) {
  const [showExtraInput, setShowExtraInput] = useState(false);
  const customTrainingName = useWatch({ control, name: 'customTrainingName' });

  const effectiveTrainingName = selectedTrainingName === 'Birim ihtiyaçları ve süreç gereksinimlerine özel eğitim çözümleri' ? (customTrainingName || '') : selectedTrainingName;

  return (
    <div className="lg:col-span-5 xl:col-span-4">
      <div className="sticky top-6 space-y-4">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-indigo-500" />
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
              CANLI E-POSTA ÖNİZLEME
            </h3>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => { setMailMode('olustur'); setShowExtraInput(false); setExtraMailText(''); }}
              className={cn("px-2 py-0.5 text-[11px] font-semibold rounded transition-colors", mailMode === 'olustur' ? "bg-indigo-600 text-white" : "bg-muted text-muted-foreground hover:bg-muted/80")}
            >
              Mail Oluştur
            </button>
            <button
              type="button"
              onClick={() => { setMailMode('iptal'); setShowExtraInput(false); setExtraMailText(''); }}
              className={cn("px-2 py-0.5 text-[11px] font-semibold rounded transition-colors", mailMode === 'iptal' ? "bg-red-600 text-white" : "bg-muted text-muted-foreground hover:bg-muted/80")}
            >
              Mail İptal
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card shadow-md overflow-hidden">
          <div className="bg-muted px-4 py-3 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400 block" />
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-400 block" />
              <span className="h-2.5 w-2.5 rounded-full bg-green-400 block" />
            </div>
            <span className="text-[11px] font-medium text-muted-foreground/80 font-sans">
              Karel Mail Client
            </span>
            <span className="w-10" />
          </div>

          <div className="p-4 bg-muted/20 border-b border-border space-y-2 text-xs">
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-muted-foreground w-12 shrink-0">Gönderen:</span>
              <span className="text-foreground">karel.portal@karel.com.tr</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-muted-foreground w-14 shrink-0">Alıcı(lar):</span>
              <div className="text-foreground font-medium break-all flex-1">
                {previewEmailList.length > 0 ? (
                  previewEmailList.join(', ')
                ) : (
                  <span className="text-muted-foreground italic">Seçilen Kitleye Gönderilecek</span>
                )}
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-muted-foreground w-14 shrink-0">Konu:</span>
              <span className="text-foreground font-semibold">
                {mailMode === 'iptal'
                  ? '[Karel IPC Portal] Eğitim İptali Bildirimi'
                  : '[Karel IPC Portal] Yeni Eğitim Planlaması ve Erişim Linki'}
              </span>
            </div>
          </div>

          <div className="p-5 font-sans text-sm space-y-4 bg-background min-h-[300px] flex flex-col justify-between">
            <div className="space-y-3.5">
              <span className="font-semibold text-foreground">Sayın İlgili,</span>

              {mailMode === 'olustur' ? (
                <p className="text-muted-foreground leading-relaxed text-xs">
                  Karel IPC Eğitim Portalı üzerinden yeni bir eğitim planlaması yapılmıştır. Detaylar ve katılım bilgileriniz aşağıda yer almaktadır.
                </p>
              ) : (
                <p className="text-muted-foreground leading-relaxed text-xs">
                  {previewRecipientName || '[kişinin adı]'} {formatDateTR(calculatedDates.startDate)} - {formatDateTR(calculatedDates.endDate)} tarihlerinde yapılması planlanan {effectiveTrainingName || '[eğitim adı]'} eğitiminiz iptal edilmiştir.
                </p>
              )}

              <div className="pt-1">
                {!showExtraInput ? (
                  <button
                    type="button"
                    onClick={() => setShowExtraInput(true)}
                    className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    + eklemek için basınız
                  </button>
                ) : (
                  <div className="space-y-1.5 pt-1">
                    <textarea
                      value={extraMailText}
                      onChange={(e) => setExtraMailText(e.target.value)}
                      placeholder="Bu mail için özel eklemek istediğiniz metni yazın..."
                      className="w-full rounded border border-input bg-background p-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      rows={2}
                    />
                    <button
                      type="button"
                      onClick={() => setShowExtraInput(false)}
                      className="text-[10px] text-muted-foreground hover:text-foreground underline block"
                    >
                      Kapat / Tamamla
                    </button>
                  </div>
                )}
                {extraMailText && (
                  <p className="text-xs text-foreground/90 italic mt-1 bg-muted/50 p-1.5 rounded border border-border/50">
                    {extraMailText}
                  </p>
                )}
              </div>

              <div className="rounded-md border border-border bg-muted/40 p-3 space-y-2 text-xs">
                <div className="flex justify-between items-center border-b border-border/60 pb-1.5">
                  <span className="text-muted-foreground font-medium">Eğitim Adı:</span>
                  <span className="font-bold text-foreground">
                    {effectiveTrainingName || '— Seçilmedi —'}
                  </span>
                </div>
                <div className="flex justify-between items-center border-b border-border/60 pb-1.5">
                  <span className="text-muted-foreground font-medium">Tarih Aralığı ({calculatedDates.daysCount} Gün):</span>
                  <span className="semibold text-foreground">
                    {formatDateTR(calculatedDates.startDate)} / {formatDateTR(calculatedDates.endDate)}
                  </span>
                </div>
                <div className="flex flex-col gap-1 pt-0.5">
                  <span className="text-muted-foreground font-medium">Alıcı E-Posta Listesi:</span>
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400 break-all">
                    {previewEmailList.length > 0 ? previewEmailList.join(', ') : 'Hedef kitle seçimi bekleniyor...'}
                  </span>
                </div>
              </div>

              <div className="pt-2 text-center">
                {mailMode === 'olustur' && <AccessLinkPreviewButton control={control} />}
              </div>
            </div>

            <div className="border-t border-border pt-3 text-[11px] text-muted-foreground text-center">
              <p>Bu e-posta Karel IPC Eğitim Portalı tarafından otomatik olarak gönderilmiştir.</p>
              <p className="font-medium text-foreground/80 mt-0.5">© 2026 Karel Elektronik A.Ş.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
//  Ana Bileşen
// ─────────────────────────────────────────────

export default function CreateTraining() {
  const [extraMailText, setExtraMailText] = useState('');
  const [createTraining, { isLoading: isMutationLoading }] = useCreateTrainingAnnouncementMutation();
  const { data: departments = [], isLoading: isDepartmentsLoading } = useGetInkaDepartmentsQuery();
  const { data: allTeams = [] } = useGetInkaTeamsQuery();
  const { data: allUsers = [], isLoading: isUsersLoading } = useGetInkaPersonnelQuery();

  const [mailMode, setMailMode] = useState<'olustur' | 'iptal'>('olustur');

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors },
    reset,
  } = useForm<TrainingFormValues>({
    resolver: zodResolver(trainingFormSchema),
    defaultValues: {
      trainingName: '',
      customTrainingName: '',
      departments: [],
      teams: [],
      personnelList: [],
      notifyByEmail: true,
      accessLink: '',
      startDate: new Date().toISOString().split('T')[0] ?? '',
      trainingCategory: 'ilk_kez',
    },
  });

  const watchedDepartments = watch('departments');
  const watchedPersonnel = watch('personnelList');
  const watchedStartDate = watch('startDate');
  const watchedCategory = watch('trainingCategory');
  const selectedTrainingName = watch('trainingName');
  const customTrainingName = watch('customTrainingName');

  const [departmentTrainers, setDepartmentTrainers] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('departmentTrainers');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('departmentTrainers', JSON.stringify(departmentTrainers));
    } catch (e) {
      console.error(e);
    }
  }, [departmentTrainers]);

  const [departmentSearch, setDepartmentSearch] = useState('');
  const [personnelSearch, setPersonnelSearch] = useState('');

  const departmentNameById = useMemo(() => {
    const map = new Map<string, string>();
    (departments as any[]).forEach((d) => map.set(String(d.bolum_id), d.aciklama));
    return map;
  }, [departments]);

  const teamNameById = useMemo(() => {
    const map = new Map<string, string>();
    (allTeams as any[]).forEach((t) => map.set(String(t.ekip_id), t.ekip));
    return map;
  }, [allTeams]);

  const personnelByDepartment = useMemo(() => {
    const map = new Map<string, any[]>();
    (allUsers as any[]).forEach((per) => {
      const title = (per.sirket_unvani || '').toLocaleLowerCase('tr');
      if (title.includes('stajyer')) return;
      const key = String(per.bolum_id);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(per);
    });
    return map;
  }, [allUsers]);

  const calculatedDates = useMemo(() => {
    if (!watchedStartDate) return { startDate: '', endDate: '', daysCount: 3 };
    const baseDate = new Date(watchedStartDate);
    const daysToAdd = watchedCategory === 'ilk_kez' ? 2 : 1; 
    const endDate = new Date(baseDate);
    endDate.setDate(endDate.getDate() + daysToAdd);

    return {
      startDate: baseDate.toISOString().split('T')[0] ?? '',
      endDate: endDate.toISOString().split('T')[0] ?? '',
      daysCount: daysToAdd + 1,
    };
  }, [watchedStartDate, watchedCategory]);

  const filteredDepartments = useMemo(() => {
    const q = departmentSearch.toLocaleLowerCase('tr');
    const selectedDeptIds = new Set(watchedDepartments.map(String));
    const personnelDeptIds = new Set(
      (allUsers as any[])
        .filter((u) => watchedPersonnel.map(String).includes(String(u.per_id)))
        .map((u) => String(u.bolum_id))
    );

    return (departments as any[]).filter((d) => {
      const deptIdStr = String(d.bolum_id);
      const matchesSearch = !q || (d.aciklama || '').toLocaleLowerCase('tr').includes(q);
      const isSelected = selectedDeptIds.has(deptIdStr);
      const isPersonnelDept = personnelDeptIds.has(deptIdStr);

      if (departmentSearch.trim()) {
        if (watchedPersonnel.length > 0) {
          return matchesSearch && (isSelected || isPersonnelDept);
        }
        return matchesSearch;
      }

      if (watchedPersonnel.length > 0) {
        return isSelected || isPersonnelDept;
      }

      return true;
    });
  }, [departments, departmentSearch, watchedDepartments, watchedPersonnel, allUsers]);

  const filteredUsers = useMemo(() => {
    if (!personnelSearch.trim()) return allUsers;
    const q = personnelSearch.toLocaleLowerCase('tr');
    return (allUsers as any[]).filter((u) => (u.adsoyad || '').toLocaleLowerCase('tr').includes(q));
  }, [allUsers, personnelSearch]);

  const getTrainerFor = (bolumId: string) => departmentTrainers[bolumId] || '';
  const setTrainerFor = (bolumId: string, perId: string) => {
    setDepartmentTrainers((prev) => ({ ...prev, [bolumId]: perId }));
  };

  const selectedDepartmentsCount = watchedDepartments.length;
  const selectedPersonnelCount = watchedPersonnel.length;

  const previewEmailList = useMemo(() => {
    const emails: string[] = [];

    watchedPersonnel.forEach((perId) => {
      const userObj = (allUsers as any[]).find((u) => String(u.per_id) === String(perId));
      if (userObj?.email) {
        if (!emails.includes(userObj.email)) emails.push(userObj.email);
      } else {
        const fallbackName = userObj?.adsoyad || `Personel ID: ${perId}`;
        if (!emails.includes(fallbackName)) emails.push(fallbackName);
      }
    });

    watchedDepartments.forEach((deptId) => {
      const trainerPerId = departmentTrainers[String(deptId)];
      if (trainerPerId) {
        const trainerObj = (allUsers as any[]).find((u) => String(u.per_id) === String(trainerPerId));
        if (trainerObj?.email) {
          if (!emails.includes(trainerObj.email)) emails.push(trainerObj.email);
        } else {
          const fallbackTrainerName = trainerObj?.adsoyad || `Sorumlu ID: ${trainerPerId}`;
          if (!emails.includes(fallbackTrainerName)) emails.push(fallbackTrainerName);
        }
      } else {
        const deptName = departmentNameById.get(String(deptId)) || `Bölüm ID: ${deptId}`;
        const infoStr = `${deptName} (Sorumlu Atanmadı)`;
        if (!emails.includes(infoStr)) emails.push(infoStr);
      }
    });

    return emails;
  }, [watchedPersonnel, watchedDepartments, departmentTrainers, allUsers, departmentNameById]);

  const previewRecipientName = useMemo(() => {
    if (watchedPersonnel.length > 0) {
      const firstPerson = (allUsers as any[]).find(
        (u) => String(u.per_id) === String(watchedPersonnel[0])
      );
      if (firstPerson?.adsoyad) return firstPerson.adsoyad;
    }

    for (const deptId of watchedDepartments) {
      const trainerId = departmentTrainers[String(deptId)];
      if (trainerId) {
        const trainer = (allUsers as any[]).find((u) => String(u.per_id) === String(trainerId));
        if (trainer?.adsoyad) return trainer.adsoyad;
      }
    }

    return '';
  }, [watchedPersonnel, watchedDepartments, departmentTrainers, allUsers]);

  const onSubmit = async (veriler: TrainingFormValues) => {
    try {
      const activeTrainersMap: Record<string, string> = {};
      veriler.departments.forEach((deptId) => {
        const trainerId = departmentTrainers[String(deptId)];
        if (trainerId) {
          activeTrainersMap[String(deptId)] = String(trainerId);
        }
      });

      const finalTrainingName = veriler.trainingName === 'Birim ihtiyaçları ve süreç gereksinimlerine özel eğitim çözümleri' ? veriler.customTrainingName : veriler.trainingName;

      const payload = {
        egitim_adi: finalTrainingName || '', // TypeScript hatasını çözer
        ozel_not: extraMailText || '',
        hedef_bolumler: veriler.departments.map(String),
        hedef_takimlar: veriler.teams.map(String),
        hedef_personeller: veriler.personnelList.map(String),
        bolum_egitim_sorumlulari: activeTrainersMap,
        eposta_gonderilsin_mi: veriler.notifyByEmail,
        erisim_linki: veriler.accessLink,
        baslangic_tarihi: calculatedDates.startDate,
        bitis_tarihi: calculatedDates.endDate,
        egitim_kapsam_gun: calculatedDates.daysCount,
        egitim_turu_tipi: veriler.trainingCategory,
        bildirim_kapsami: 'secilenler_ve_bolum_sorumlulari',
        islem_turu: mailMode === 'iptal' ? 'IPTAL' : 'YENI',
      };

      await createTraining(payload).unwrap();

      if (veriler.notifyByEmail) {
        toast.success(mailMode === 'iptal' ? 'Eğitim iptal bildirimi başarıyla gönderildi!' : 'Eğitim başarıyla oluşturuldu; seçilen personele ve bölüm eğitim sorumlularına davet mailleri iletildi!');
      } else {
        toast.success('İşlem başarıyla kaydedildi (E-posta gönderimi kapalı tutuldu).');
      }

      reset();
    } catch (err: unknown) {
      const message =
        (err as { data?: { message?: string }; message?: string })?.data?.message ||
        (err as { message?: string })?.message ||
        'Lütfen bağlantıyı kontrol edip tekrar deneyin.';
      toast.error(`İşlem gerçekleştirilemedi: ${message}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Yeni Eğitim Planlaması</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Eğitim içeriğini tanımlayın, hedef kitleyi belirleyin ve bildirimleri gönderin
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* SOL KOLON */}
        <div className="lg:col-span-7 xl:col-span-8">
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-6 rounded-lg border border-border bg-card p-6 shadow-sm"
          >
            {/* Eğitim Adı */}
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-card-foreground flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-muted-foreground" />
                Eğitim Adı <span className="text-destructive">*</span>
              </label>
              <select
                {...register('trainingName')}
                className={cn(
                  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm',
                  'focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent',
                  errors.trainingName && 'border-destructive focus:ring-destructive'
                )}
              >
                <option value="">Eğitim seçiniz...</option>
                {TRAINING_OPTIONS.map((egitim) => (
                  <option key={egitim.value} value={egitim.value}>
                    {egitim.label}
                  </option>
                ))}
              </select>
              {errors.trainingName && (
                <p className="text-xs font-medium text-destructive flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  {errors.trainingName.message}
                </p>
              )}

              {/* Birim ihtiyaçları ve süreç gereksinimlerine özel eğitim çözümleri Seçildiğinde Açılacak Textfield */}
              {selectedTrainingName === 'Birim ihtiyaçları ve süreç gereksinimlerine özel eğitim çözümleri' && (
                <div className="mt-2 space-y-1">
                  <input
                    type="text"
                    {...register('customTrainingName')}
                    placeholder="Konu:"
                    className={cn(
                      'w-full rounded-md border border-input bg-background px-3 py-2 text-sm',
                      'focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent',
                      errors.customTrainingName && 'border-destructive focus:ring-destructive'
                    )}
                  />
                  {errors.customTrainingName && (
                    <p className="text-xs font-medium text-destructive flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {errors.customTrainingName.message}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Eğitim Türü ve Tarih Seçimi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-md border border-border bg-muted/20 p-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-card-foreground flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                  Eğitim Türü / Kapsamı <span className="text-destructive">*</span>
                </label>
                <select
                  {...register('trainingCategory')}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="ilk_kez">İlk Kez Alanlar İçin (Seçilen Tarih + 2 Gün / Toplam 3 Gün)</option>
                  <option value="yenileme">Yenileme Gerekli Eğitim İçin (Seçilen Tarih + 1 Gün / Toplam 2 Gün)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-card-foreground flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                  Başlangıç Tarihi <span className="text-destructive">*</span>
                </label>
                <input
                  type="date"
                  {...register('startDate')}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="sm:col-span-2 rounded bg-background p-2.5 text-xs border border-border/60 flex flex-col gap-0.5">
                <span className="font-semibold text-foreground">Mail İçin Tarih Aralığı Özeti:</span>
                <span className="text-muted-foreground">
                  Başlangıç: <strong className="text-foreground">{formatDateTR(calculatedDates.startDate)}</strong> | Bitiş ({calculatedDates.daysCount} Gün): <strong className="text-indigo-600 dark:text-indigo-400">{formatDateTR(calculatedDates.endDate)}</strong>
                </span>
              </div>
            </div>

            {/* Hedef Kitle Seçimi */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-card-foreground flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  Hedef Kitle Seçimi <span className="text-destructive">*</span>
                </label>
                <span className="text-xs text-muted-foreground">
                  (En az bir öğe seçilmesi zorunludur)
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {/* BÖLÜMLER */}
                <div className="rounded-md border border-border bg-muted/30">
                  <div className="sticky top-0 z-10 border-b border-border bg-muted px-3 py-2 flex items-center gap-1.5">
                    <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                      Bölümler ({selectedDepartmentsCount})
                    </span>
                  </div>
                  <div className="px-3 pt-2">
                    <input
                      type="text"
                      value={departmentSearch}
                      onChange={(e) => setDepartmentSearch(e.target.value)}
                      placeholder="Bölüm Ara..."
                      className="w-full rounded-md border border-input bg-background px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div className="h-60 overflow-y-auto p-3 space-y-2.5">
                    {isDepartmentsLoading ? (
                      <div className="flex h-full items-center justify-center">
                        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                      </div>
                    ) : filteredDepartments.length === 0 ? (
                      <div className="flex h-full items-center justify-center text-xs text-muted-foreground italic py-8">
                        Seçilen kriterlere uygun bölüm bulunamadı.
                      </div>
                    ) : (
                      <Controller
                        name="departments"
                        control={control}
                        render={({ field }) => (
                          <>
                            {filteredDepartments.map((dept: any) => {
                              const isSelected = field.value.map(String).includes(String(dept.bolum_id));
                              const currentTrainerId = getTrainerFor(dept.bolum_id);
                              const selectedTrainerObj = (allUsers as any[]).find(
                                (u) => String(u.per_id) === String(currentTrainerId)
                              );
                              
                              const departmentPersonnel = personnelByDepartment.get(String(dept.bolum_id)) || [];

                              return (
                                <div key={dept.bolum_id} className="flex items-center justify-between gap-2 text-sm pb-2 border-b border-border/50 last:border-0">
                                  <label className="flex items-start gap-2.5 cursor-pointer select-none hover:text-foreground transition-colors flex-1 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={(e) => {
                                        if (e.target.checked) {
                                          field.onChange([...field.value, dept.bolum_id]);
                                        } else {
                                          field.onChange(
                                            field.value.filter((id: any) => String(id) !== String(dept.bolum_id))
                                          );
                                        }
                                      }}
                                      className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
                                    />
                                    <div className="leading-tight min-w-0">
                                      <p className="text-sm font-bold text-foreground hover:text-card-foreground truncate">
                                        {dept.aciklama}
                                      </p>
                                    </div>
                                  </label>

                                  {isSelected && (
                                    <SearchableTrainerSelect
                                      personnelList={departmentPersonnel}
                                      selectedPerId={currentTrainerId}
                                      selectedPerName={selectedTrainerObj?.adsoyad}
                                      onChange={(perId) => setTrainerFor(dept.bolum_id, perId)}
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </>
                        )}
                      />
                    )}
                  </div>
                </div>

                {/* PERSONELLER */}
                <div className="rounded-md border border-border bg-muted/30">
                  <div className="sticky top-0 z-10 border-b border-border bg-muted px-3 py-2 flex items-center gap-1.5">
                    <User className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                      Personeller ({selectedPersonnelCount})
                    </span>
                  </div>
                  <div className="px-3 pt-2">
                    <input
                      type="text"
                      value={personnelSearch}
                      onChange={(e) => setPersonnelSearch(e.target.value)}
                      placeholder="Personel Ara..."
                      className="w-full rounded-md border border-input bg-background px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div className="h-60 overflow-y-auto p-3 space-y-2.5">
                    {isUsersLoading ? (
                      <div className="flex h-full items-center justify-center">
                        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                      </div>
                    ) : (
                    <Controller
                      name="personnelList"
                      control={control}
                      render={({ field }) => (
                        <>
                          {filteredUsers.map((user: any) => {
                            const isChecked = field.value.map(String).includes(String(user.per_id));
                            return (
                              <label
                                key={user.per_id}
                                className="flex items-start gap-2.5 cursor-pointer text-sm select-none hover:text-foreground transition-colors"
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    const currentDepts = watchedDepartments.map(String);
                                    if (e.target.checked) {
                                      field.onChange([...field.value, user.per_id]);
                                      if (user.bolum_id && !currentDepts.includes(String(user.bolum_id))) {
                                        setValue('departments', [...watchedDepartments, user.bolum_id], {
                                          shouldValidate: true,
                                          shouldDirty: true,
                                        });
                                      }
                                    } else {
                                      field.onChange(
                                        field.value.filter((id: any) => String(id) !== String(user.per_id))
                                      );
                                    }
                                  }}
                                  className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
                                />
                                <div className="leading-tight">
                                  <p className="text-sm font-bold text-foreground hover:text-card-foreground">
                                    {user.adsoyad}
                                  </p>
                                  <span className="text-xs text-muted-foreground font-medium">
                                    <strong className="font-semibold text-blue-600 dark:text-blue-400">ÜNVAN:</strong> {user.sirket_unvani} -&nbsp;
                                    <strong className="font-semibold text-emerald-600 dark:text-emerald-400">BÖLÜM:</strong> {departmentNameById.get(String(user.bolum_id)) || '—'} -&nbsp;
                                    <strong className="font-semibold text-rose-600 dark:text-rose-400">TAKIM:</strong> {teamNameById.get(String(user.ekip_id)) || '—'}
                                  </span>
                                </div>
                              </label>
                            );
                          })}
                        </>
                      )}
                    />
                    )}
                  </div>
                </div>
              </div>

              {((errors as any).targetAudience || errors.departments) && (
                <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3 mt-2 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                  <p className="text-xs font-semibold text-destructive">
                    {(errors as any).targetAudience?.message || errors.departments?.message || 'Lütfen en az bir hedef kitle seçin.'}
                  </p>
                </div>
              )}
            </div>

            {/* E-posta ile Bilgilendir */}
            <div className="pt-2">
              <label className="inline-flex cursor-pointer items-center gap-2.5 select-none">
                <input
                  type="checkbox"
                  {...register('notifyByEmail')}
                  className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <span className="text-sm font-semibold text-card-foreground flex items-center gap-1.5">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  Seçilen Personele ve Bölüm Eğitim Sorumlularına E-Posta Gönder
                </span>
              </label>
              <p className="ml-6.5 mt-0.5 text-xs text-muted-foreground">
                Planlama kaydedildiği an hedef kitleye ve ilgili bölüm sorumlusuna otomatik davet/iptal e-postası iletilecektir.
              </p>
            </div>

            {/* Erişim Linki */}
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-card-foreground flex items-center gap-1.5">
                <LinkIcon className="h-4 w-4 text-muted-foreground" />
                Eğitim/Sınav Erişim Linki <span className="text-destructive">*</span>
              </label>
              <div className="flex gap-3 items-start">
                <div className="flex-1 space-y-1.5">
                  <input
                    type="text"
                    {...register('accessLink')}
                    placeholder="https://karel-lms.com.tr/sertifika/ipc-610"
                    className={cn(
                      'w-full rounded-md border border-input bg-background px-3 py-2 text-sm',
                      'placeholder:text-muted-foreground/60',
                      'focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent',
                      errors.accessLink && 'border-destructive focus:ring-destructive'
                    )}
                  />
                  {errors.accessLink && (
                    <p className="text-xs font-medium text-destructive flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {errors.accessLink.message}
                    </p>
                  )}
                </div>

                <AccessLinkQrCode control={control} />
              </div>
            </div>

            {/* Kaydet Butonu */}
            <div className="border-t border-border pt-4">
              <button
                type="submit"
                disabled={isMutationLoading}
                className={cn(
                  'flex w-full items-center justify-center gap-2 rounded-md px-4 py-3',
                  mailMode === 'iptal' ? 'bg-red-600 hover:bg-red-700 active:bg-red-800 focus:ring-red-500' : 'bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 focus:ring-indigo-500',
                  'text-white text-sm font-semibold shadow-sm',
                  'focus:outline-none focus:ring-2 focus:ring-offset-2',
                  'disabled:opacity-50 disabled:cursor-not-allowed',
                  'transition-colors duration-150'
                )}
              >
                <Send className={cn('h-4 w-4', isMutationLoading && 'animate-spin')} />
                {isMutationLoading ? 'Gönderiliyor...' : (mailMode === 'iptal' ? 'İptal Bildirimini Gönder' : 'Kaydet & Duyuruyu Gönder')}
              </button>
            </div>
          </form>
        </div>

        {/* SAĞ KOLON: ÖNİZLEME */}
        <MailPreviewPanel
          control={control}
          previewEmailList={previewEmailList}
          calculatedDates={calculatedDates}
          selectedTrainingName={selectedTrainingName}
          previewRecipientName={previewRecipientName}
          extraMailText={extraMailText}
          setExtraMailText={setExtraMailText}
          mailMode={mailMode}
          setMailMode={setMailMode}
        />
      </div>
    </div>
  );
}