/**
 * ============================================================
 *  Karel IPC Eğitim Portalı — Genel Eğitimler Sayfası
 * ============================================================
 */

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  Pencil,
  History,
  Search,
  Download,
  Filter,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Users,
  AlertCircle,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useGetGeneralTrainingsQuery, useExportGeneralTrainingsMutation, useUpdateTrainingHistoryMutation, useGetTrainingHistoryAuditLogQuery, useCreateTrainingHistoryMutation, STATUS_TR_MAP, TrainingApiRecord } from '@/services/trainingApi';
import { useGetActiveTrainingsQuery } from '@/services/dashboardApi';
import { useGetUsersQuery } from '@/services/usersApi';
import { useGetInkaPersonnelQuery } from '@/services/inkaListApi';
import { useGetDepartmentsQuery } from '@/services/departmentApi';
import CertificateModal from '@/components/layout/CertificateModal';

type TrainingRecord = TrainingApiRecord & {
  inka_per_id?: number | string;
  is_deleted?: boolean;
  deleted_at?: string;
  personnelName?: string;
};

type StatusCategory = 'Geçti' | 'Kaldı' | 'Yenilemedi' | 'Almadı';

const TRAINING_OPTIONS = [
  { value: 'IPC_A_610', match: 'IPC-A-610' },
  { value: 'IPC_J-STD-001', match: 'J-STD-001' },
  { value: 'IPC/WHMA-620', match: 'IPC/WHMA-A-620' },
  { value: 'IPC-A-7711/7721', match: 'IPC-7711/7721' },
] as const;

const STATUS_OPTIONS: StatusCategory[] = [
  'Geçti',
  'Kaldı',
  'Yenilemedi',
  'Almadı',
];

const DEPARTMENT_OPTIONS = [
  { id: 'bakim-otomotik', name: 'Bakım ve Otomatik Dizgi' },
  { id: 'ozel-elektronik', name: 'Özel Elektronik Üretim' },
  { id: 'kalite-surdurulebilirlik', name: 'Kalite ve Sürdürülebilirlik' },
  { id: 'seri-elektronik', name: 'Seri Elektronik Üretim' },
] as const;

const TEAM_MAP: Record<string, string[]> = {
  'bakim-otomotik': ['Test', 'Kaplama'],
  'ozel-elektronik': [],
  'kalite-surdurulebilirlik': ['Kalite Kontrol'],
  'seri-elektronik': ['AOI', 'Montaj'],
};

const ALL_TEAMS: string[] = (() => {
  const set = new Set<string>();
  for (const teams of Object.values(TEAM_MAP)) {
    for (const t of teams) set.add(t);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr'));
})();

const ITEMS_PER_PAGE = 10;

const STATUS_BADGE_STYLES: Record<string, string> = {
  'Geçti':                    'bg-green-100 text-green-800',
  'Kaldı':                    'bg-red-100 text-red-800',
  'İlk kez girdi - kaldı': 'bg-red-100 text-red-800',
  'Tekrar girdi - kaldı':  'bg-red-100 text-red-800',
  'Yenileme Gerekli':         'bg-blue-100 text-blue-800',
  'Almadı':                   'bg-gray-100 text-gray-800',
};

function toTitleCase(str: string): string {
  if (!str) return '';
  return str
    .toLocaleLowerCase('tr')
    .split(' ')
    .map((word) => word.charAt(0).toLocaleUpperCase('tr') + word.slice(1))
    .join(' ');
}

function cleanPersonnelName(name: string): string {
  if (!name) return '';
  return name.replace(/\s*\([^)]*\)/g, '').trim();
}

function StatusBadge({ status }: { status: string }) {
  const style = STATUS_BADGE_STYLES[status] || 'bg-gray-100 text-gray-800';
  return (
    <span className={cn('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', style)}>
      {status}
    </span>
  );
}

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

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const TABLE_COLUMNS = [
  'İşlemler',
  'Personel',
  'Ünvan',
  'Bölüm',
  'Takım',
  'Eğitim',
  'Durum',
  'Sertifika',
  'Son Tarih',
  'Geçerlilik Bitiş',
] as const;

type TableColumn = typeof TABLE_COLUMNS[number];

function TopScrollTableContainer({ children }: { children: React.ReactNode }) {
  const topScrollRef = useRef<HTMLDivElement>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const innerContentRef = useRef<HTMLDivElement>(null);
  const isScrollingRef = useRef(false);

  useEffect(() => {
    const updateScrollWidth = () => {
      if (tableContainerRef.current && innerContentRef.current && topScrollRef.current) {
        const scrollWidth = tableContainerRef.current.scrollWidth;
        const fakeContent = topScrollRef.current.firstElementChild as HTMLDivElement;
        if (fakeContent) {
          fakeContent.style.width = `${scrollWidth}px`;
        }
      }
    };

    updateScrollWidth();
    window.addEventListener('resize', updateScrollWidth);
    return () => window.removeEventListener('resize', updateScrollWidth);
  }, [children]);

  const handleTopScroll = () => {
    if (isScrollingRef.current) return;
    isScrollingRef.current = true;
    if (tableContainerRef.current && topScrollRef.current) {
      tableContainerRef.current.scrollLeft = topScrollRef.current.scrollLeft;
    }
    setTimeout(() => {
      isScrollingRef.current = false;
    }, 50);
  };

  const handleTableScroll = () => {
    if (isScrollingRef.current) return;
    isScrollingRef.current = true;
    if (tableContainerRef.current && topScrollRef.current) {
      topScrollRef.current.scrollLeft = tableContainerRef.current.scrollLeft;
    }
    setTimeout(() => {
      isScrollingRef.current = false;
    }, 50);
  };

  return (
    <div className="space-y-2" style={{ direction: 'rtl' }}>
      {/* Üst Yatay Kaydırma Çubuğu - Solda olması için RTL konteyner içinde */}
      <div 
        ref={topScrollRef} 
        onScroll={handleTopScroll}
        className="overflow-x-auto overflow-y-hidden w-full border border-border rounded-lg bg-muted/20"
      >
        <div style={{ height: '1px' }} />
      </div>

      {/* Ana Tablo Konteyneri */}
      <div 
        ref={tableContainerRef} 
        onScroll={handleTableScroll}
        className="overflow-x-auto overflow-y-auto max-h-[600px] w-full border border-border rounded-lg shadow-sm"
      >
        <div ref={innerContentRef} className="inline-block min-w-full align-middle" style={{ direction: 'ltr' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function HistoryModal({ historyId, onClose }: { historyId: string; onClose: () => void }) {
  const { data: logs = [], isLoading } = useGetTrainingHistoryAuditLogQuery(historyId);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-lg p-6 w-full max-w-lg max-h-[80vh] overflow-y-auto">
        <h3 className="font-bold mb-4">Değişiklik Geçmişi</h3>
        {isLoading ? <p>Yükleniyor...</p> : logs.length === 0 ? <p>Kayıt yok.</p> : (
          <table className="w-full text-sm">
            <thead><tr><th className="text-left">Alan</th><th className="text-left">Eski</th><th className="text-left">Yeni</th><th className="text-left">Kim</th><th className="text-left">Ne Zaman</th></tr></thead>
            <tbody>
              {logs.map((log: any, i: number) => (
                <tr key={i} className="border-t">
                  <td>{log.field_name}</td>
                  <td>{log.field_name === 'status' ? (STATUS_TR_MAP[log.old_value] ?? log.old_value) : log.old_value}</td>
                  <td>{log.field_name === 'status' ? (STATUS_TR_MAP[log.new_value] ?? log.new_value) : log.new_value}</td>
                  <td>{log.changed_by ?? '—'}</td>
                  <td>{new Date(new Date(log.created_at).getTime() + 3 * 60 * 60 * 1000).toLocaleString('tr-TR')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <button onClick={onClose} className="mt-4 px-4 py-2 bg-gray-200 rounded">Kapat</button>
      </div>
    </div>
  );
}

function AssignModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: (newRecord: any) => void }) {
  const [selectedTitle, setSelectedTitle] = useState('');
  const [trainingId, setTrainingId] = useState('');
  const [status, setStatus] = useState('passed');
  const [examNote, setExamNote] = useState('0');
  const [saving, setSaving] = useState(false);
  
  const { data: users = [] } = useGetInkaPersonnelQuery();
  const { data: trainings = [] } = useGetActiveTrainingsQuery();
  const [createHistory] = useCreateTrainingHistoryMutation();

  const [searchQuery, setSearchQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const titleOptions = useMemo(() => {
    const set = new Set<string>();
    (users as any[]).forEach((u) => {
      if (u.sirket_unvani) set.add(u.sirket_unvani);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr'));
  }, [users]);

  const filteredTitles = useMemo(() => {
    if (!searchQuery.trim()) return titleOptions;
    const q = searchQuery.toLocaleLowerCase('tr');
    return titleOptions.filter((t) => t.toLocaleLowerCase('tr').includes(q));
  }, [titleOptions, searchQuery]);

  const handleSave = async () => {
    if (!selectedTitle || !trainingId) return;
    if (saving) return;
    setSaving(true);
    try {
      const matchingPersonnel = (users as any[]).filter((u) => u.sirket_unvani === selectedTitle);
      if (matchingPersonnel.length === 0) {
        alert("Bu göreve sahip personel bulunamadı!");
        setSaving(false);
        return;
      }

      for (const person of matchingPersonnel) {
        const payload = {
          user_id: person.per_id,
          training_id: Number(trainingId),
          exam_note: Number(examNote) || 0,
          status: status,
          attempt: 1,
          inka_bolum_id: person.bolum_id,
          inka_ekip_id: person.ekip_id,
        };
        await createHistory(payload).unwrap();
      }

      setSaving(false);
      onSuccess(null);
      onClose();
    } catch (err: any) {
      console.error("Kayıt hatası detayları:", err);
      const errorMsg = err?.data?.detail || err?.message || JSON.stringify(err);
      alert("Kayıt başarısız oldu: " + errorMsg);
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-lg bg-card p-6 shadow-lg space-y-4">
        <h3 className="text-base font-bold">Eğitim Atama</h3>
        <div className="relative">
          <div onClick={() => setIsOpen(!isOpen)} className="w-full rounded-md border border-input px-3 py-2 text-sm bg-background cursor-pointer flex justify-between items-center">
            <span>{selectedTitle || "Görev (Unvan) seçin"}</span>
            <span className="text-xs text-muted-foreground">▼</span>
          </div>
          {isOpen && (
            <div className="absolute z-50 mt-1 w-full rounded-md border border-input bg-popover shadow-md p-1 space-y-1">
              <input type="text" autoFocus placeholder="Arama..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full rounded-sm border border-input px-2 py-1.5 text-sm bg-background outline-none" />
              <div className="max-h-48 overflow-y-auto space-y-0.5">
                {filteredTitles.length === 0 ? (
                  <div className="p-2 text-xs text-muted-foreground text-center">Görev bulunamadı</div>
                ) : (
                  filteredTitles.map((t: string) => (
                    <div key={t} onClick={() => { setSelectedTitle(t); setIsOpen(false); setSearchQuery(''); }} className="px-2 py-1.5 text-sm rounded-sm hover:bg-accent hover:text-accent-foreground cursor-pointer flex justify-between">
                      <span>{t}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
        <select value={trainingId} onChange={(e) => setTrainingId(e.target.value)} className="w-full rounded-md border border-input px-3 py-2 text-sm bg-background">
          <option value="">Eğitim seçin</option>
          {trainings.map((t: any) => (<option key={t.id} value={t.id}>{t.title}</option>))}
        </select>
        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onClose} className="flex-1 rounded-md border px-4 py-2 text-sm">İptal</button>
          <button type="button" onClick={handleSave} disabled={saving || !selectedTitle || !trainingId} className="flex-1 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50">
            {saving ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
        </div>
      </div>
    </div>
  );
}

function EditModal({ record, onClose, onSave }: { record: TrainingRecord; onClose: () => void; onSave: any }) {
  const REVERSE_MAP: Record<string, string> = { 'Geçti': 'passed', 'Kaldı': 'failed:first', 'Yenileme Gerekli': 'expired' };
  const [status, setStatus] = useState(REVERSE_MAP[record.status] ?? record.status);
  const [trainingId, setTrainingId] = useState('');
  const { data: trainings = [] } = useGetActiveTrainingsQuery();
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await onSave({ id: record.historyId, status, ...(trainingId ? { training_id: Number(trainingId) } : {}) });
    setSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-lg bg-card p-6 shadow-lg space-y-4">
        <h3 className="text-base font-bold">{toTitleCase(cleanPersonnelName(record.personnelName || ''))} — Kayıt Düzenle</h3>
        <select value={trainingId} onChange={(e) => setTrainingId(e.target.value)} className="w-full rounded-md border border-input px-3 py-2 text-sm">
          <option value="">Eğitimi değiştirme</option>
          {trainings.map((t: any) => (<option key={t.id} value={t.id}>{t.title}</option>))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-md border border-input px-3 py-2 text-sm">
          <option value="passed">Geçti</option>
          <option value="failed:first">Kaldı</option>
          <option value="expired">Yenileme Gerekli</option>
        </select>
        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 rounded-md border px-4 py-2 text-sm">İptal</button>
          <button onClick={handleSave} disabled={saving} className="flex-1 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
            {saving ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function GeneralTrainings() {
  const [showInactive, setShowInactive] = useState(false);
  const { data: departmentsData = [] } = useGetDepartmentsQuery();
  const { data: inkaPersonnelList = [] } = useGetInkaPersonnelQuery();

  const personnelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of inkaPersonnelList as any[]) {
      const name = cleanPersonnelName(p.adsoyad || p.name || `${p.ad || ''} ${p.soyad || ''}`.trim());
      if (!name) continue;

      if (p.per_id !== undefined && p.per_id !== null) map.set(String(p.per_id), name);
      if (p.id !== undefined && p.id !== null) map.set(String(p.id), name);
      if (p.user_id !== undefined && p.user_id !== null) map.set(String(p.user_id), name);
      if (p.inka_per_id !== undefined && p.inka_per_id !== null) map.set(String(p.inka_per_id), name);
    }
    return map;
  }, [inkaPersonnelList]);

  const [manuallyAddedRecords, setManuallyAddedRecords] = useState<TrainingRecord[]>(() => {
    try {
      const saved = localStorage.getItem('karel_manual_records');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('karel_manual_records', JSON.stringify(manuallyAddedRecords));
    } catch (e) {
      console.error(e);
    }
  }, [manuallyAddedRecords]);

  const [trashItems, setTrashItems] = useState<TrainingRecord[]>(() => {
    try {
      const saved = localStorage.getItem('karel_trash_items');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [permanentDeletedIds, setPermanentDeletedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('karel_permanent_deleted_ids');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('karel_trash_items', JSON.stringify(trashItems));
    } catch (e) {
      console.error(e);
    }
  }, [trashItems]);

  useEffect(() => {
    try {
      localStorage.setItem('karel_permanent_deleted_ids', JSON.stringify(permanentDeletedIds));
    } catch (e) {
      console.error(e);
    }
  }, [permanentDeletedIds]);

  const [recordToDelete, setRecordToDelete] = useState<TrainingRecord | null>(null);
  const [recordToRestore, setRecordToRestore] = useState<TrainingRecord | null>(null);
  const [recordToPermanentDelete, setRecordToPermanentDelete] = useState<TrainingRecord | null>(null);

  const { data: rawData = [], isLoading, isError } = useGetGeneralTrainingsQuery(showInactive);
  const [exportCsv, { isLoading: isExporting }] = useExportGeneralTrainingsMutation();
  const [updateHistory] = useUpdateTrainingHistoryMutation();
  const [editingRecord, setEditingRecord] = useState<TrainingRecord | null>(null);
  const [historyRecord, setHistoryRecord] = useState<TrainingRecord | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [certificateRecord, setCertificateRecord] = useState<TrainingRecord | null>(null);

  const [filterTraining, setFilterTraining] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterDepartment, setFilterDepartment] = useState('');
  const [filterTeam, setFilterTeam] = useState('');
  const [filterPersonnel, setFilterPersonnel] = useState('');

  const [sortColumn, setSortColumn] = useState<TableColumn>('Son Tarih');
  const [sortAscending, setSortAscending] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const teamOptions = useMemo(() => {
    if (filterDepartment) {
      return TEAM_MAP[filterDepartment] ?? [];
    }
    return ALL_TEAMS;
  }, [filterDepartment]);

  const handleDepartmentChange = useCallback((newDepartment: string) => {
    setFilterDepartment(newDepartment);
    if (newDepartment && filterTeam) {
      const currentTeams = TEAM_MAP[newDepartment] ?? [];
      if (!currentTeams.includes(filterTeam)) {
        setFilterTeam('');
      }
    }
    setCurrentPage(1);
  }, [filterTeam]);

  const combinedRawData = useMemo(() => {
    return [...manuallyAddedRecords, ...rawData];
  }, [manuallyAddedRecords, rawData]);

  const enrichedRawData = useMemo(() => {
    return combinedRawData.map((r: TrainingRecord) => {
      let name = cleanPersonnelName(r.personnelName || '');
      const targetId = String(
        r.inka_per_id || 
        r.personnelId || 
        (r as any).user_id || 
        (r as any).per_id || 
        (r as any).id || ''
      );
      
      if (!name || name === targetId || name.startsWith('Personel ') || /^\d+$/.test(name)) {
        if (targetId && personnelMap.has(targetId)) {
          name = personnelMap.get(targetId)!;
        }
      }
      return {
        ...r,
        personnelName: name || (targetId ? `Personel ${targetId}` : 'Bilinmeyen Personel'),
      };
    });
  }, [combinedRawData, personnelMap]);

  const activeProcessedData = useMemo(() => {
    const trashIds = new Set(trashItems.map((i) => i.historyId || i.personnelId));
    const permDeletedSet = new Set(permanentDeletedIds);
    return enrichedRawData.filter((r: TrainingRecord) => {
      const rId = r.historyId || r.personnelId;
      return !trashIds.has(rId) && !permDeletedSet.has(rId);
    });
  }, [enrichedRawData, trashItems, permanentDeletedIds]);

  const handleConfirmDelete = useCallback(() => {
    if (recordToDelete) {
      setTrashItems((prev) => [{ ...recordToDelete, is_deleted: true }, ...prev]);
      setRecordToDelete(null);
    }
  }, [recordToDelete]);

  const handleConfirmRestore = useCallback(() => {
    if (recordToRestore) {
      const targetId = recordToRestore.historyId || recordToRestore.personnelId;
      setTrashItems((prev) => prev.filter((i) => (i.historyId || i.personnelId) !== targetId));
      setRecordToRestore(null);
    }
  }, [recordToRestore]);

  const handleConfirmPermanentDelete = useCallback(() => {
    if (recordToPermanentDelete) {
      const targetId = recordToPermanentDelete.historyId || recordToPermanentDelete.personnelId;
      setTrashItems((prev) => prev.filter((i) => (i.historyId || i.personnelId) !== targetId));
      setPermanentDeletedIds((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
      setRecordToPermanentDelete(null);
    }
  }, [recordToPermanentDelete]);

  const filteredData = useMemo<TrainingRecord[]>(() => {
    let result = [...activeProcessedData];

    if (!showInactive) {
      result = result.filter((r) => r.isActive);
    }

    if (filterTraining) {
      const matchObj = TRAINING_OPTIONS.find((t) => t.value === filterTraining);
      if (matchObj) {
        result = result.filter((r) => r.trainings.toLowerCase().includes(matchObj.match.toLowerCase()));
      }
    }

    if (filterStatus) {
      result = result.filter((r) => r.statusCategory === filterStatus);
    }

    if (filterDepartment) {
      result = result.filter((r) => r.departmentName.includes(
        DEPARTMENT_OPTIONS.find((d) => d.id === filterDepartment)?.name ?? '__no_match__'
      ));
    }

    if (filterTeam) {
      result = result.filter((r) => r.teamName === filterTeam);
    }

    const searchVal = filterPersonnel.toLocaleLowerCase('tr').trim();
    if (searchVal) {
      result = result.filter((r) => (r.personnelName || '').toLocaleLowerCase('tr').includes(searchVal));
    }

    const uniqueMap = new Map<string, TrainingRecord>();
    for (const item of result) {
      const key = `${item.inka_per_id || item.personnelId}-${item.trainings}`;
      if (!uniqueMap.has(key) || String(item.historyId).startsWith('temp-')) {
        uniqueMap.set(key, item);
      }
    }
    const uniqueResult = Array.from(uniqueMap.values());

    return uniqueResult.sort((a, b) => {
      let valA = '';
      let valB = '';

      switch (sortColumn) {
        case 'Personel':         valA = a.personnelName || '';     valB = b.personnelName || '';     break;
        case 'Ünvan':            valA = a.title || '';             valB = b.title || '';             break;
        case 'Bölüm':          valA = a.departmentName || '';    valB = b.departmentName || '';    break;
        case 'Takım':          valA = a.teamName || '';          valB = b.teamName || '';          break;
        case 'Eğitim':         valA = a.trainings || '';         valB = b.trainings || '';         break;
        case 'Durum':            valA = a.status || '';            valB = b.status || '';            break;
        case 'Son Tarih':        valA = a.lastAttemptDate || '';   valB = b.lastAttemptDate || '';   break;
        case 'Geçerlilik Bitiş': valA = a.validityEndDate || '';   valB = b.validityEndDate || '';   break;
      }

      const cmp = valA.localeCompare(valB, 'tr');
      if (cmp !== 0) return sortAscending ? cmp : -cmp;
      return (Number(b.historyId) || 0) - (Number(a.historyId) || 0);
    });
  }, [activeProcessedData, showInactive, filterTraining, filterStatus, filterDepartment, filterTeam, filterPersonnel, sortColumn, sortAscending]);

  const totalPages = Math.max(1, Math.ceil(filteredData.length / ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
  const pageData = filteredData.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const setFilterAndResetPage = useCallback(<T,>(setter: React.Dispatch<React.SetStateAction<T>>) => {
    return (val: T) => {
      setter(val);
      setCurrentPage(1);
    };
  }, []);

  const handleSortToggle = useCallback((column: TableColumn) => {
    if (sortColumn === column) {
      setSortAscending((prev) => !prev);
    } else {
      setSortColumn(column);
      setSortAscending(true);
    }
  }, [sortColumn]);

  const handleCsvDownload = useCallback(async () => {
    const result = await exportCsv();
    if ('data' in result && result.data instanceof Blob) {
      const filename = `genel_egitimler_${new Date().toISOString().split('T')[0]}.csv`;
      triggerBlobDownload(result.data, filename);
    }
  }, [exportCsv]);

  if (isLoading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
        <p className="text-sm font-medium text-muted-foreground animate-pulse">
          Eğitim kayıtları sunucudan çekiliyor, lütfen bekleyiniz...
        </p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-destructive/25 bg-destructive/10 p-6 flex flex-col items-center text-center gap-3">
        <AlertCircle className="h-10 w-10 text-destructive" />
        <div>
          <h4 className="text-base font-semibold text-destructive">Bağlantı Hatası</h4>
          <p className="mt-1 text-sm text-muted-foreground">
            Genel eğitim listesi yüklenirken bir sorun oluştu. Lütfen ağ bağlantınızı kontrol edip sayfayı yenileyiniz.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">
          Genel Eğitimler
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Tüm personellerin IPC eğitim durumlarını görüntüleyin, filtreleyin ve dışa aktarın
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <label className="inline-flex cursor-pointer items-center gap-2.5 select-none">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => {
              setShowInactive(e.target.checked);
              setCurrentPage(1);
            }}
            className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
          />
          <span className="text-sm font-medium text-foreground">
            Pasif personelleri göster
          </span>
        </label>

        <div className="flex items-center gap-3">
          <ColorLegend />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-card-foreground">Filtreler</h3>
          </div>
          <button onClick={() => setShowAssignModal(true)} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Eğitim Atama</button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Eğitim</label>
            <select
              value={filterTraining}
              onChange={(e) => setFilterAndResetPage(setFilterTraining)(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors cursor-pointer"
            >
              <option value="">Tümü</option>
              {TRAINING_OPTIONS.map((e) => (<option key={e.value} value={e.value}>{e.value}</option>))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Durum</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterAndResetPage(setFilterStatus)(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors cursor-pointer"
            >
              <option value="">Tümü</option>
              {STATUS_OPTIONS.map((d) => (<option key={d} value={d}>{d}</option>))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Bölüm</label>
            <select
              value={filterDepartment}
              onChange={(e) => handleDepartmentChange(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors cursor-pointer"
            >
              <option value="">Tümü</option>
              {departmentsData.map((b: any) => (<option key={b.bolum_id || b.id} value={b.bolum_id || b.id}>{b.aciklama || b.name}</option>))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Takım</label>
            <select
              value={filterTeam}
              onChange={(e) => setFilterAndResetPage(setFilterTeam)(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors cursor-pointer"
            >
              <option value="">Tümü</option>
              {teamOptions.map((t) => (<option key={t} value={t}>{t}</option>))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Personel</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={filterPersonnel}
                onChange={(e) => setFilterAndResetPage(setFilterPersonnel)(e.target.value)}
                placeholder="Ad soyad ara..."
                className="w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-sm placeholder:text-muted-foreground text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card shadow-sm p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-muted-foreground" />
            <h3 className="text-base font-semibold text-card-foreground">Genel Eğitimler Tablosu</h3>
          </div>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
            {filteredData.length} kayıttan {pageData.length} gösteriliyor
          </span>
        </div>

        <TopScrollTableContainer>
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                {TABLE_COLUMNS.map((kolon) => (
                  <th
                    key={kolon}
                    onClick={() => handleSortToggle(kolon)}
                    className="cursor-pointer select-none px-6 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <span className="inline-flex items-center gap-1">
                      {kolon}
                      {sortColumn === kolon && (sortAscending ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {pageData.length === 0 ? (
                <tr>
                  <td colSpan={TABLE_COLUMNS.length} className="px-6 py-16 text-center">
                    <Users className="mx-auto h-10 w-10 text-muted-foreground/30" />
                    <p className="mt-3 text-sm font-medium text-muted-foreground">Filtrelere uygun kayıt bulunamadı</p>
                    <p className="mt-1 text-xs text-muted-foreground/70">Farklı filtre seçenekleri deneyin veya &quot;Pasif personelleri göster&quot; seçeneğini açın</p>
                  </td>
                </tr>
              ) : (
                pageData.map((satir, idx) => (
                  <tr key={`${idx}-${satir.historyId || satir.personnelId}`} className={cn('hover:bg-muted/50 transition-colors', !satir.isActive && 'opacity-60')}>
                    <td className="px-6 py-4">
                      <button onClick={() => setRecordToDelete(satir)} className="text-red-500 hover:text-red-700 mr-2" title="Çöp Kutusuna Taşı"><Trash2 className="h-4 w-4" /></button>
                      <button onClick={() => setEditingRecord(satir)} className="text-indigo-600 hover:text-indigo-800 mr-2" title="Düzenle"><Pencil className="h-4 w-4" /></button>
                      <button onClick={() => setHistoryRecord(satir)} className="text-muted-foreground hover:text-foreground" title="Geçmiş"><History className="h-4 w-4" /></button>
                    </td>
                    <td className="px-6 py-4 font-medium text-card-foreground">
                      <div className="flex flex-col">
                        <span>{toTitleCase(cleanPersonnelName(satir.personnelName || ''))}</span>
                        <span className="text-xs text-muted-foreground">ID: {satir.inka_per_id || satir.personnelId || '—'}</span>
                        {!satir.isActive && (<span className="rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-semibold text-gray-700 mt-0.5 w-fit">Pasif</span>)}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">{satir.title}</td>
                    <td className="px-6 py-4 text-muted-foreground">{satir.departmentName}</td>
                    <td className="px-6 py-4 text-muted-foreground">{satir.teamName || '—'}</td>
                    <td className="px-6 py-4 font-medium text-card-foreground">{satir.trainings}</td>
                    <td className="px-6 py-4"><StatusBadge status={satir.status} /></td>
                    <td className="px-6 py-4">
                      {(satir.status === 'Geçti' || satir.status === 'Yenileme Gerekli') ? (
                        <button
                          onClick={() => setCertificateRecord(satir)}
                          className="rounded-md bg-indigo-50 border border-indigo-200 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                        >
                          Sertifikayı Göster
                        </button>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">{satir.lastAttemptDate || '—'}</td>
                    <td className="px-6 py-4 text-muted-foreground">{satir.validityEndDate || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </TopScrollTableContainer>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-border">
          <div className="text-xs text-muted-foreground">
            Toplam <span className="font-semibold text-foreground">{filteredData.length}</span> kayıttan{' '}
            <span className="font-semibold text-foreground">{filteredData.length === 0 ? 0 : startIndex + 1}</span> -{' '}
            <span className="font-semibold text-foreground">{Math.min(startIndex + ITEMS_PER_PAGE, filteredData.length)}</span> arası gösteriliyor
          </div>

          <div className="flex items-center gap-2">
            <button onClick={() => setCurrentPage(1)} disabled={safeCurrentPage === 1} className="rounded-md border border-input p-2 text-muted-foreground hover:bg-muted disabled:opacity-40 disabled:pointer-events-none" title="İlk Sayfa">
              <ChevronsLeft className="h-4 w-4" />
            </button>
            <button onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={safeCurrentPage === 1} className="rounded-md border border-input p-2 text-muted-foreground hover:bg-muted disabled:opacity-40 disabled:pointer-events-none" title="Önceki Sayfa">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs font-medium text-foreground px-2">
              <span>Sayfanın</span>
              <select
                value={safeCurrentPage}
                onChange={(e) => setCurrentPage(Number(e.target.value))}
                className="rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer"
              >
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <span>/ {totalPages}</span>
            </div>
            <button onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={safeCurrentPage === totalPages} className="rounded-md border border-input p-2 text-muted-foreground hover:bg-muted disabled:opacity-40 disabled:pointer-events-none" title="Sonraki Sayfa">
              <ChevronRight className="h-4 w-4" />
            </button>
            <button onClick={() => setCurrentPage(totalPages)} disabled={safeCurrentPage === totalPages} className="rounded-md border border-input p-2 text-muted-foreground hover:bg-muted disabled:opacity-40 disabled:pointer-events-none" title="Son Sayfa">
              <ChevronsRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {trashItems.length > 0 && (
        <div id="cöpkutusutablosu" className="rounded-lg border border-border bg-card shadow-sm p-5 space-y-4 mt-8">
          <div className="flex items-center justify-between border-b border-border pb-4 bg-muted/30 -mx-5 -mt-5 p-5">
            <div className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-red-500" />
              <h3 className="text-base font-semibold text-card-foreground">Çöp Kutusu Tablosu</h3>
            </div>
            <span className="rounded-full bg-red-100 text-red-800 px-3 py-1 text-xs font-medium">{trashItems.length} kayıt</span>
          </div>

          <TopScrollTableContainer>
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-muted-foreground">
                  <th className="px-6 py-3 text-xs font-semibold uppercase tracking-wider">İşlemler</th>
                  <th className="px-6 py-3 text-xs font-semibold uppercase tracking-wider">Personel</th>
                  <th className="px-6 py-3 text-xs font-semibold uppercase tracking-wider">Ünvan</th>
                  <th className="px-6 py-3 text-xs font-semibold uppercase tracking-wider">Bölüm</th>
                  <th className="px-6 py-3 text-xs font-semibold uppercase tracking-wider">Eğitim</th>
                  <th className="px-6 py-3 text-xs font-semibold uppercase tracking-wider">Durum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {trashItems.map((item) => (
                  <tr key={item.historyId || item.personnelId} className="hover:bg-muted/50 transition-colors">
                    <td className="px-6 py-4 space-x-2">
                      <button onClick={() => setRecordToPermanentDelete(item)} className="text-red-500 hover:text-red-700 mr-2" title="Kalıcı Sil">
                        <Trash2 className="h-4 w-4 inline" />
                      </button>
                      <button onClick={() => setRecordToRestore(item)} className="text-indigo-600 hover:text-indigo-800" title="Geri Yükle">
                        <RotateCcw className="h-4 w-4 inline" />
                      </button>
                    </td>
                    <td className="px-6 py-4 font-medium text-card-foreground">
                      <span>{toTitleCase(cleanPersonnelName(item.personnelName || ''))}</span>
                      <span className="block text-xs text-muted-foreground">ID: {item.inka_per_id || item.personnelId || '—'}</span>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">{item.title}</td>
                    <td className="px-6 py-4 text-muted-foreground">{item.departmentName}</td>
                    <td className="px-6 py-4 font-medium text-card-foreground">{item.trainings}</td>
                    <td className="px-6 py-4"><StatusBadge status={item.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TopScrollTableContainer>
        </div>
      )}

      {editingRecord && (<EditModal record={editingRecord} onClose={() => setEditingRecord(null)} onSave={async (payload: any) => { await updateHistory(payload); }} />)}
      {historyRecord && (<HistoryModal historyId={historyRecord.historyId} onClose={() => setHistoryRecord(null)} />)}
      {showAssignModal && (
        <AssignModal 
          onClose={() => setShowAssignModal(false)} 
          onSuccess={() => {}} 
        />
      )}
      {certificateRecord && (
        <CertificateModal
          personnelName={toTitleCase(cleanPersonnelName(certificateRecord.personnelName || ''))}
          trainingName={certificateRecord.trainings}
          date={certificateRecord.lastAttemptDate || ''}
          onClose={() => setCertificateRecord(null)}
        />
      )}

      <DeleteConfirmModal isOpen={!!recordToDelete} onClose={() => setRecordToDelete(null)} onConfirm={handleConfirmDelete} personnelName={recordToDelete?.personnelName || ''} />
      <RestoreConfirmModal isOpen={!!recordToRestore} onClose={() => setRecordToRestore(null)} onConfirm={handleConfirmRestore} personnelName={recordToRestore?.personnelName || ''} />
      <PermanentDeleteConfirmModal isOpen={!!recordToPermanentDelete} onClose={() => setRecordToPermanentDelete(null)} onConfirm={handleConfirmPermanentDelete} personnelName={recordToPermanentDelete?.personnelName || ''} />
    </div>
  );
}

function DeleteConfirmModal({ isOpen, onClose, onConfirm, personnelName }: { isOpen: boolean; onClose: () => void; onConfirm: () => void; personnelName: string }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-lg bg-card p-6 shadow-xl border border-border space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600"><AlertCircle className="h-5 w-5" /></div>
          <div>
            <h3 className="text-base font-semibold text-foreground">Silmek istediğinize emin misiniz?</h3>
            <p className="text-sm text-muted-foreground mt-0.5"><span className="font-medium text-foreground">{toTitleCase(cleanPersonnelName(personnelName))}</span> adlı personelin bu eğitim kaydı çöp kutusuna taşınacaktır.</p>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted">İptal</button>
          <button onClick={() => { onConfirm(); onClose(); setTimeout(() => { const el = document.getElementById('cöpkutusutablosu'); if (el) { el.scrollIntoView({ behavior: 'smooth' }); } }, 100); }} className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">Evet, Sil</button>
        </div>
      </div>
    </div>
  );
}

function RestoreConfirmModal({ isOpen, onClose, onConfirm, personnelName }: { isOpen: boolean; onClose: () => void; onConfirm: () => void; personnelName: string }) {
  if (!isOpen) return null;
  return (
    <div className="flex items-center justify-center fixed inset-0 z-50 bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-lg bg-card p-6 shadow-xl border border-border space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600"><RotateCcw className="h-5 w-5" /></div>
          <div>
            <h3 className="text-base font-semibold text-foreground">Geri Yüklemek İstediğinize Emin Misiniz?</h3>
            <p className="text-sm text-muted-foreground mt-0.5"><span className="font-medium text-foreground">{toTitleCase(cleanPersonnelName(personnelName))}</span> adlı personelin bu eğitim kaydı ana tabloya geri yüklenecektir.</p>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted">İptal</button>
          <button onClick={() => { onConfirm(); onClose(); }} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Evet, Geri Yükle</button>
        </div>
      </div>
    </div>
  );
}

function PermanentDeleteConfirmModal({ isOpen, onClose, onConfirm, personnelName }: { isOpen: boolean; onClose: () => void; onConfirm: () => void; personnelName: string }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-lg bg-card p-6 shadow-xl border border-border space-y-4">
        <div className="flex items-center gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600"><AlertCircle className="h-5 w-5" /></div>
          <div>
            <h3 className="text-base font-semibold text-foreground">Kalıcı Olarak Silmek İstediğinize Emin Misiniz?</h3>
            <p className="text-sm text-muted-foreground mt-0.5"><span className="font-medium text-foreground">{toTitleCase(cleanPersonnelName(personnelName))}</span> adlı personelin bu eğitim kaydı kalıcı olarak silinecektir ve geri alınamaz.</p>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted">İptal</button>
          <button onClick={() => { onConfirm(); onClose(); }} className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">Evet, Kalıcı Sil</button>
        </div>
      </div>
    </div>
  );
}