// ─────────────────────────────────────────────
//  Karel IPC Eğitim Portalı — Bölüm Yönetimi
// ─────────────────────────────────────────────

import { useMemo, useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import {
  Building2,
  Search,
  Save,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useGetInkaPersonnelQuery, useGetInkaDepartmentsQuery } from '@/services/inkaListApi';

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

  const filtered = personnelList.filter((p) =>
    (p.adsoyad || '').toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr'))
  );

  return (
    <div className="relative text-xs w-72 shrink-0" ref={containerRef}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between rounded-md border border-input bg-background px-3 py-2 cursor-pointer hover:bg-muted/50 transition-colors shadow-sm"
      >
        <span className={cn('truncate font-medium', !selectedPerId && 'text-muted-foreground italic')}>
          {selectedPerId ? selectedPerName || 'Seçilen Sorumlu' : '-- Eğitim Sorumlusu Seçiniz --'}
        </span>
        <span className="text-[10px] text-muted-foreground ml-2">▼</span>
      </div>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1 z-50 w-80 rounded-md border border-border bg-popover text-popover-foreground shadow-md p-1.5 space-y-1.5">
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Personel ismi ile ara..."
            className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <div className="max-h-48 overflow-y-auto space-y-0.5">
            <div
              onClick={() => {
                onChange('');
                setIsOpen(false);
                setQuery('');
              }}
              className="px-2.5 py-2 rounded cursor-pointer hover:bg-muted text-muted-foreground italic"
            >
              -- Eğitim Sorumlusu Seçiniz --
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
                  'px-2.5 py-2 rounded cursor-pointer hover:bg-indigo-50 hover:text-indigo-900 dark:hover:bg-indigo-950 dark:hover:text-indigo-200 truncate',
                  String(selectedPerId) === String(per.per_id) && 'bg-indigo-100 dark:bg-indigo-900 font-semibold'
                )}
              >
                <div className="font-medium">{per.adsoyad}</div>
                <div className="text-[10px] text-muted-foreground truncate">{per.sirket_unvani || 'Unvan belirtilmemiş'}</div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="px-2.5 py-3 text-center text-muted-foreground text-xs">Bu bölümde uygun personel bulunamadı</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
//  Ana Bileşen: Bölüm Yönetimi
// ─────────────────────────────────────────────

export default function DepartmentManagement() {
  const { data: departments = [], isLoading: isDepartmentsLoading } = useGetInkaDepartmentsQuery();
  const { data: allUsers = [], isLoading: isUsersLoading } = useGetInkaPersonnelQuery();

  // Bölüm Eğitim Sorumluları State'i (Başlangıçta localStorage'dan varsa yüklenir)
  const [departmentTrainers, setDepartmentTrainers] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('departmentTrainers');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [departmentSearch, setDepartmentSearch] = useState('');

  // Arama filtresi
  const filteredDepartments = useMemo(() => {
    if (!departmentSearch.trim()) return departments;
    const q = departmentSearch.toLocaleLowerCase('tr');
    return (departments as any[]).filter((d) => (d.aciklama || '').toLocaleLowerCase('tr').includes(q));
  }, [departments, departmentSearch]);

  const setTrainerFor = (bolumId: string, perId: string) => {
    setDepartmentTrainers((prev) => ({ ...prev, [bolumId]: perId }));
  };

  const handleSaveAll = () => {
    // Seçilen sorumluları tarayıcı hafızasına kaydediyoruz ki Eğitim Oluştur sayfası okuyabilsin
    localStorage.setItem('departmentTrainers', JSON.stringify(departmentTrainers));
    toast.success('Bölüm eğitim sorumluları başarıyla kaydedildi!');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Üst Bilgi ve Kaydet Butonu */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-card p-6 rounded-lg border border-border shadow-sm">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Bölüm & Eğitim Sorumlusu Yönetimi</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Bölümleri görüntüleyin ve her bölüm için kendi departmanındaki personeller arasından eğitim sorumlularını atayın.
          </p>
        </div>
        <button
          onClick={handleSaveAll}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors shrink-0"
        >
          <Save className="h-4 w-4" />
          Değişiklikleri Kaydet
        </button>
      </div>

      {/* Arama Alanı ve İstatistik */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-card px-6 py-4 rounded-lg border border-border shadow-sm">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={departmentSearch}
            onChange={(e) => setDepartmentSearch(e.target.value)}
            placeholder="Bölüm ara..."
            className="w-full rounded-md border border-input bg-background pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="text-xs font-medium text-muted-foreground">
          Toplam Bölüm: <span className="font-bold text-foreground">{departments.length}</span>
        </div>
      </div>

      {/* Bölüm Listesi Tablosu */}
      <div className="rounded-lg border border-border bg-card shadow-sm overflow-x-auto">
        {/* Tablo Başlığı */}
        <div className="grid grid-cols-12 bg-muted/60 px-6 py-3 border-b border-border text-xs font-bold text-muted-foreground uppercase tracking-wider min-w-[700px]">
          <div className="col-span-6">BÖLÜM ID / ADI</div>
          <div className="col-span-5">ATANAN EĞİTİM SORUMLUSU</div>
          <div className="col-span-1 text-right">DURUM</div>
        </div>

        {/* Tablo İçeriği */}
        <div className="divide-y divide-border min-w-[700px]">
          {isDepartmentsLoading || isUsersLoading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : filteredDepartments.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm">
              Aradığınız kriterlere uygun bölüm bulunamadı.
            </div>
          ) : (
            filteredDepartments.map((dept: any) => {
              const currentTrainerId = departmentTrainers[dept.bolum_id] || '';
              const selectedTrainerObj = (allUsers as any[]).find(
                (u) => String(u.per_id) === String(currentTrainerId)
              );

              // SADECE İLGİLİ BÖLÜME AİT PERSONELLER (Stajyerler hariç)
              const departmentPersonnel = (allUsers as any[]).filter((per) => {
                const sameDept = String(per.bolum_id) === String(dept.bolum_id);
                const title = (per.sirket_unvani || '').toLocaleLowerCase('tr');
                const isNotIntern = !title.includes('stajyer');
                return sameDept && isNotIntern;
              });

              const isAssigned = Boolean(currentTrainerId);

              return (
                <div key={dept.bolum_id} className="grid grid-cols-12 items-center px-6 py-4 hover:bg-muted/30 transition-colors">
                  {/* Sol: Bölüm Bilgisi */}
                  <div className="col-span-6 flex items-start gap-3">
                    <div className="p-2 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        {dept.aciklama}
                      </p>
                      <span className="text-xs text-muted-foreground font-mono">
                        ID: {dept.bolum_id}
                      </span>
                    </div>
                  </div>

                  {/* Orta: Sorumlu Seçim Dropdown'ı */}
                  <div className="col-span-5">
                    <SearchableTrainerSelect
                      personnelList={departmentPersonnel}
                      selectedPerId={currentTrainerId}
                      selectedPerName={selectedTrainerObj?.adsoyad}
                      onChange={(perId) => setTrainerFor(dept.bolum_id, perId)}
                    />
                  </div>

                  {/* Sağ: Atama Durum Rozeti */}
                  <div className="col-span-1 text-right">
                    {isAssigned ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                        Atandı
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                        Atama Bekliyor
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}