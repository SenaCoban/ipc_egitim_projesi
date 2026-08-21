/**
 * ============================================================
 *  Karel IPC Eğitim Portalı — Dashboard Sayfası
 * ============================================================
 */

import { useState, useMemo, useCallback } from 'react';
import {
  useGetTrainingKpisQuery,
  useGetDepartmentBreakdownQuery,
  useGetActiveTrainingsQuery,
  type DashboardSummary,
  type ActiveTraining,
} from '@/services/dashboardApi';
import {
  useGetGeneralTrainingsQuery,
  useGetAnnouncementLogQuery,
  type TrainingApiRecord,
} from '@/services/trainingApi';
import {
  GraduationCap,
  Users,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  HelpCircle,
  Link as LinkIcon,
  Copy,
  Download,
  FilterX,
  ChevronUp,
  ChevronDown,
  Building2,
  Loader2,
  ShieldX,
  Activity,
  Inbox,
  FilePlus,
  CalendarClock,
  CalendarX,
  Clock,
  Mail,
  X,
  ChevronRight,
  CheckCheck,
  Ban,
  Calendar,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { QRCodeSVG } from 'qrcode.react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  Legend,
} from 'recharts';

// ─────────────────────────────────────────────
//  Hiyerarşi ve Müdürlük Tanımları
// ─────────────────────────────────────────────

interface SubDepartmentNode {
  name: string;
  code: string;
  isActive: boolean;
}

interface DepartmentHierarchyNode {
  name: string;
  code: string;
  isActive: boolean;
  subDepartments: SubDepartmentNode[];
}

const DEPARTMENT_HIERARCHY: DepartmentHierarchyNode[] = [
  {
    name: 'ÖZEL ELEKTRONİK ÜRETİM DRKL.',
    code: 'OZEL_ELK_URT_DRK',
    isActive: true,
    subDepartments: [
      { name: 'Sektörel Üretim Mdl.', code: '1.1', isActive: true },
      { name: 'Stratejik Üretim Grup Mdl.', code: '1.2', isActive: true },
    ],
  },
  {
    name: 'SERİ ELEKTRONİK ÜRETİM DRKL.',
    code: 'SERI_ELK_URT_DRK',
    isActive: true,
    subDepartments: [
      { name: 'Bakım ve Otomatik Dizgi Üretim Grup Mdl.', code: '2.1', isActive: true },
      { name: 'Elektronik Üretim Mdl.', code: '2.2', isActive: true },
      { name: 'Nokia Ekibi', code: '2.3', isActive: true },
    ],
  },
  {
    name: 'KALİTE VE SÜRDÜRÜLEBİLİRLİK DRKL.',
    code: 'KALITE_ISG_DRK',
    isActive: true,
    subDepartments: [
      { name: 'Tedarik ve Kalite Güvencesi Mdl.', code: '3.1', isActive: true },
      { name: 'Ürün Kalitesi Grup Mdl', code: '3.2', isActive: true },
      { name: 'Otomatik Dizgi Ürün Kalitesi Mdl.', code: '3.3', isActive: true },
      { name: 'İş Sağlığı ve Güvenliği Grup MDL.', code: '3.4', isActive: false },
      { name: 'Sistem ve Süreç İyileştirme Mdl.', code: '3.5', isActive: false },
    ],
  },
];

// ─────────────────────────────────────────────
//  Durum Yardımcıları
// ─────────────────────────────────────────────

function isPastValidity(validityEndDate?: string): boolean {
  if (!validityEndDate || validityEndDate === '—') return false;
  const end = new Date(validityEndDate);
  return !isNaN(end.getTime()) && end < new Date();
}

const TEAM_NAME_ALIASES: Record<string, string> = {
  'OTOMATİK DİZGİ BAKIM MDL.': 'BAKIM VE OTOMATİK DİZGİ ÜRETİM GRUP MDL.',
};

function normalizeTeamName(name: string | undefined): string {
  const upper = (name || '').toLocaleUpperCase('tr').trim();
  return TEAM_NAME_ALIASES[upper] ?? upper;
}

function getStatusLabel(statusCategory: string, validityEndDate?: string): string {
  if (statusCategory === 'Geçti' && isPastValidity(validityEndDate)) return 'Yenileme Gerekli';
  return statusCategory === 'Yenilemedi' ? 'Yenileme Gerekli' : statusCategory;
}

interface ResolvedRecord extends TrainingApiRecord {
  isFirstAttemptFail: boolean;
  priorPassDate: string | null;
}

function resolveTrainingRecords(rows: TrainingApiRecord[]): ResolvedRecord[] {
  const groups = new Map<string, TrainingApiRecord[]>();
  rows.forEach((r) => {
    const key = `${r.personnelId}::${r.trainings}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  });

    const out: ResolvedRecord[] = [];
  groups.forEach((groupRows) => {
    const sorted = [...groupRows].sort((a, b) => (a.lastAttemptDate || '').localeCompare(b.lastAttemptDate || ''));
    const last = sorted[sorted.length - 1];
    if (!last) return;
    const priorPasses = sorted.slice(0, -1).filter((r) => getResultBadge(r.statusCategory) === 'Geçti');
    const priorPassDate = priorPasses.length ? priorPasses[priorPasses.length - 1]?.lastAttemptDate ?? null : null;
    const isFirstAttemptFail = getResultBadge(last.statusCategory) === 'Kaldı' && !priorPassDate;
    out.push({ ...last, isFirstAttemptFail, priorPassDate });
  });
  return out;
}

function getResultBadge(statusCategory: string): 'Geçti' | 'Kaldı' | '—' {
  if (statusCategory === 'Almadı') return '—';
  if (statusCategory === 'Kaldı')  return 'Kaldı';
  return 'Geçti';
}

// ─────────────────────────────────────────────
//  Sabitler
// ─────────────────────────────────────────────
const UNASSIGNED_SUB = '__UNASSIGNED__';
const STATUS_STYLES: Record<string, string> = {
  'Geçti':            'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Kaldı':            'bg-red-100 text-red-800 border-red-200',
  'Yenileme Gerekli': 'bg-sky-100 text-sky-800 border-sky-200',
  'Almadı':           'bg-gray-100 text-gray-800 border-gray-200',
};

const PIE_COLORS: Record<string, string> = {
  'Geçti':         '#10B981',
  'Kaldı':         '#EF4444',
  'Süresi Doldu':  '#38BDF8',
  'Eğitim Almadı': '#9CA3AF',
};

const BAR_COLORS = ['#6366F1', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#14B8A6'];

const TABLE_COLUMNS = [
  'Eğitim', 'Bölüm', 'Takım', 'Personel',
  'Son Deneme', 'Sonuç', 'Geçerlilik Bitişi', 'Yenileme Durumu',
] as const;

// ─────────────────────────────────────────────
//  CSV Dışa Aktarma
// ─────────────────────────────────────────────

function escapeCsvCell(val: string): string {
  if (val.includes('"') || val.includes(';') || val.includes('\n') || val.includes(',')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return `"${val}"`;
}

function exportCsv(rows: TrainingApiRecord[]): void {
  const headers = [
    'Eğitim', 'Bölüm', 'Takım', 'Personel',
    'Son Deneme', 'Sonuç', 'Geçerlilik Bitişi', 'Yenileme Durumu',
  ];
  const csvRows = rows.map((r) =>
    [
      escapeCsvCell(r.trainings),
      escapeCsvCell(r.departmentName),
      escapeCsvCell(r.teamName),
      escapeCsvCell(r.personnelName),
      escapeCsvCell(r.lastAttemptDate),
      escapeCsvCell(getResultBadge(r.statusCategory)),
      escapeCsvCell(r.validityEndDate),
      escapeCsvCell(getStatusLabel(r.statusCategory)),
    ].join(';')
  );
  const csvContent = '﻿' + [headers.join(';'), ...csvRows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href  = url;
  link.download = `karel_dashboard_raporu_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ─────────────────────────────────────────────
//  Skeleton Bileşenleri
// ─────────────────────────────────────────────

function SkeletonKpiCard() {
  return (
    <div className="rounded-lg border border-border bg-card p-5 shadow-sm animate-pulse space-y-4">
      <div className="flex items-center gap-2">
        <div className="h-9 w-9 rounded-lg bg-muted" />
        <div className="h-4 w-32 rounded bg-muted" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-12 rounded-md bg-muted" />
        ))}
      </div>
      <div className="border-t border-border/60 pt-2 space-y-1.5">
        <div className="h-3 w-28 rounded bg-muted" />
        <div className="h-2 w-full rounded-full bg-muted" />
      </div>
    </div>
  );
}

function SkeletonChart() {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="h-4 w-40 rounded bg-muted" />
      <div className="h-56 w-full rounded-lg bg-muted" />
    </div>
  );
}

// ─────────────────────────────────────────────
//  Boş Veri Görünümü (Empty State)
// ─────────────────────────────────────────────

function EmptyDataView() {
  return (
    <div className="flex min-h-[52vh] items-center justify-center rounded-xl border border-dashed border-border bg-card/50 p-10">
      <div className="max-w-xs w-full text-center space-y-6">
        <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
          <div className="absolute inset-0 rounded-full border-2 border-dashed border-border animate-[spin_12s_linear_infinite]" />
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted shadow-inner">
            <Inbox className="h-8 w-8 text-muted-foreground/40" />
          </div>
        </div>
        <div className="space-y-2">
          <h3 className="text-base font-semibold text-foreground">
            Eğitim verisi bulunamadı
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Henüz sistemde gösterilecek bir eğitim verisi bulunmamaktadır.
            Lütfen yeni bir eğitim oluşturun.
          </p>
        </div>
        <Link
          to="/egitim-olustur"
          className={[
            'inline-flex items-center gap-2 rounded-lg px-5 py-2.5',
            'bg-primary text-primary-foreground text-sm font-semibold shadow-sm',
            'hover:bg-primary/90 transition-colors',
          ].join(' ')}
        >
          <FilePlus className="h-4 w-4" />
          Yeni Eğitim Oluştur
        </Link>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
//  Aktif / Planlanan Eğitimler Kartı
// ─────────────────────────────────────────────

function ActiveTrainingsCard({
  data,
  isLoading,
}: {
  data: ActiveTraining[];
  isLoading: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-card shadow-sm">
      <div className="flex items-center gap-3 border-b border-border px-6 py-4">
        <CalendarClock className="h-5 w-5 text-indigo-500" />
        <h3 className="text-sm font-bold text-card-foreground uppercase tracking-wider">
          Aktif / Planlanan Eğitimler
        </h3>
        {!isLoading && data.length > 0 && (
          <span className="ml-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
            {data.length}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-14">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : data.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-14 text-center px-6">
          <CalendarX className="h-10 w-10 text-muted-foreground/25" />
          <p className="text-sm font-medium text-muted-foreground">
            Şu an planlanan aktif bir eğitim bulunmamaktadır.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {data.map((egitim) => (
            <li
              key={egitim.id}
              className="flex items-center gap-4 px-6 py-4 hover:bg-muted/40 transition-colors"
            >
              <div className="w-1 self-stretch rounded-full bg-indigo-500 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-card-foreground truncate">
                  {egitim.title}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
//  Detay / Drill-down Modal Bileşeni
// ─────────────────────────────────────────────

function TrainingDetailModal({
  config,
  onClose,
  allData,
  onSelectSubDept,
  setModalConfig,
}: {
  config: {
    isOpen: boolean;
    title: string;
    trainingName?: string;
    departmentName?: string;
    subDepartmentName?: string;
    statusCategory?: string;
    deptStats?: { passed: number; failed: number; expired: number; notTaken: number };
    deptNode?: DepartmentHierarchyNode;
  };
  onClose: () => void;
  allData: ResolvedRecord[];
  onSelectSubDept?: (subName: string) => void;
  setModalConfig: React.Dispatch<React.SetStateAction<any>>;
}) {
  const [modalStatusFilter, setModalStatusFilter] = useState<string | null>(null);
  const [showInactiveCardsInModal, setShowInactiveCardsInModal] = useState(false);
  const [personnelNameSearch, setPersonnelNameSearch] = useState('');

  useMemo(() => {
    setModalStatusFilter(config.statusCategory || null);
  }, [config]);

  const filteredRows = useMemo(() => {
    return allData.filter((row) => {
      if (config.trainingName && row.trainings !== config.trainingName) return false;
      
      if (config.departmentName) {
        const rowDept = (row.departmentName || '').toLocaleUpperCase('tr').trim();
        const targetDept = config.departmentName.toLocaleUpperCase('tr').trim();
        if (rowDept !== targetDept) return false;
      }

      if (config.subDepartmentName) {
        if (config.subDepartmentName === UNASSIGNED_SUB) {
          const parentDept = (config.departmentName || '').toLocaleUpperCase('tr').trim();
          const rowDept = (row.departmentName || '').toLocaleUpperCase('tr').trim();
          const rowTeam = normalizeTeamName(row.teamName);
          const subNames = (config.deptNode?.subDepartments ?? []).map(s => s.name.toLocaleUpperCase('tr').trim());
          const matchesParent = rowDept === parentDept || rowTeam === parentDept;
          const matchesAnySub = subNames.some(sn => rowTeam === sn || rowTeam.includes(sn));
          if (!matchesParent || matchesAnySub) return false;
        } else {
          const rowTeam = normalizeTeamName(row.teamName);
          const rowDept = (row.departmentName || '').toLocaleUpperCase('tr').trim();
          const targetSub = config.subDepartmentName.toLocaleUpperCase('tr').trim();
          if (rowTeam !== targetSub && rowDept !== targetSub) return false;
        }
      }

      if (modalStatusFilter) {
        const cat = getStatusLabel(row.statusCategory, row.validityEndDate);
        const res = getResultBadge(row.statusCategory);

        if (modalStatusFilter === 'Geçerli') {
          if (res !== 'Geçti' || cat === 'Yenileme Gerekli') return false;
        } else if (modalStatusFilter === 'Geçersiz') {
          if (res !== 'Geçti' || cat !== 'Yenileme Gerekli') return false;
        } else if (modalStatusFilter === 'Almadı') {
          if (cat !== 'Almadı' && !row.isFirstAttemptFail) return false;
        } else {
          if (cat !== modalStatusFilter && res !== modalStatusFilter) return false;
        }
      }

      if (personnelNameSearch.trim()) {
        const q = personnelNameSearch.toLocaleLowerCase('tr').trim();
        if (!(row.personnelName || '').toLocaleLowerCase('tr').includes(q)) return false;
      }

      return true;
    });
  }, [allData, config, modalStatusFilter, personnelNameSearch]);

  if (!config.isOpen) return null;

  const isSubDeptSelectionMode = config.deptNode && !config.subDepartmentName;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-card border border-border rounded-xl shadow-2xl max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden">
        
        {/* Başlık */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
          <div>
            <h3 className="text-base font-bold text-foreground">{config.title}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isSubDeptSelectionMode ? 'Lütfen detayını görmek istediğiniz alt müdürlüğü seçin' : 'Personel Bazlı Detaylı Dağılım ve Hiyerarşi'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* İçerik: Eğer Ana Direktörlüğe tıklandıysa ve alt müdürlük seçilmediysa ara kartları listele */}
        {isSubDeptSelectionMode ? (
          <div className="p-6 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Alt Müdürlükler / Gruplar:</h4>
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={showInactiveCardsInModal}
                  onChange={(e) => setShowInactiveCardsInModal(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <span className="text-xs font-semibold text-foreground">Pasif kartları göster</span>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {config.deptNode!.subDepartments
                .filter((sub) => showInactiveCardsInModal || sub.isActive)
                .map((sub) => {
                  const subRows = allData.filter(r => {
                    const rDept = (r.departmentName || '').toLocaleUpperCase('tr').trim();
                    const rTeam = normalizeTeamName(r.teamName);
                    const parentDept = config.deptNode!.name.toLocaleUpperCase('tr').trim();
                    const subNameUpper = sub.name.toLocaleUpperCase('tr').trim();

                    const matchesParent = rDept === parentDept || rTeam === parentDept;
                    const matchesSub = rTeam === subNameUpper || rDept === subNameUpper || rTeam.includes(subNameUpper);

                    return matchesParent && matchesSub;
                  });

                  const sPassed = subRows.filter(r => getResultBadge(r.statusCategory) === 'Geçti').length;
                  const sFailed = subRows.filter(r => getResultBadge(r.statusCategory) === 'Kaldı').length;
                  const sExpired = subRows.filter(r => getStatusLabel(r.statusCategory, r.validityEndDate) === 'Yenileme Gerekli').length;
                  const sNotTaken = subRows.filter(r => getStatusLabel(r.statusCategory, r.validityEndDate) === 'Almadı' || r.isFirstAttemptFail).length;
                  const sTotal = subRows.length;
                  const sAttempted = sPassed + sFailed;
                  const sRate = sAttempted > 0 ? Math.round((sPassed / sAttempted) * 100) : 0;

                  return (
                    <div
                      key={sub.code}
                      onClick={() => onSelectSubDept && onSelectSubDept(sub.name)}
                      className={cn(
                        'rounded-lg border bg-card p-4 shadow-sm space-y-3 cursor-pointer hover:border-indigo-500 hover:shadow-md transition-all flex flex-col justify-between',
                        !sub.isActive ? 'border-dashed border-muted-foreground/40 bg-muted/20' : 'border-border'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-indigo-50 text-indigo-700 px-2 py-0.5 text-xs font-bold">{sub.code}</span>
                          <h5 className="text-sm font-bold text-card-foreground">{sub.name}</h5>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-center text-[11px] font-semibold pt-2 border-t border-border/60">
                        <div className="rounded bg-emerald-50 text-emerald-700 p-1">
                          <div className="text-muted-foreground text-[9px]">Geçti</div>
                          <div>{sPassed}</div>
                        </div>
                        <div className="rounded bg-red-50 text-red-700 p-1">
                          <div className="text-muted-foreground text-[9px]">Kaldı</div>
                          <div>{sFailed}</div>
                        </div>
                        <div className="rounded bg-sky-50 text-sky-700 p-1">
                          <div className="text-muted-foreground text-[9px]">Yenileme</div>
                          <div>{sExpired}</div>
                        </div>
                        <div className="rounded bg-gray-50 text-gray-700 p-1">
                          <div className="text-muted-foreground text-[9px]">Almadı</div>
                          <div>{sNotTaken}</div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-1 text-muted-foreground border-t border-border/40">
                        <span>Toplam Personel: <b className="text-foreground">{sTotal}</b></span>
                        <span>Başarı Oranı: <b className="text-indigo-600">% {sRate}</b></span>
                      </div>
                    </div>
                  );
                })}
              {(() => {
                const parentDept = config.deptNode!.name.toLocaleUpperCase('tr').trim();
                const subNames = config.deptNode!.subDepartments.map(s => s.name.toLocaleUpperCase('tr').trim());
                const unassignedRows = allData.filter(r => {
                  const rDept = (r.departmentName || '').toLocaleUpperCase('tr').trim();
                  const rTeam = normalizeTeamName(r.teamName);
                  const matchesParent = rDept === parentDept || rTeam === parentDept;
                  const matchesAnySub = subNames.some(sn => rTeam === sn || rTeam.includes(sn));
                  return matchesParent && !matchesAnySub;
                });
                if (unassignedRows.length === 0) return null;

                const uPassed = unassignedRows.filter(r => getResultBadge(r.statusCategory) === 'Geçti').length;
                const uFailed = unassignedRows.filter(r => getResultBadge(r.statusCategory) === 'Kaldı').length;
                const uExpired = unassignedRows.filter(r => getStatusLabel(r.statusCategory, r.validityEndDate) === 'Yenileme Gerekli').length;
                const uNotTaken = unassignedRows.filter(r => getStatusLabel(r.statusCategory, r.validityEndDate) === 'Almadı' || r.isFirstAttemptFail).length;
                const uTotal = unassignedRows.length;
                const uAttempted = uPassed + uFailed;
                const uRate = uAttempted > 0 ? Math.round((uPassed / uAttempted) * 100) : 0;

                return (
                  <div
                    onClick={() => onSelectSubDept && onSelectSubDept(UNASSIGNED_SUB)}
                    className="rounded-lg border border-dashed border-muted-foreground/40 bg-muted/10 p-4 shadow-sm space-y-3 cursor-pointer hover:border-indigo-500 hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-gray-100 text-gray-600 px-2 py-0.5 text-xs font-bold">—</span>
                        <h5 className="text-sm font-bold text-card-foreground">Direkt Bağlı / Tanımsız</h5>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-center text-[11px] font-semibold pt-2 border-t border-border/60">
                      <div className="rounded bg-emerald-50 text-emerald-700 p-1">
                        <div className="text-muted-foreground text-[9px]">Geçti</div><div>{uPassed}</div>
                      </div>
                      <div className="rounded bg-red-50 text-red-700 p-1">
                        <div className="text-muted-foreground text-[9px]">Kaldı</div><div>{uFailed}</div>
                      </div>
                      <div className="rounded bg-sky-50 text-sky-700 p-1">
                        <div className="text-muted-foreground text-[9px]">Yenileme</div><div>{uExpired}</div>
                      </div>
                      <div className="rounded bg-gray-50 text-gray-700 p-1">
                        <div className="text-muted-foreground text-[9px]">Almadı</div><div>{uNotTaken}</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1 text-muted-foreground border-t border-border/40">
                      <span>Toplam Personel: <b className="text-foreground">{uTotal}</b></span>
                      <span>Başarı Oranı: <b className="text-indigo-600">% {uRate}</b></span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        ) : (
          <>
            {/* 4'lü Filtreleme Butonları */}
            <div className="px-6 py-4 border-b border-border bg-muted/10 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-semibold">
                {[
                  {
                    label: 'Geçti', count: config.deptStats?.passed ?? 0, icon: CheckCircle2,
                    base: 'bg-emerald-50/50 hover:bg-emerald-50 hover:border-emerald-200 text-emerald-700',
                    active: 'ring-2 ring-emerald-500 bg-emerald-50 border-emerald-200 shadow-sm',
                    status: 'Geçti',
                  },
                  {
                    label: 'Kaldı', count: config.deptStats?.failed ?? 0, icon: XCircle,
                    base: 'bg-red-50/50 hover:bg-red-50 hover:border-red-200 text-red-700',
                    active: 'ring-2 ring-red-500 bg-red-50 border-red-200 shadow-sm',
                    status: 'Kaldı',
                  },
                  {
                    label: 'Yenileme Gerekli', count: config.deptStats?.expired ?? 0, icon: AlertTriangle,
                    base: 'bg-sky-50/50 hover:bg-sky-50 hover:border-sky-200 text-sky-700',
                    active: 'ring-2 ring-sky-500 bg-sky-50 border-sky-200 shadow-sm',
                    status: 'Yenileme Gerekli',
                  },
                  {
                    label: 'Almadı', count: config.deptStats?.notTaken ?? 0, icon: HelpCircle,
                    base: 'bg-gray-50 hover:bg-gray-100 hover:border-gray-300 text-gray-700',
                    active: 'ring-2 ring-gray-600 bg-gray-100 border-gray-300 shadow-sm',
                    status: 'Almadı',
                  },
                ].map(({ label, count, icon: Icon, base, active, status }) => (
                  <button
                    key={label}
                    onClick={() => setModalStatusFilter(modalStatusFilter === status ? null : status)}
                    className={cn(
                      'flex items-center justify-between rounded-md p-2.5 border border-transparent transition-all cursor-pointer',
                      base,
                      modalStatusFilter === status && active
                    )}
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </div>
                    <span className="text-sm font-bold shrink-0 ml-2">{count}</span>
                  </button>
                ))}
              </div>

	{/* Geçti seçildiyse: Geçerli (Mor) / Geçersiz (Kahverengi) Butonları */}
              {modalStatusFilter === 'Geçti' && (
                <div className="flex items-center gap-2 pt-2 border-t border-border/60 animate-in fade-in">
                  <span className="text-xs font-semibold text-muted-foreground">Geçti Alt Durumu:</span>
                  <button
                    onClick={() => setModalStatusFilter('Geçerli')}
                    className="rounded-md bg-purple-100 border border-purple-300 px-3 py-1 text-xs font-bold text-purple-800 hover:bg-purple-200 transition-colors cursor-pointer"
                  >
                    Geçerli
                  </button>
                  <button
                    onClick={() => setModalStatusFilter('Geçersiz')}
                    className="rounded-md bg-amber-900/10 border border-amber-900/30 px-3 py-1 text-xs font-bold text-amber-900 hover:bg-amber-900/20 transition-colors cursor-pointer"
                  >
                    Geçersiz
                  </button>
                </div>
              )}


              <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                <span>
                  {modalStatusFilter ? (
                    <><b className="text-indigo-600">{modalStatusFilter}</b> filtresi aktif</>
                  ) : (
                    'Tüm durumlar gösteriliyor'
                  )}
                </span>
                <input
                type="text"
                value={personnelNameSearch}
                onChange={(e) => setPersonnelNameSearch(e.target.value)}
                placeholder="İsimle ara..."
                className="w-56 rounded-md border border-input bg-background px-2.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
              />
                <span>Toplam <b className="text-foreground">{filteredRows.length}</b> personel listeleniyor</span>
              </div>
            </div>

            {/* İçerik Tablosu (Kişilerin İsimleri) */}
            <div className="flex-1 overflow-y-auto p-6">
              {filteredRows.length === 0 ? (
                <div className="text-center py-16 text-sm text-muted-foreground">
                  Seçilen kriterlere uygun personel kaydı bulunamadı.
                </div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-semibold uppercase text-muted-foreground bg-muted/30">
                      <th className="py-3 px-4">Personel</th>
                      <th className="py-3 px-4">Bölüm / Takım</th>
                      <th className="py-3 px-4">Eğitim</th>
                      <th className="py-3 px-4">Sonuç</th>
                      <th className="py-3 px-4">Durum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredRows.map((row) => {
                      const res = getResultBadge(row.statusCategory);
                      const stat = getStatusLabel(row.statusCategory, row.validityEndDate);
                      return (
                        <tr key={`${row.personnelId}-${row.trainings}`} className="hover:bg-muted/30 transition-colors">
                          <td className="py-3.5 px-4 font-semibold text-foreground">
                            {row.personnelName}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground text-xs">
                            {row.departmentName} / {row.teamName}
                          </td>
                          <td className="py-3.5 px-4 text-card-foreground text-xs font-semibold">
                            {row.trainings}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={cn(
                              'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold border',
                              res === 'Geçti' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : 'bg-red-100 text-red-800 border-red-200'
                            )}>
                              {res}
                            </span>
                            {row.priorPassDate && res === 'Kaldı' && (
                              <div className="mt-1 flex items-center gap-1 text-[10px] text-emerald-700">
                                <CheckCheck className="h-3 w-3" />
                                {row.priorPassDate} <span className="text-muted-foreground">(artık geçersiz)</span>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={cn(
                              'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold border',
                              STATUS_STYLES[stat] ?? 'bg-gray-100 text-gray-800 border-gray-200'
                            )}>
                              {stat}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}

        {/* Alt Kısım */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-border bg-muted/30">
          {config.subDepartmentName ? (
            <button
              onClick={() => setModalConfig((prev: any) => ({ ...prev, subDepartmentName: null, title: config.departmentName! }))}
              className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
            >
              ← Alt Müdürlüklere Geri Dön
            </button>
          ) : <div />}
          <button
            onClick={onClose}
            className="rounded-lg bg-secondary px-4 py-2 text-xs font-semibold text-secondary-foreground hover:bg-secondary/80 transition-colors cursor-pointer"
          >
            Kapat
          </button>
        </div>

      </div>
    </div>
  );
}

function AccessDeniedView() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-8">
      <div className="max-w-md w-full text-center space-y-5">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-50 border-2 border-amber-200">
          <ShieldX className="h-10 w-10 text-amber-500" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-foreground">Erişim Kısıtlı</h2>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
//  Zaman Bazlı Eğitim Dağılımı (Yıl / Ay Filtreli Daire Grafik)
// ─────────────────────────────────────────────

const MONTH_FULL_LABELS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

function parseYearMonth(dateStr?: string): { year: number; month: number } | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

interface PeriodStats {
  Geçti: number;
  Kaldı: number;
  'Yenileme Gerekli': number;
  Almadı: number;
}

function computePeriodStats(rows: ResolvedRecord[]): PeriodStats {
  return {
    'Geçti':            rows.filter((r) => getResultBadge(r.statusCategory) === 'Geçti').length,
    'Kaldı':            rows.filter((r) => getResultBadge(r.statusCategory) === 'Kaldı').length,
    'Yenileme Gerekli': rows.filter((r) => getStatusLabel(r.statusCategory, r.validityEndDate) === 'Yenileme Gerekli').length,
    'Almadı':           rows.filter((r) => getStatusLabel(r.statusCategory, r.validityEndDate) === 'Almadı' || r.isFirstAttemptFail).length,
  };
}

function TrainingsOverTimeChart({
  allData,
  isLoading,
}: {
  allData: ResolvedRecord[];
  isLoading: boolean;
}) {
  const currentYear = new Date().getFullYear();
  const [chartYear, setChartYear] = useState<number>(currentYear);
  const [yearInput, setYearInput] = useState<string>(String(currentYear));
  const [chartMonth, setChartMonth] = useState<number | null>(null);

  const commitYearInput = useCallback((raw: string) => {
    const digitsOnly = raw.replace(/[^\d]/g, '').slice(0, 4);
    setYearInput(digitsOnly);
    if (digitsOnly.length === 4) {
      setChartYear(Number(digitsOnly));
      setChartMonth(null);
    }
  }, []);

  const handleYearBlur = useCallback(() => {
    if (yearInput.length !== 4) setYearInput(String(chartYear));
  }, [yearInput, chartYear]);

  const periodRows = useMemo(() => {
    return allData.filter((r) => {
      const ym = parseYearMonth(r.lastAttemptDate);
      if (!ym || ym.year !== chartYear) return false;
      if (chartMonth !== null && ym.month !== chartMonth) return false;
      return true;
    });
  }, [allData, chartYear, chartMonth]);

  const stats = useMemo(() => computePeriodStats(periodRows), [periodRows]);

  const pieChartData = useMemo(
    () => [
      { name: 'Geçti',            value: stats['Geçti'],            color: PIE_COLORS['Geçti']! },
      { name: 'Kaldı',            value: stats['Kaldı'],            color: PIE_COLORS['Kaldı']! },
      { name: 'Yenileme Gerekli', value: stats['Yenileme Gerekli'], color: PIE_COLORS['Süresi Doldu']! },
      { name: 'Almadı',           value: stats['Almadı'],           color: PIE_COLORS['Eğitim Almadı']! },
    ].filter((d) => d.value > 0),
    [stats]
  );

  const totalRecords = stats['Geçti'] + stats['Kaldı'] + stats['Yenileme Gerekli'] + stats['Almadı'];
  const successRate = totalRecords > 0 ? Math.round((stats['Geçti'] / totalRecords) * 100) : 0;

  return (
    <div className="rounded-lg border border-border bg-card p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-indigo-500" />
          <div>
            <h3 className="text-sm font-bold text-card-foreground uppercase tracking-wider">
              Zaman Bazlı Eğitim Dağılımı
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Seçilen yıl ve aya ait genel geçiş, kalış ve yenileme durumları
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={yearInput}
            onChange={(e) => commitYearInput(e.target.value)}
            onBlur={handleYearBlur}
            placeholder="Yıl"
            aria-label="Yıl"
            className="w-20 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-semibold text-foreground text-center focus:outline-none focus:ring-1 focus:ring-ring"
          />

          <select
            value={chartMonth ?? ''}
            onChange={(e) => setChartMonth(e.target.value === '' ? null : Number(e.target.value))}
            className="rounded-md border border-input bg-background px-3 py-1.5 text-xs font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer"
          >
            <option value="">Tüm Yıl</option>
            {MONTH_FULL_LABELS.map((label, idx) => (
              <option key={label} value={idx + 1}>{label}</option>
            ))}
          </select>

          {chartMonth !== null && (
            <button
              onClick={() => setChartMonth(null)}
              className="inline-flex items-center gap-1 rounded-md bg-muted px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted/70 transition-colors cursor-pointer"
            >
              <FilterX className="h-3.5 w-3.5" />
              Ay Filtresini Temizle
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <SkeletonChart />
      ) : totalRecords === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-14 text-center px-6">
          <Calendar className="h-10 w-10 text-muted-foreground/25" />
          <p className="text-sm font-medium text-muted-foreground">
            {chartMonth === null
              ? `${chartYear} yılına ait kayıt bulunamadı.`
              : `${MONTH_FULL_LABELS[chartMonth - 1]} ${chartYear} için kayıt bulunamadı.`}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-12 items-center">
          <div className="md:col-span-7 relative">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={pieChartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={68}
                  outerRadius={104}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {pieChartData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
                <Tooltip />
                <Legend iconType="circle" iconSize={8} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center -translate-y-4">
              <span className="text-2xl font-bold text-foreground">%{successRate}</span>
              <span className="text-[11px] text-muted-foreground">Başarı Oranı</span>
            </div>
          </div>

          <div className="md:col-span-5 space-y-2">
            <p className="text-xs text-muted-foreground">
              {chartMonth === null
                ? <>{chartYear} yılı için toplam <b className="text-foreground">{totalRecords}</b> kayıt.</>
                : <>{MONTH_FULL_LABELS[chartMonth - 1]} {chartYear} için toplam <b className="text-foreground">{totalRecords}</b> kayıt.</>}
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              <div className="rounded bg-emerald-50 text-emerald-700 p-2.5">
                <div className="text-[10px] text-muted-foreground">Geçti</div>
                <div className="text-base">{stats['Geçti']}</div>
              </div>
              <div className="rounded bg-red-50 text-red-700 p-2.5">
                <div className="text-[10px] text-muted-foreground">Kaldı</div>
                <div className="text-base">{stats['Kaldı']}</div>
              </div>
              <div className="rounded bg-sky-50 text-sky-700 p-2.5">
                <div className="text-[10px] text-muted-foreground">Yenileme Gerekli</div>
                <div className="text-base">{stats['Yenileme Gerekli']}</div>
              </div>
              <div className="rounded bg-gray-50 text-gray-700 p-2.5">
                <div className="text-[10px] text-muted-foreground">Almadı</div>
                <div className="text-base">{stats['Almadı']}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
//  Ana Dashboard Bileşeni
// ─────────────────────────────────────────────

export default function Dashboard() {
  const [showInactive, setShowInactive] = useState(false);
  const [accessLink, setAccessLink]     = useState('https://portal.karel.com.tr/ipc-egitim');
  const [isCopied, setIsCopied]         = useState(false);

  const [selectedTraining, setSelectedTraining]     = useState<string | null>(null);
  const [selectedStatus, setSelectedStatus]         = useState<string | null>(null);
  const [selectedDept, setSelectedDept]             = useState<string | null>(null);
  const [selectedDeptStatus, setSelectedDeptStatus] = useState<string | null>(null);
  const [sortColumn, setSortColumn]                 = useState<string>('Personel');
  const [sortAscending, setSortAscending]           = useState(true);

  // ── Modal State ──
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    trainingName?: string;
    departmentName?: string;
    subDepartmentName?: string;
    statusCategory?: string;
    deptStats?: { passed: number; failed: number; expired: number; notTaken: number };
    deptNode?: DepartmentHierarchyNode;
  }>({
    isOpen: false,
    title: '',
  });

  // ── API ──
  const {
    data: kpiCardsData = [],
    isLoading: isKpiLoading,
    error: kpiError,
  } = useGetTrainingKpisQuery({ includeInactive: showInactive });

  const {
    data: departmentChartData = [],
    isLoading: isChartLoading,
    error: chartError,
  } = useGetDepartmentBreakdownQuery({ includeInactive: showInactive });

  const {
    data: rawTableData = [],
    isLoading: isTableLoading,
  } = useGetGeneralTrainingsQuery(showInactive);

  const {
    data: activeTrainingsData = [],
    isLoading: isActiveTrainingsLoading,
  } = useGetActiveTrainingsQuery();
  const { data: announcementLog = [] } = useGetAnnouncementLogQuery();

  const isAccessDenied = useMemo(() => {
    const check = (err: unknown) =>
      err != null &&
      typeof err === 'object' &&
      'status' in err &&
      (err as { status: unknown }).status === 403;
    return check(kpiError) || check(chartError);
  }, [kpiError, chartError]);

  const pieData = useMemo<Array<{ name: string; value: number; color: string }>>(() => {
    if (!kpiCardsData.length) return [];
    const totals = kpiCardsData.reduce(
      (acc, k) => ({
        passed:   acc.passed   + k.passed,
        failed:   acc.failed   + k.failed,
        expired:  acc.expired  + k.expired,
        notTaken: acc.notTaken + k.notTaken,
      }),
      { passed: 0, failed: 0, expired: 0, notTaken: 0 }
    );
    return [
      { name: 'Geçti',         value: totals.passed,   color: PIE_COLORS['Geçti']! },
      { name: 'Kaldı',         value: totals.failed,   color: PIE_COLORS['Kaldı']! },
      { name: 'Süresi Doldu',  value: totals.expired,  color: PIE_COLORS['Süresi Doldu']! },
      { name: 'Eğitim Almadı', value: totals.notTaken, color: PIE_COLORS['Eğitim Almadı']! },
    ].filter((d) => d.value > 0);
  }, [kpiCardsData]);

  const summary: DashboardSummary = useMemo(() => {
    const tp = pieData.find(d => d.name === 'Geçti')?.value ?? 0;
    const tf = pieData.find(d => d.name === 'Kaldı')?.value ?? 0;
    const te = pieData.find(d => d.name === 'Süresi Doldu')?.value ?? 0;
    const tn = pieData.find(d => d.name === 'Eğitim Almadı')?.value ?? 0;
    const total = tp + tf + te + tn;
    return {
      totalPassed:   tp,
      totalFailed:   tf,
      totalExpired:  te,
      totalNotTaken: tn,
      overallRate: total > 0 ? Math.round((tp / total) * 100) : 0,
    };
  }, [pieData]);

  const resolvedData = useMemo(() => resolveTrainingRecords(rawTableData), [rawTableData]);

  const activeRecords = useMemo(
    () => rawTableData.filter((r) => showInactive || r.isActive),
    [rawTableData, showInactive]
  );

  const tableData = useMemo(() => {
    let result = [...activeRecords];
    if (selectedTraining) result = result.filter((r) => r.trainings === selectedTraining);
    if (selectedStatus) result = result.filter((r) => getStatusLabel(r.statusCategory) === selectedStatus);
    if (selectedDept) result = result.filter((r) => r.departmentName === selectedDept || r.teamName === selectedDept);

    return result.sort((a, b) => {
      let va = '', vb = '';
      switch (sortColumn) {
        case 'Eğitim':            va = a.trainings;                       vb = b.trainings;                       break;
        case 'Bölüm':             va = a.departmentName;                  vb = b.departmentName;                  break;
        case 'Takım':             va = a.teamName;                        vb = b.teamName;                        break;
        case 'Personel':          va = a.personnelName;                   vb = b.personnelName;                   break;
        case 'Son Deneme':        va = a.lastAttemptDate;                 vb = b.lastAttemptDate;                 break;
        case 'Sonuç':             va = getResultBadge(a.statusCategory);  vb = getResultBadge(b.statusCategory);  break;
        case 'Geçerlilik Bitişi': va = a.validityEndDate;                 vb = b.validityEndDate;                 break;
        case 'Yenileme Durumu':   va = getStatusLabel(a.statusCategory);  vb = getStatusLabel(b.statusCategory);  break;
      }
      const cmp = va.localeCompare(vb, 'tr');
      return sortAscending ? cmp : -cmp;
    });
  }, [activeRecords, selectedTraining, selectedStatus, selectedDept, sortColumn, sortAscending]);

  const handleCopyLink = useCallback(() => {
    navigator.clipboard.writeText(accessLink);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  }, [accessLink]);

  const handleSortToggle = useCallback((kolon: string) => {
    if (sortColumn === kolon) setSortAscending((p) => !p);
    else { setSortColumn(kolon); setSortAscending(true); }
  }, [sortColumn]);

  const handleDeptCardClick = useCallback((deptNode: DepartmentHierarchyNode) => {
    setSelectedDept(deptNode.name);
    
    const matchingRows = resolvedData.filter(r => {
      const rDept = (r.departmentName || '').toLocaleUpperCase('tr').trim();
      const rTeam = (r.teamName || '').toLocaleUpperCase('tr').trim();
      const target = deptNode.name.toLocaleUpperCase('tr').trim();
      return rDept === target || rTeam === target;
    });

    const passed = matchingRows.filter(r => getResultBadge(r.statusCategory) === 'Geçti').length;
    const failed = matchingRows.filter(r => getResultBadge(r.statusCategory) === 'Kaldı').length;
    const expired = matchingRows.filter(r => getStatusLabel(r.statusCategory, r.validityEndDate) === 'Yenileme Gerekli').length;
    const notTaken = matchingRows.filter(r => getStatusLabel(r.statusCategory, r.validityEndDate) === 'Almadı' || r.isFirstAttemptFail).length;

    setModalConfig({
      isOpen: true,
      title: deptNode.name,
      departmentName: deptNode.name,
      deptStats: { passed, failed, expired, notTaken },
      deptNode: deptNode,
    });
  }, [rawTableData]);

  const handleSubDeptClick = useCallback((subName: string) => {
    setSelectedDept(subName);

    let matchingRows: ResolvedRecord[];
    if (subName === UNASSIGNED_SUB) {
      const deptNode = modalConfig.deptNode!;
      const parentDept = deptNode.name.toLocaleUpperCase('tr').trim();
      const subNames = deptNode.subDepartments.map(s => s.name.toLocaleUpperCase('tr').trim());
      matchingRows = resolvedData.filter(r => {
        const rDept = (r.departmentName || '').toLocaleUpperCase('tr').trim();
        const rTeam = normalizeTeamName(r.teamName);
        const matchesParent = rDept === parentDept || rTeam === parentDept;
        const matchesAnySub = subNames.some(sn => rTeam === sn || rTeam.includes(sn));
        return matchesParent && !matchesAnySub;
      });
    } else {
      const parentDept = (modalConfig.departmentName || '').toLocaleUpperCase('tr').trim();
      matchingRows = resolvedData.filter(r => {
        const rTeam = normalizeTeamName(r.teamName);
        const rDept = (r.departmentName || '').toLocaleUpperCase('tr').trim();
        const target = subName.toLocaleUpperCase('tr').trim();
        return rDept === parentDept && (rTeam === target || rTeam.includes(target));
      });
    }

    const passed = matchingRows.filter(r => getResultBadge(r.statusCategory) === 'Geçti').length;
    const failed = matchingRows.filter(r => getResultBadge(r.statusCategory) === 'Kaldı').length;
    const expired = matchingRows.filter(r => getStatusLabel(r.statusCategory, r.validityEndDate) === 'Yenileme Gerekli').length;
    const notTaken = matchingRows.filter(r => getStatusLabel(r.statusCategory, r.validityEndDate) === 'Almadı' || r.isFirstAttemptFail).length;

    setModalConfig(prev => ({
      ...prev,
      subDepartmentName: subName,
      title: `${prev.departmentName} → ${subName === UNASSIGNED_SUB ? 'Direkt Bağlı / Tanımsız' : subName}`,
      deptStats: { passed, failed, expired, notTaken },
    }));
  }, [resolvedData, modalConfig.departmentName]);

  const handleFilterSelect = useCallback((training: string, status: string, itemStats: { passed: number; failed: number; expired: number; notTaken: number }) => {
    setSelectedTraining((prev) => {
      if (prev === training && selectedStatus === status) {
        setSelectedStatus(null);
        return null;
      }
      setSelectedStatus(status);
      return training;
    });

    setModalConfig({
      isOpen: true,
      title: `${training} — Personel Listesi`,
      trainingName: training,
      statusCategory: status,
      deptStats: itemStats,
    });
  }, [selectedStatus]);

  const isDataEmpty =
    !isKpiLoading &&
    !isChartLoading &&
    !isTableLoading &&
    !isActiveTrainingsLoading &&
    kpiCardsData.length === 0 &&
    departmentChartData.length === 0 &&
    activeTrainingsData.length === 0;

  if (isAccessDenied) return <AccessDeniedView />;

  return (
    <div className="space-y-6">

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">IPC Eğitim Kontrol Paneli</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Karel IPC sertifikalandırma ve personel yetkinlik durum analizleri
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-card p-4 shadow-sm">
        <label className="inline-flex cursor-pointer items-center gap-2.5 select-none">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
          />
          <span className="text-sm font-semibold text-foreground">Pasif personelleri göster</span>
        </label>
      </div>

      {/* ZAMAN BAZLI EĞİTİM DAĞILIMI (Yıl / Ay Filtreli) */}
      <TrainingsOverTimeChart allData={resolvedData} isLoading={isTableLoading} />

      {isDataEmpty ? (
        <EmptyDataView />
      ) : (<>

      {/* KPI KARTLARI */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isKpiLoading
          ? [0, 1, 2, 3].map((i) => <SkeletonKpiCard key={i} />)
          : kpiCardsData.map((item) => {
            const itemStats = { passed: item.passed, failed: item.failed, expired: item.expired, notTaken: item.notTaken };
            return (
              <div
                key={item.training}
                className="rounded-lg border border-border bg-card p-5 shadow-sm space-y-4"
              >
                <div className="flex items-start gap-2">
                  <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600 shrink-0">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-card-foreground leading-tight">
                    {item.training}
                  </h3>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                  {[
                    {
                      label: 'Geçti', count: item.passed, icon: CheckCircle2,
                      base: 'bg-emerald-50/50 hover:bg-emerald-50 hover:border-emerald-200 text-emerald-700',
                      active: 'ring-2 ring-emerald-500 bg-emerald-50 border-emerald-200 shadow-sm',
                      status: 'Geçti',
                    },
                    {
                      label: 'Kaldı', count: item.failed, icon: XCircle,
                      base: 'bg-red-50/50 hover:bg-red-50 hover:border-red-200 text-red-700',
                      active: 'ring-2 ring-red-500 bg-red-50 border-red-200 shadow-sm',
                      status: 'Kaldı',
                    },
                    {
                      label: 'Süresi Dolan', count: item.expired, icon: AlertTriangle,
                      base: 'bg-sky-50/50 hover:bg-sky-50 hover:border-sky-200 text-sky-700',
                      active: 'ring-2 ring-sky-500 bg-sky-50 border-sky-200 shadow-sm',
                      status: 'Yenileme Gerekli',
                    },
                    {
                      label: 'Almadı', count: item.notTaken, icon: HelpCircle,
                      base: 'bg-gray-50 hover:bg-gray-100 hover:border-gray-300 text-gray-700',
                      active: 'ring-2 ring-gray-600 bg-gray-100 border-gray-300 shadow-sm',
                      status: 'Almadı',
                    },
                  ].map(({ label, count, icon: Icon, base, active, status }) => (
                    <button
                      key={label}
                      onClick={() => handleFilterSelect(item.training, status, itemStats)}
                      className={cn(
                        'flex items-center justify-between rounded-md p-2.5 border border-transparent transition-all cursor-pointer',
                        base,
                        selectedTraining === item.training && selectedStatus === status && active
                      )}
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </div>
                      <span className="text-sm font-bold shrink-0 ml-1">{count}</span>
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5 pt-2 border-t border-border/60">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-muted-foreground">Başarı Oranı</span>
                    <span className="text-indigo-600 font-bold">% {item.completionRate}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                      style={{ width: `${item.completionRate}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
      </div>

      {/* GRAFİKLER */}
      <div className="grid gap-6 md:grid-cols-12">
        <div className="md:col-span-5 rounded-lg border border-border bg-card p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-indigo-500" />
            <h3 className="text-sm font-bold text-card-foreground uppercase tracking-wider">
              Genel Sertifikasyon Dağılımı
            </h3>
          </div>

          {isKpiLoading ? (
            <SkeletonChart />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={88}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {pieData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
                <Tooltip />
                <Legend iconType="circle" iconSize={8} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="md:col-span-7 rounded-lg border border-border bg-card p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-indigo-500" />
            <h3 className="text-sm font-bold text-card-foreground uppercase tracking-wider">
              Bölüm Bazlı Sertifikasyon Oranları (%)
            </h3>
          </div>

          {isChartLoading ? (
            <SkeletonChart />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={departmentChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 11 }} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0]!.payload as (typeof departmentChartData)[number];
                    return (
                      <div className="rounded-md border border-border bg-card px-3 py-2 shadow-md text-xs space-y-0.5">
                        <p className="font-semibold text-foreground">{item.fullName}</p>
                        <p className="text-muted-foreground">
                          Oran: <span className="font-semibold text-foreground">%{item.rate}</span>
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="rate" radius={[4, 4, 0, 0]} maxBarSize={45}>
                  {departmentChartData.map((_, i) => (
                    <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* BÖLÜM BAZLI ANA KARTLAR */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-indigo-500" />
          <h3 className="text-sm font-bold text-card-foreground uppercase tracking-wider">
            Organizasyonel Hiyerarşi ve Müdürlükler
          </h3>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DEPARTMENT_HIERARCHY.map((dept) => {
            const deptRows = resolvedData.filter(r => {
              const rDept = (r.departmentName || '').toLocaleUpperCase('tr').trim();
              const rTeam = (r.teamName || '').toLocaleUpperCase('tr').trim();
              const target = dept.name.toLocaleUpperCase('tr').trim();
              return rDept === target || rTeam === target;
            });
            const dPassed = deptRows.filter(r => getResultBadge(r.statusCategory) === 'Geçti').length;
            const dFailed = deptRows.filter(r => getResultBadge(r.statusCategory) === 'Kaldı').length;
            const dExpired = deptRows.filter(r => getStatusLabel(r.statusCategory, r.validityEndDate) === 'Yenileme Gerekli').length;
            const dNotTaken = deptRows.filter(r => getStatusLabel(r.statusCategory, r.validityEndDate) === 'Almadı' || r.isFirstAttemptFail).length;
            const dTotal = new Set(deptRows.map(r => r.personnelId)).size;
            const dAttempted = dPassed + dFailed;
            const dRate = dAttempted > 0 ? Math.round((dPassed / dAttempted) * 100) : 0;

            return (
              <div
                key={dept.code}
                onClick={() => handleDeptCardClick(dept)}
                className="rounded-lg border bg-card p-5 shadow-sm space-y-4 cursor-pointer hover:border-indigo-500 hover:shadow-md transition-all flex flex-col justify-between border-border"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-card-foreground leading-snug">{dept.name}</h4>
                    <span className="text-xs text-muted-foreground mt-1 block">Direktörlük Seviyesi</span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center text-xs font-semibold pt-1">
                  <div className="rounded bg-emerald-50 text-emerald-700 p-2">
                    <div className="text-[10px] text-muted-foreground">Geçti</div>
                    <div>{dPassed}</div>
                  </div>
                  <div className="rounded bg-red-50 text-red-700 p-2">
                    <div className="text-[10px] text-muted-foreground">Kaldı</div>
                    <div>{dFailed}</div>
                  </div>
                  <div className="rounded bg-sky-50 text-sky-700 p-2">
                    <div className="text-[10px] text-muted-foreground">Yenileme</div>
                    <div>{dExpired}</div>
                  </div>
                  <div className="rounded bg-gray-50 text-gray-700 p-2">
                    <div className="text-[10px] text-muted-foreground">Almadı</div>
                    <div>{dNotTaken}</div>
                  </div>
                </div>

                <div className="pt-2 border-t border-border/60 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-4">
                    <span className="text-muted-foreground">Toplam Personel: <b className="text-foreground">{dTotal}</b></span>
                    <span className="text-muted-foreground">Genel Başarı: <b className="text-indigo-600">% {dRate}</b></span>
                  </div>
                  <span className="text-indigo-600 font-bold flex items-center gap-1">İncele <ChevronRight className="h-3 w-3" /></span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* AKTİF EĞİTİMLER */}
      <ActiveTrainingsCard data={activeTrainingsData} isLoading={isActiveTrainingsLoading} />

      {/* TABLO */}
      <div className="rounded-lg border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-6 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <Users className="h-5 w-5 text-muted-foreground" />
            <h3 className="text-base font-semibold text-card-foreground">Detaylı Eğitim Raporu</h3>
          </div>

          <button
            onClick={() => exportCsv(tableData)}
            disabled={tableData.length === 0 || isTableLoading}
            className="inline-flex items-center gap-2 rounded-md bg-gray-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-gray-800 transition-all cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Excel'e Aktar
          </button>
        </div>

        <div className="overflow-x-auto">
          {isTableLoading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              <span className="text-sm"> Rapor yükleniyor...</span>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 select-none">
                  {TABLE_COLUMNS.map((kolon) => (
                    <th
                      key={kolon}
                      onClick={() => handleSortToggle(kolon)}
                      className="cursor-pointer whitespace-nowrap px-6 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                    >
                      <span className="inline-flex items-center gap-1">
                        {kolon}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tableData.map((satir, idx) => {
                  const result      = getResultBadge(satir.statusCategory);
                  getStatusLabel(satir.statusCategory, satir.validityEndDate)
                  return (
                    <tr key={`${satir.personnelId}-${satir.trainings}-${idx}`} className="hover:bg-muted/50 transition-colors">
                      <td className="whitespace-nowrap px-6 py-4 font-semibold text-card-foreground">{satir.trainings}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-muted-foreground">{satir.departmentName}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-muted-foreground">{satir.teamName}</td>
                      <td className="whitespace-nowrap px-6 py-4 font-medium text-card-foreground">{satir.personnelName}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-muted-foreground">{satir.lastAttemptDate}</td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold border', result === 'Geçti' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : 'bg-red-100 text-red-800 border-red-200')}>
                          {result}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-muted-foreground">{satir.validityEndDate}</td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold border', STATUS_STYLES[getStatusLabel(satir.statusCategory, satir.validityEndDate)] ?? 'bg-gray-100 text-gray-800 border-gray-200')}>
                          {getStatusLabel(satir.statusCategory, satir.validityEndDate)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
      </>)}

      <TrainingDetailModal
        config={modalConfig}
        onClose={() => setModalConfig({ isOpen: false, title: '' })}
        allData={resolvedData}
        onSelectSubDept={handleSubDeptClick}
        setModalConfig={setModalConfig}
      />

    </div>
  );
}