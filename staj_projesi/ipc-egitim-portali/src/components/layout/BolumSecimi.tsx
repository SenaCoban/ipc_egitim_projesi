/**
 * ============================================================
 *  BolumSecimi.tsx — Eğitim Oluştur akışında kullanılacak
 *  Bölüm seçimi + Eğitim Sorumlusu atama bileşeni
 * ============================================================
 */

import { useState, useMemo, useEffect } from 'react';
import { Building2, UserCheck, Search, Check } from 'lucide-react';
import {
  useGetInkaDepartmentsQuery,
  useGetInkaPersonnelQuery,
} from '@/services/inkaListApi';

// TODO: Gerçek varsayılan 4 bölümün ID'leriyle güncelle
const DEFAULT_SELECTED_DEPARTMENT_IDS = ['4', '14', '17', '23'];

export interface SelectedDepartment {
  bolum_id: string;
  per_id: string; // seçilen eğitim sorumlusu (boşsa henüz atanmamış)
}

interface BolumSecimiProps {
  value: SelectedDepartment[];
  onChange: (selected: SelectedDepartment[]) => void;
}

export default function BolumSecimi({ value, onChange }: BolumSecimiProps) {
  const { data: departmentsData, isLoading: isDeptLoading } = useGetInkaDepartmentsQuery();
  const { data: personnelData, isLoading: isPersonnelLoading } = useGetInkaPersonnelQuery();

  const departments = useMemo(() => {
    if (Array.isArray(departmentsData)) return departmentsData;
    if (departmentsData && typeof departmentsData === 'object' && 'items' in departmentsData) {
      return (departmentsData as any).items || [];
    }
    return [];
  }, [departmentsData]);

  const personnel = useMemo(() => {
    if (Array.isArray(personnelData)) return personnelData;
    if (personnelData && typeof personnelData === 'object' && 'items' in personnelData) {
      return (personnelData as any).items || [];
    }
    return [];
  }, [personnelData]);

  const [searchTerm, setSearchTerm] = useState('');

  // İlk yüklemede 4 varsayılan bölümü otomatik seçili getir
  useEffect(() => {
    if (departments.length > 0 && value.length === 0) {
      const defaults = departments
        .filter((d: any) => DEFAULT_SELECTED_DEPARTMENT_IDS.includes(String(d.bolum_id || d.id)))
        .map((d: any) => ({ bolum_id: String(d.bolum_id || d.id), per_id: '' }));
      if (defaults.length > 0) onChange(defaults);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [departments]);

  const filteredDepartments = useMemo(() => {
    if (!searchTerm.trim()) return departments;
    const q = searchTerm.toLocaleLowerCase('tr');
    return departments.filter((d: any) =>
      (d.aciklama || d.bolum_adi || '').toLocaleLowerCase('tr').includes(q)
    );
  }, [departments, searchTerm]);

  const isSelected = (bolumId: string) => value.some((v) => v.bolum_id === bolumId);

  const getTrainerFor = (bolumId: string) =>
    value.find((v) => v.bolum_id === bolumId)?.per_id || '';

  const toggleDepartment = (bolumId: string) => {
    if (isSelected(bolumId)) {
      onChange(value.filter((v) => v.bolum_id !== bolumId));
    } else {
      onChange([...value, { bolum_id: bolumId, per_id: '' }]);
    }
  };

  const setTrainer = (bolumId: string, perId: string) => {
    onChange(
      value.map((v) => (v.bolum_id === bolumId ? { ...v, per_id: perId } : v))
    );
  };

  if (isDeptLoading || isPersonnelLoading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-bold text-foreground">Bölüm Seçimi</h3>
        <p className="text-sm text-muted-foreground">
          Bu eğitimin uygulanacağı bölümleri seçin. Varsayılan bölümler otomatik işaretlenmiştir,
          dilediğiniz kadar bölüm ekleyebilirsiniz.
        </p>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Bölüm ara..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full rounded-md border border-input bg-background pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <div className="text-xs text-muted-foreground font-medium">
        Seçili Bölüm: <span className="font-bold text-foreground">{value.length}</span>
      </div>

      <div className="rounded-lg border border-border bg-card shadow-sm max-h-[420px] overflow-y-auto divide-y divide-border">
        {filteredDepartments.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted-foreground">
            Bölüm bulunamadı.
          </div>
        ) : (
          filteredDepartments.map((dept: any, index: number) => {
            const bolumId = String(dept.bolum_id || dept.id || index);
            const deptName = dept.aciklama || dept.bolum_adi || 'Bilinmeyen Bölüm';
            const selected = isSelected(bolumId);
            const trainerId = getTrainerFor(bolumId);

            return (
              <div
                key={bolumId}
                className={`flex items-center gap-3 p-3 transition-colors ${
                  selected ? 'bg-indigo-50/50' : 'hover:bg-muted/30'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleDepartment(bolumId)}
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'border-input bg-background'
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" />}
                </button>

                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-indigo-50 text-indigo-600 shrink-0">
                  <Building2 className="h-4 w-4" />
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-foreground truncate">{deptName}</p>
                  <span className="text-xs text-muted-foreground font-mono">ID: {bolumId}</span>
                </div>

                {selected && (
                  <div className="flex items-center gap-2 w-64 shrink-0">
                    <UserCheck className="h-4 w-4 text-muted-foreground shrink-0" />
                    <select
                      value={trainerId}
                      onChange={(e) => setTrainer(bolumId, e.target.value)}
                      className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer"
                    >
                      <option value="">-- Sorumlu Seçiniz --</option>
                      {personnel.map((per: any) => (
                        <option key={per.per_id || per.id} value={per.per_id || per.id}>
                          {per.adsoyad || per.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}