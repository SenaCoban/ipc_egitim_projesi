/**
 * ============================================================
 *  Karel IPC Eğitim Portalı — Eğitim Alması Gerekenler Sayfası
 *
 *  İŞ KURALLARI:
 *  1. Bir personelin aynı eğitim için birden fazla kaydı varsa
 *     tabloda SADECE en son deneme gösterilir. (API'den tekilleştirilmiş olarak gelir)
 *  2. Durum rozetleri:
 *     - Geçti (yeşil), İlk kez girdi - kaldı / Tekrar girdi - kaldı (kırmızı),
 *       Yenileme Gerekli (mavi), Almadı (gri)
 *  3. Geçerlilik Bitiş tarihi yalnızca "Geçti" durumunda yazılır.
 *  4. Pasif personeller varsayılan olarak gizlidir.
 *  5. Arama büyük/küçük harf duyarsızdır.
 * ============================================================
 */

import { useState, useMemo, useCallback } from 'react';
import {
  Search,
  Eye,
  Info,
  Building2,
  ChevronDown,
  ChevronUp,
  Users,
  CheckCircle,
  XCircle,
  RefreshCw,
  CircleDashed,
  AlertCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useGetRequiredTrainingsQuery, TrainingApiRecord } from '@/services/trainingApi';
import { useGetDepartmentsQuery } from '@/services/departmentApi';

// ─────────────────────────────────────────────
//  Sayfa İçi Tip Tanımları
// ─────────────────────────────────────────────

type TrainingRecord = TrainingApiRecord;

type SummaryCategory = 'gecti' | 'kaldi' | 'yenilemeGerekli' | 'almadi';

// ─────────────────────────────────────────────
//  Departman Kart Yapılandırması
// ─────────────────────────────────────────────

interface DepartmentCard {
  id: string;
  title: string;
  matchKeyword: string;
  teams: string;
  accentColor: string;
  iconBgColor: string;
}

const DEPARTMENT_CARDS: readonly DepartmentCard[] = [
  {
    id: 'bakim-otomotik',
    title: 'Bakım ve Otomatik Dizgi Üretim Grup Müdürlüğü',
    matchKeyword: 'OTOMATİK DİZGİ',
    teams: 'Takımlar: Bakım, SMD Dizgi, THT Dizgi, Reflow',
    accentColor: 'border-l-blue-500',
    iconBgColor: 'bg-blue-50 text-blue-600',
  },
  {
    id: 'ozel-elektronik',
    title: 'Özel Elektronik Üretim Direktörlüğü',
    matchKeyword: 'ÖZEL ELEKTRONİK',
    teams: 'Takımlar: El Lehim, Montaj, Kablo, Prototip',
    accentColor: 'border-l-emerald-500',
    iconBgColor: 'bg-emerald-50 text-emerald-600',
  },
  {
    id: 'kalite-surdurulebilirlik',
    title: 'Kalite ve Sürdürülebilirlik Direktörlüğü',
    matchKeyword: 'SÜRDÜRÜLEBİLİRLİK',
    teams: 'Takımlar: Giriş Kalite, Proses Kalite, Son Kontrol',
    accentColor: 'border-l-amber-500',
    iconBgColor: 'bg-amber-50 text-amber-600',
  },
  {
    id: 'seri-elektronik',
    title: 'Seri Elektronik Üretim Direktörlüğü',
    matchKeyword: 'SERİ ELEKTRONİK',
    teams: 'Takımlar: Montaj, Test, Kaplama, Paketleme',
    accentColor: 'border-l-violet-500',
    iconBgColor: 'bg-violet-50 text-violet-600',
  },
] as const;

// ─────────────────────────────────────────────
//  Durum Rozeti (Badge)
// ─────────────────────────────────────────────

const STATUS_BADGE_STYLES: Record<string, string> = {
  'Geçti':                  'bg-green-100 text-green-800',
  'Kaldı':                  'bg-red-100 text-red-800',
  'İlk kez girdi - kaldı': 'bg-red-100 text-red-800',
  'Tekrar girdi - kaldı':  'bg-red-100 text-red-800',
  'Yenileme Gerekli':      'bg-blue-100 text-blue-800',
  'Almadı':                'bg-gray-100 text-gray-800',
};

function StatusBadge({ status }: { status: string }) {
  const style = STATUS_BADGE_STYLES[status] || 'bg-gray-100 text-gray-800';
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold',
        style
      )}
    >
      {status}
    </span>
  );
}

// ─────────────────────────────────────────────
//  Renk Lejantı Bileşeni
// ─────────────────────────────────────────────

function ColorLegend() {
  const legends = [
    { color: 'bg-green-400', label: 'Geçti' },
    { color: 'bg-red-400', label: 'Kaldı' },
    { color: 'bg-blue-400', label: 'Yenileme Gerekli' },
    { color: 'bg-gray-400', label: 'Almadı' },
  ] as const;

  return (
    <div className="flex flex-wrap items-center gap-4">
      {legends.map((l) => (
        <div key={l.label} className="flex items-center gap-1.5">
          <span className={cn('inline-block h-3 w-3 rounded-full', l.color)} />
          <span className="text-xs font-medium text-muted-foreground">{l.label}</span>
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────
//  Toplu Görünüm Özet Kartı
// ─────────────────────────────────────────────

interface SummaryData {
  total: number;
  passed: number;
  failed: number;
  expired: number;
  notTaken: number;
}

function calculateSummary(rows: TrainingRecord[]): SummaryData {
  const summary: SummaryData = { total: rows.length, passed: 0, failed: 0, expired: 0, notTaken: 0 };

  for (const row of rows) {
    const s = row.status;
    if (s === 'Geçti') {
      summary.passed++;
    } else if (s.includes('kaldı') || s === 'Kaldı') {
      summary.failed++;
    } else if (s === 'Yenileme Gerekli' || s === 'Yenilemedi') {
      summary.expired++;
    } else {
      summary.notTaken++;
    }
  }

  return summary;
}

function calculatePercentage(amount: number, total: number): string {
  if (total === 0) return '0';
  return ((amount / total) * 100).toFixed(0);
}

interface SummaryCardProps {
  summary: SummaryData;
}

function SummaryCard({ summary }: SummaryCardProps) {
  const cards: Array<{
    category: SummaryCategory;
    label: string;
    value: number;
    icon: React.ComponentType<{ className?: string }>;
    color: string;
    bgColor: string;
  }> = [
    {
      category: 'gecti', label: 'Geçti', value: summary.passed,
      icon: CheckCircle, color: 'text-green-600', bgColor: 'bg-green-50',
    },
    {
      category: 'kaldi', label: 'Kaldı', value: summary.failed,
      icon: XCircle, color: 'text-red-600', bgColor: 'bg-red-50',
    },
    {
      category: 'yenilemeGerekli', label: 'Yenileme Gerekli', value: summary.expired,
      icon: RefreshCw, color: 'text-blue-600', bgColor: 'bg-blue-50',
    },
    {
      category: 'almadi', label: 'Almadı', value: summary.notTaken,
      icon: CircleDashed, color: 'text-gray-500', bgColor: 'bg-gray-50',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {cards.map((c) => (
        <div
          key={c.category}
          className={cn('rounded-lg border border-border p-4', c.bgColor)}
        >
          <div className="flex items-center gap-2">
            <c.icon className={cn('h-4 w-4', c.color)} />
            <span className="text-xs font-medium text-muted-foreground">{c.label}</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className={cn('text-2xl font-bold', c.color)}>
              {c.value}
            </span>
            <span className="text-sm text-muted-foreground">
              ({calculatePercentage(c.value, summary.total)}%)
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────
//  Departman Kartı Bileşeni
// ─────────────────────────────────────────────

interface DepartmentCardProps {
  card: DepartmentCard;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onView: () => void;
  isActive: boolean;
}

function DepartmentCardComponent({
  card,
  searchQuery,
  onSearchChange,
  onView,
  isActive,
}: DepartmentCardProps) {
  return (
    <div
      className={cn(
        'group rounded-lg border border-border bg-card shadow-sm',
        'border-l-4 transition-all duration-200',
        'hover:shadow-md',
        card.accentColor,
        isActive && 'ring-2 ring-primary/30 shadow-md'
      )}
    >
      <div className="p-5">
        <div className="flex items-start gap-3">
          <div className={cn('rounded-lg p-2.5 shrink-0', card.iconBgColor)}>
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-card-foreground leading-snug">
              {card.title}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {card.teams}
            </p>
          </div>
        </div>

        {/* Arama inputu */}
        <div className="mt-4 relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Takım veya personel ara (boş bırakılabilir)"
            className={cn(
              'w-full rounded-md border border-input bg-background py-2 pl-9 pr-3',
              'text-sm placeholder:text-muted-foreground',
              'focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent',
              'transition-colors'
            )}
          />
        </div>

        {/* Görüntüle butonu */}
        <button
          onClick={onView}
          className={cn(
            'mt-3 flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5',
            'bg-indigo-600 text-white text-sm font-medium',
            'hover:bg-indigo-700 active:bg-indigo-800',
            'focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2',
            'transition-colors duration-150'
          )}
        >
          <Eye className="h-4 w-4" />
          Görüntüle
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
//  Tablo Kolon Başlıkları
// ─────────────────────────────────────────────

const TABLE_COLUMNS = [
  'Personel',
  'Ünvan',
  'Bölüm',
  'Takım',
  'Eğitim(ler)',
  'Durum',
  'Son Tarih',
  'Geçerlilik Bitiş',
] as const;

// ─────────────────────────────────────────────
//  Ana Sayfa Bileşeni
// ─────────────────────────────────────────────

export default function RequiredTrainings() {
  // ── RTK Query İstek Kancası ──
  const [showInactive, setShowInactive] = useState(false);
  const { data: rawData = [], isLoading, isError } = useGetRequiredTrainingsQuery(showInactive);
  const { data: departmentsFromApi = [] } = useGetDepartmentsQuery();

  // ── State'ler ──
  const [searchQueries, setSearchQueries] = useState<Record<string, string>>({});
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null);
  const [sortColumn, setSortColumn] = useState<typeof TABLE_COLUMNS[number]>('Personel');
  const [sortAscending, setSortAscending] = useState(true);


  const resolveRealTitle = useCallback((card: DepartmentCard): string => {
    const match = departmentsFromApi.find((d) =>
      d.name.toUpperCase().includes(card.matchKeyword.toUpperCase())
    );
    return match?.name ?? card.title;
  }, [departmentsFromApi]);

  // ── Seçili departmanın başlığını bul ──
  const selectedCard = DEPARTMENT_CARDS.find((k) => k.id === selectedDepartment);
  const selectedTitle = selectedCard ? resolveRealTitle(selectedCard) : undefined;

  // ── Veriyi iş kurallarına göre işle ve filtrele ──
  const tableData = useMemo<TrainingRecord[]>(() => {
    if (!selectedDepartment) return [];

    const departmentRecords = rawData.filter((s) => s.departmentName === selectedTitle);
    const searchQuery = (searchQueries[selectedDepartment] ?? '').toLowerCase().trim();

    let processed = [...departmentRecords];

    // 1. Pasif personel filtresi
    if (!showInactive) {
      processed = processed.filter((s) => s.isActive);
    }

    // 2. Arama filtresi — büyük/küçük harf duyarsız, karma arama
    if (searchQuery) {
      processed = processed.filter(
        (s) =>
          s.personnelName.toLowerCase().includes(searchQuery) ||
          s.departmentName.toLowerCase().includes(searchQuery) ||
          s.teamName.toLowerCase().includes(searchQuery)
      );
    }

    // 3. Sıralama
    return [...processed].sort((a, b) => {
      let valA = '';
      let valB = '';

      switch (sortColumn) {
        case 'Personel':        valA = a.personnelName;     valB = b.personnelName;     break;
        case 'Ünvan':           valA = a.title;             valB = b.title;             break;
        case 'Bölüm':          valA = a.departmentName;    valB = b.departmentName;    break;
        case 'Takım':          valA = a.teamName;          valB = b.teamName;          break;
        case 'Eğitim(ler)':    valA = a.trainings;         valB = b.trainings;         break;
        case 'Durum':           valA = a.status;            valB = b.status;            break;
        case 'Son Tarih':       valA = a.lastAttemptDate;   valB = b.lastAttemptDate;   break;
        case 'Geçerlilik Bitiş': valA = a.validityEndDate;   valB = b.validityEndDate;   break;
      }

      const cmp = valA.localeCompare(valB, 'tr');
      return sortAscending ? cmp : -cmp;
    });
  }, [rawData, selectedDepartment, selectedTitle, searchQueries, showInactive, sortColumn, sortAscending]);

  // ── Özet hesaplama ──
  const summary = useMemo(() => calculateSummary(tableData), [tableData]);

  // ── Kolon sıralama toggle ──
  const handleSortToggle = useCallback((column: typeof TABLE_COLUMNS[number]) => {
    if (sortColumn === column) {
      setSortAscending((prev) => !prev);
    } else {
      setSortColumn(column);
      setSortAscending(true);
    }
  }, [sortColumn]);

  // ── Kart arama değişikliği ──
  const handleSearchChange = useCallback((cardId: string, value: string) => {
    setSearchQueries((prev) => ({ ...prev, [cardId]: value }));
  }, []);

  // ── Kart "Görüntüle" tıklaması ──
  const handleView = useCallback((cardId: string) => {
    setSelectedDepartment(cardId);
  }, []);

  // ── Yükleniyor Ekranı (Spinner) ──
  if (isLoading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
        <p className="text-sm font-medium text-muted-foreground animate-pulse">
          Departman eğitim kayıtları sunucudan çekiliyor, lütfen bekleyiniz...
        </p>
      </div>
    );
  }

  // ── Hata Ekranı (Error Alert Card) ──
  if (isError) {
    return (
      <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-6 flex flex-col items-center text-center gap-3">
        <AlertCircle className="h-10 w-10 text-destructive" />
        <div>
          <h4 className="text-base font-semibold text-destructive">Bağlantı Hatası</h4>
          <p className="mt-1 text-sm text-muted-foreground">
            Eğitim alması gerekenler listesi yüklenirken bir sorun oluştu. Lütfen bağlantınızı kontrol edip tekrar deneyiniz.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ══════════════════════════════════════════
          SAYFA BAŞLIĞI
         ══════════════════════════════════════════ */}
      <div>
        <h2 className="text-2xl font-bold text-foreground">
          Eğitim Alması Gerekenler
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Departman bazlı eğitim alması gereken personel listesi
        </p>
      </div>

      {/* ══════════════════════════════════════════
          ÜST ALAN: Checkbox (sol) + Lejant (sağ)
         ══════════════════════════════════════════ */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Sol: Pasif personel checkbox'ı */}
        <label className="inline-flex cursor-pointer items-center gap-2.5 select-none">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
          />
          <span className="text-sm font-medium text-foreground">
            Pasif personelleri göster
          </span>
        </label>

        {/* Sağ: Renk lejantı */}
        <ColorLegend />
      </div>

      {/* ══════════════════════════════════════════
          BİLGİ NOTU
         ══════════════════════════════════════════ */}
      <div className="flex items-start gap-2 rounded-md border border-blue-200 bg-blue-50 px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
        <p className="text-sm text-blue-700">
          4 ana bölüm aşağıda listelenmiştir. İlgili bölümün kartındaki
          &quot;Görüntüle&quot; butonuna tıklayarak personel detaylarını görebilirsiniz.
          Arama alanına bölüm, takım veya personel adı yazabilirsiniz.
        </p>
      </div>

      {/* ══════════════════════════════════════════
          DEPARTMAN KARTLARI (2×2 Grid)
         ══════════════════════════════════════════ */}
      <div className="grid gap-4 sm:grid-cols-2">
        {DEPARTMENT_CARDS.map((card) => (
          <DepartmentCardComponent
            key={card.id}
            card={{ ...card, title: resolveRealTitle(card) }}
            searchQuery={searchQueries[card.id] ?? ''}
            onSearchChange={(value) => handleSearchChange(card.id, value)}
            onView={() => handleView(card.id)}
            isActive={selectedDepartment === card.id}
          />
        ))}
      </div>

      {/* ══════════════════════════════════════════
          TOPLU GÖRÜNÜM ÖZET KARTI (Tablonun hemen üstünde)
         ══════════════════════════════════════════ */}
      {selectedDepartment && tableData.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">
            Toplu Görünüm — {selectedTitle}
          </h3>
          <SummaryCard summary={summary} />
        </div>
      )}

      {/* ══════════════════════════════════════════
          SONUÇ TABLOSU
         ══════════════════════════════════════════ */}
      <div className="rounded-lg border border-border bg-card shadow-sm">
        {/* Tablo başlığı */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-muted-foreground" />
            <h3 className="text-base font-semibold text-card-foreground">
              {selectedTitle
                ? `Sonuçlar — ${selectedTitle}`
                : 'Sonuçlar'}
            </h3>
          </div>
          {selectedDepartment && (
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
              {tableData.length} personel gösteriliyor
            </span>
          )}
        </div>

        {/* Tablo */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            {/* Kolon başlıkları — tıklanarak sıralanabilir */}
            <thead>
              <tr className="border-b border-border bg-muted/50">
                {TABLE_COLUMNS.map((kolon) => (
                  <th
                    key={kolon}
                    onClick={() => handleSortToggle(kolon)}
                    className="cursor-pointer select-none whitespace-nowrap px-6 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <span className="inline-flex items-center gap-1">
                      {kolon}
                      {sortColumn === kolon && (
                        sortAscending
                          ? <ChevronUp className="h-3 w-3" />
                          : <ChevronDown className="h-3 w-3" />
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>

            {/* Tablo gövdesi */}
            <tbody className="divide-y divide-border">
              {!selectedDepartment ? (
                /* Henüz departman seçilmedi */
                <tr>
                  <td colSpan={TABLE_COLUMNS.length} className="px-6 py-16 text-center">
                    <Search className="mx-auto h-10 w-10 text-muted-foreground/30" />
                    <p className="mt-3 text-sm font-medium text-muted-foreground">
                      Sonuçları görmek için yukarıdan bir bölüm seçin
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground/70">
                      Bir departman kartındaki &quot;Görüntüle&quot; butonuna tıklayın
                    </p>
                  </td>
                </tr>
              ) : tableData.length === 0 ? (
                /* Departman seçili ama sonuç yok */
                <tr>
                  <td colSpan={TABLE_COLUMNS.length} className="px-6 py-16 text-center">
                    <Users className="mx-auto h-10 w-10 text-muted-foreground/30" />
                    <p className="mt-3 text-sm font-medium text-muted-foreground">
                      Aramanızla eşleşen personel bulunamadı
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground/70">
                      Farklı bir arama terimi deneyin veya &quot;Pasif personelleri göster&quot; seçeneğini açın
                    </p>
                  </td>
                </tr>
              ) : (
                /* Sonuç satırları */
                tableData.map((satir) => (
                  <tr
                    key={`${satir.personnelId}-${satir.trainings}`}
                    className={cn(
                      'hover:bg-muted/50 transition-colors',
                      !satir.isActive && 'opacity-60'
                    )}
                  >
                    <td className="whitespace-nowrap px-6 py-4 font-medium text-card-foreground">
                      <div className="flex items-center gap-2">
                        {satir.personnelName}
                        {!satir.isActive && (
                          <span className="rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-gray-500">
                            Pasif
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-muted-foreground">
                      {satir.title}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-muted-foreground">
                      {satir.departmentName}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-muted-foreground">
                      {satir.teamName}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-muted-foreground">
                      {satir.trainings}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <StatusBadge status={satir.status} />
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-muted-foreground">
                      {satir.lastAttemptDate}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-muted-foreground">
                      {satir.validityEndDate}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
