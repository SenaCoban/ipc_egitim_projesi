/**
 * ============================================================
 *  Karel IPC Eğitim Portalı — Eğitim Sonuçları Arşivi
 *
 *  Veri kaynakları:
 *    GET  /api/v1/training-histories                            — tüm denemeler
 *    GET  /api/v1/reports/certificates/{history_id}/download   — sertifika (blob)
 * ============================================================
 */

import { useState, useCallback, useMemo } from 'react';
import {
  ChevronDown,
  ChevronRight,
  History,
  Download,
  RefreshCw,
  CheckCircle2,
  XCircle,
  X,
  BadgeCheck,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  useGetTrainingHistoriesQuery,
  useDownloadCertificateMutation,
  type TrainingHistoryRecord,
} from '@/services/archiveApi';

// ─────────────────────────────────────────────
//  TypeScript Interfaces (UI display types)
// ─────────────────────────────────────────────

type TrainingResult = 'Geçti' | 'Kaldı' | 'Yenileme Gerekli';
type InkaSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface TrainingAttempt {
  id: string;
  date: string;
  result: TrainingResult;
  score: number | null;
  attemptNumber: number;
}

interface PersonnelTrainingRecord {
  trainingId: string;
  trainingName: string;
  status: TrainingResult;
  score: number | null;
  lastAttemptDate: string;
  attemptCount: number;
  validityEndDate: string | null;
  /** Geçerli sertifikanın history_id'si — GET /reports/certificates/{id}/download için */
  successHistoryId: string | null;
  attempts: TrainingAttempt[];
}

interface Personnel {
  id: string;
  name: string;
  title: string;
  department: string;
  team: string;
  trainings: PersonnelTrainingRecord[];
}

// ─────────────────────────────────────────────
//  Tarih Yardımcıları
// ─────────────────────────────────────────────

function parseDateValue(dateStr: string): number {
  if (!dateStr) return 0;
  const dot = dateStr.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
if (dot && dot[1] && dot[2] && dot[3]) return new Date(+dot[3], +dot[2] - 1, +dot[1]).getTime();
  const ts = Date.parse(dateStr);
  return isNaN(ts) ? 0 : ts;
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '—';
  if (/^\d{2}\.\d{2}\.\d{4}/.test(dateStr)) return dateStr.slice(0, 10);
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

// ─────────────────────────────────────────────
//  Flat Liste → Personel Başlıklı Hiyerarşi
// ─────────────────────────────────────────────

function groupByPersonnel(records: TrainingHistoryRecord[]): Personnel[] {
  const personTrainings = new Map<string, Map<string, PersonnelTrainingRecord>>();
  const personInfo      = new Map<string, Omit<Personnel, 'id' | 'trainings'>>();

  for (const rec of records) {
    const pId = rec.personnelId;

    if (!personInfo.has(pId)) {
      personInfo.set(pId, {
        name:       rec.personnelName,
        title:      rec.title,
        department: rec.department,
        team:       rec.team,
      });
    }

    if (!personTrainings.has(pId)) personTrainings.set(pId, new Map());

    const tMap    = personTrainings.get(pId)!;
    const tKey    = rec.trainingName;
    const attempt: TrainingAttempt = {
      id:     rec.historyId,
      date:   formatDate(rec.attemptDate),
      result: rec.result,
      score:  rec.score,
      attemptNumber: rec.attemptNumber,
    };

    if (!tMap.has(tKey)) {
      tMap.set(tKey, {
        trainingId:       tKey,
        trainingName:     rec.trainingName,
        status:           rec.result,
        score:            rec.score,
        lastAttemptDate:  formatDate(rec.attemptDate),
        attemptCount:     1,
        validityEndDate:  rec.result === 'Geçti' ? rec.validityEndDate : null,
        successHistoryId: rec.result === 'Geçti' ? rec.historyId : null,
        attempts:         [attempt],
      });
    } else {
      const tr = tMap.get(tKey)!;
      tr.attempts.push(attempt);
      tr.attemptCount++;
      if (rec.result === 'Geçti') {
        tr.successHistoryId = rec.historyId;
        tr.validityEndDate  = rec.validityEndDate;
      }
    }
  }

  return Array.from(personTrainings.entries()).map(([pId, tMap]) => {
    const info = personInfo.get(pId)!;

    const trainings = Array.from(tMap.values()).map((t) => {
      // Kronolojik sırala
      t.attempts.sort((a, b) => parseDateValue(a.date) - parseDateValue(b.date));
      // En son deneme geçerli durumu belirler
      const latest = t.attempts[t.attempts.length - 1];
      if (latest) {
        t.status          = latest.result;
        t.score           = latest.score;
        t.lastAttemptDate = latest.date;
      }
      // İş Kuralı: "Kaldı" durumunda geçerlilik tarihi ve sertifika ID'si gösterilmez
      if (t.status === 'Kaldı') {
        t.validityEndDate  = null;
        t.successHistoryId = null;
      }
      return t;
    });

    return { id: pId, ...info, trainings };
  });
}

// ─────────────────────────────────────────────
//  INKA Mock Senkronizasyon Fonksiyonu
// ─────────────────────────────────────────────

async function syncWithInka(personnelId: string, trainingId: string): Promise<void> {
  console.info(`[INKA] Sync başlatılıyor — personnelId: ${personnelId}, trainingId: ${trainingId}`);
  await new Promise<void>((resolve) => setTimeout(resolve, 1500));
  if (Math.random() < 0.15) throw new Error('INKA bağlantı hatası');
  console.info(`[INKA] Sync tamamlandı — personnelId: ${personnelId}, trainingId: ${trainingId}`);
}

// ─────────────────────────────────────────────
//  Geçmiş Denemeler Modalı
// ─────────────────────────────────────────────

interface AttemptsModalProps {
  personnelName: string;
  trainingName: string;
  attempts: TrainingAttempt[];
  onClose: () => void;
}

function AttemptsModal({ personnelName, trainingName, attempts, onClose }: AttemptsModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
        {/* Başlık */}
        <div className="flex items-start justify-between border-b border-border px-6 py-4">
          <div>
            <h3 className="text-sm font-bold text-card-foreground">
              {trainingName} — Sınav Geçmişi
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">{personnelName}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tablo */}
        <div className="px-6 py-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {['#', 'Tarih', 'Sonuç', 'Puan'].map((h) => (
                  <th
                    key={h}
                    className={cn(
                      'pb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground',
                      h === 'Puan' ? 'text-right' : 'text-left'
                    )}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {attempts.map((a, i) => (
                <tr key={a.id} className="hover:bg-muted/30 transition-colors">
                  <td className="py-3 text-xs text-muted-foreground">{i + 1}</td>
                  <td className="py-3 font-medium text-card-foreground">{a.date}</td>
                  <td className="py-3">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                        a.result === 'Geçti'
                          ? 'bg-emerald-100 text-emerald-800'
                          : a.result === 'Yenileme Gerekli'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-red-100 text-red-800'
                      )}
                    >
                      {a.result === 'Geçti'
                        ? <CheckCircle2 className="h-3 w-3" />
                        : a.result === 'Yenileme Gerekli'
                        ? <RefreshCw className="h-3 w-3" />
                        : <XCircle className="h-3 w-3" />
                      }
                      {a.result === 'Kaldı' ? (a.attemptNumber === 1 ? 'İlk kez girdi – Kaldı' : 'Tekrar girdi – Kaldı') : a.result}
                    </span>
                  </td>
                  <td className="py-3 text-right font-mono font-bold text-card-foreground">
                    {a.score !== null ? a.score : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end border-t border-border px-6 py-3">
          <button
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-accent transition-colors"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
//  Tek Personel Satırı (Akordeon Item)
// ─────────────────────────────────────────────

const TABLE_COLUMNS = [
  { label: 'Eğitim Adı',         align: 'left'   },
  { label: 'Durum',               align: 'left'   },
  { label: 'Sınav Notu',         align: 'center' },
  { label: 'Son Deneme Tarihi',   align: 'left'   },
  { label: 'Deneme Sayısı',      align: 'center' },
  { label: 'Geçerlilik Bitiş',   align: 'left'   },
  { label: 'İşlemler',           align: 'right'  },
] as const;

interface PersonnelRowProps {
  personnel: Personnel;
  inkaSyncMap: Map<string, InkaSyncStatus>;
  onInkaSync:    (personnelId: string, trainingId: string) => void;
  onShowHistory: (personnel: Personnel, training: PersonnelTrainingRecord) => void;
}

function PersonnelRow({ personnel, inkaSyncMap, onInkaSync, onShowHistory }: PersonnelRowProps) {
  const [isExpanded, setIsExpanded]       = useState(false);
  const [downloadCert]                    = useDownloadCertificateMutation();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const passedCount = personnel.trainings.filter((t) => t.status === 'Geçti').length;
  const failedCount = personnel.trainings.filter((t) => t.status === 'Kaldı').length;
  const expiredCount = personnel.trainings.filter((t) => t.status === 'Yenileme Gerekli').length;

  const initials = personnel.name
    .split(' ')
    .map((w) => w[0] ?? '')
    .slice(0, 2)
    .join('');

  /** GET /api/v1/reports/certificates/{historyId}/download */
  const handleDownloadCertificate = useCallback(
    async (historyId: string, trainingName: string) => {
      setDownloadingId(historyId);
      try {
        const blob = await downloadCert({ historyId }).unwrap();
        const url  = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href     = url;
        link.download = `${personnel.name}_${trainingName}_sertifika.pdf`.replace(/[/\\?%*:|"<>]/g, '-');
        link.click();
        URL.revokeObjectURL(url);
      } finally {
        setDownloadingId(null);
      }
    },
    [downloadCert, personnel.name]
  );

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      {/* Akordeon Başlığı */}
      <button
        onClick={() => setIsExpanded((p) => !p)}
        className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-muted/40 transition-colors"
        aria-expanded={isExpanded}
      >
        <span className="shrink-0 text-muted-foreground">
          {isExpanded
            ? <ChevronDown className="h-5 w-5" />
            : <ChevronRight className="h-5 w-5" />
          }
        </span>

        {/* Avatar */}
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
          {initials}
        </div>

        {/* İsim & Meta */}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-card-foreground">{personnel.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {personnel.title} · {personnel.department} / {personnel.team}
          </p>
        </div>

        {/* Özet Rozetler */}
        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-3 w-3" />
            {passedCount} Geçti
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
            <XCircle className="h-3 w-3" />
            {failedCount} Kaldı
          </span>
          <span className="text-xs text-blue-700">{expiredCount} Yenileme</span>
        </div>
      </button>

      {/* Akordeon Gövdesi */}
      {isExpanded && (
        <div className="border-t border-border">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/40">
                  {TABLE_COLUMNS.map(({ label, align }) => (
                    <th
                      key={label}
                      className={cn(
                        'whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground',
                        align === 'right'  && 'text-right',
                        align === 'center' && 'text-center',
                        align === 'left'   && 'text-left',
                      )}
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {personnel.trainings.map((training) => {
                  const inkaKey         = `${personnel.id}-${training.trainingId}`;
                  const inkaStatus      = inkaSyncMap.get(inkaKey) ?? 'idle';
                  const isThisDownloading =
                    training.successHistoryId !== null &&
                    downloadingId === training.successHistoryId;

                  return (
                    <tr key={training.trainingId} className="hover:bg-muted/20 transition-colors">

                      {/* Eğitim Adı */}
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-card-foreground">
                        {training.trainingName}
                      </td>

                      {/* Durum */}
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                            training.status === 'Geçti'
                              ? 'bg-emerald-100 text-emerald-800'
                              : training.status === 'Yenileme Gerekli'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-red-100 text-red-800'
                          )}
                        >
                          {training.status === 'Geçti'
                            ? <CheckCircle2 className="h-3 w-3" />
                            : training.status === 'Yenileme Gerekli'
                            ? <RefreshCw className="h-3 w-3" />
                            : <XCircle className="h-3 w-3" />
                          }
                          {training.status}
                        </span>
                      </td>

                      {/* Sınav Notu */}
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        {training.score !== null ? (
                          <span
                            className={cn(
                              'font-mono text-sm font-bold',
                              training.score >= 70 ? 'text-emerald-700' : 'text-red-700'
                            )}
                          >
                            {training.score}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>

                      {/* Son Deneme Tarihi */}
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {training.lastAttemptDate}
                      </td>

                      {/* Deneme Sayısı */}
                      <td className="whitespace-nowrap px-4 py-3 text-center font-semibold text-muted-foreground">
                        {training.attemptCount}
                      </td>

                      {/* Geçerlilik Bitiş — "Kaldı" → "—" (İş Kuralı) */}
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {training.validityEndDate ?? '—'}
                      </td>

                      {/* İşlemler */}
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">

                          {/* Geçmiş — tüm eğitimler */}
                          <button
                            onClick={() => onShowHistory(personnel, training)}
                            title="Geçmiş Denemeleri Göster"
                            className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                          >
                            <History className="h-3.5 w-3.5" />
                            Geçmiş
                          </button>

                          {/* INKA Sync — sadece "Geçti" */}
                          {training.status === 'Geçti' && (
                            <button
                              onClick={() => onInkaSync(personnel.id, training.trainingId)}
                              disabled={inkaStatus === 'syncing' || inkaStatus === 'synced'}
                              title={
                                inkaStatus === 'synced' ? 'INKA ile senkronize edildi'
                                : inkaStatus === 'error' ? 'Tekrar dene'
                                : 'INKA Sertifika Sistemi ile Senkronize Et'
                              }
                              className={cn(
                                'inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                                inkaStatus === 'synced'
                                  ? 'cursor-default border border-emerald-200 bg-emerald-100 text-emerald-700'
                                  : inkaStatus === 'syncing'
                                  ? 'cursor-wait border border-blue-200 bg-blue-50 text-blue-600'
                                  : inkaStatus === 'error'
                                  ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                  : 'border border-border text-muted-foreground hover:bg-accent hover:text-foreground'
                              )}
                            >
                              {inkaStatus === 'synced'  && <><BadgeCheck  className="h-3.5 w-3.5" />Senkronize</>}
                              {inkaStatus === 'syncing' && <><RefreshCw   className="h-3.5 w-3.5 animate-spin" />Senkron...</>}
                              {inkaStatus === 'error'   && <><AlertCircle className="h-3.5 w-3.5" />Hata — Tekrar</>}
                              {inkaStatus === 'idle'    && <><RefreshCw   className="h-3.5 w-3.5" />INKA</>}
                            </button>
                          )}

                          {/* Sertifika İndir — sadece "Geçti"
                              → GET /api/v1/reports/certificates/{successHistoryId}/download */}
                          {training.status === 'Geçti' && training.successHistoryId && (
                            <button
                              onClick={() =>
                                handleDownloadCertificate(
                                  training.successHistoryId!,
                                  training.trainingName
                                )
                              }
                              disabled={isThisDownloading}
                              title="Katılım Sertifikasını İndir"
                              className={cn(
                                'inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-white transition-colors',
                                isThisDownloading
                                  ? 'cursor-wait bg-indigo-400'
                                  : 'bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800'
                              )}
                            >
                              {isThisDownloading
                                ? <><Loader2  className="h-3.5 w-3.5 animate-spin" />İndiriliyor...</>
                                : <><Download className="h-3.5 w-3.5" />Sertifika</>
                              }
                            </button>
                          )}

                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
//  Ana Arşiv Sayfası
// ─────────────────────────────────────────────

interface HistoryModalState {
  personnel: Personnel;
  training:  PersonnelTrainingRecord;
}

export default function Archive() {
  const { data: rawHistories = [], isLoading, isError } = useGetTrainingHistoriesQuery();
  const personnelList = useMemo(() => groupByPersonnel(rawHistories), [rawHistories]);

  const [historyModal, setHistoryModal] = useState<HistoryModalState | null>(null);
  const [inkaSyncMap, setInkaSyncMap]   = useState<Map<string, InkaSyncStatus>>(new Map());

  const handleInkaSync = useCallback(async (personnelId: string, trainingId: string) => {
    const key = `${personnelId}-${trainingId}`;
    setInkaSyncMap((prev) => new Map(prev).set(key, 'syncing'));
    try {
      await syncWithInka(personnelId, trainingId);
      setInkaSyncMap((prev) => new Map(prev).set(key, 'synced'));
    } catch {
      setInkaSyncMap((prev) => new Map(prev).set(key, 'error'));
    }
  }, []);

  const handleShowHistory = useCallback(
    (personnel: Personnel, training: PersonnelTrainingRecord) =>
      setHistoryModal({ personnel, training }),
    []
  );

  return (
    <>
      <div className="space-y-6">
        {/* Başlık */}
        <div>
          <h2 className="text-2xl font-bold text-foreground">Eğitim Sonuçları Arşivi</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Personel bazlı sınav geçmişi, INKA senkronizasyonu ve katılım sertifikası indirme
          </p>
        </div>

        {/* Yükleniyor */}
        {isLoading && (
          <div className="flex items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            <span className="text-sm">Eğitim geçmişi yükleniyor...</span>
          </div>
        )}

        {/* Hata */}
        {isError && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Eğitim geçmişi yüklenemedi. Lütfen sayfayı yenileyin.</span>
          </div>
        )}

        {/* Boş Durum */}
        {!isLoading && !isError && personnelList.length === 0 && (
          <div className="py-16 text-center text-sm text-muted-foreground">
            Kayıtlı eğitim geçmişi bulunamadı.
          </div>
        )}

        {/* Personel Akordeon Listesi */}
        {!isLoading && !isError && personnelList.length > 0 && (
          <div className="space-y-3">
            {personnelList.map((personnel) => (
              <PersonnelRow
                key={personnel.id}
                personnel={personnel}
                inkaSyncMap={inkaSyncMap}
                onInkaSync={handleInkaSync}
                onShowHistory={handleShowHistory}
              />
            ))}
          </div>
        )}
      </div>

      {/* Geçmiş Denemeler Modalı */}
      {historyModal && (
        <AttemptsModal
          personnelName={historyModal.personnel.name}
          trainingName={historyModal.training.trainingName}
          attempts={historyModal.training.attempts}
          onClose={() => setHistoryModal(null)}
        />
      )}
    </>
  );
}
