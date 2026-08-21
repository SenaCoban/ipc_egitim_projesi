import { useGetTitleRequirementsQuery, useCreateTitleRequirementMutation, useDeleteTitleRequirementMutation } from '@/services/titleRequirementsApi';
import { useGetMeQuery } from '@/services/authApi';
import { Loader2, AlertCircle, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useGetActiveTrainingsQuery } from '@/services/dashboardApi';

// Yetki kontrolü yardımcısı
const hasPermission = (user: any, permission: string) => {
  return user?.permissions?.includes(permission);
};

export default function TitleTrainingRequirements() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { data: requirements, isLoading, error } = useGetTitleRequirementsQuery();
  const { data: user } = useGetMeQuery();
  const { data: activeTrainings = [] } = useGetActiveTrainingsQuery();
  const [createRequirement, { isLoading: isCreating }] = useCreateTitleRequirementMutation();
  const [deleteRequirement] = useDeleteTitleRequirementMutation();
  const [newUnvan, setNewUnvan] = useState('');
  const [newTrainingId, setNewTrainingId] = useState('');

  const canManage = hasPermission(user, 'trainings:manage');
  const handleCreate = async () => {
    if (!newUnvan || !newTrainingId) return;
    await createRequirement({ unvan: newUnvan, training_id: Number(newTrainingId) });
    setNewUnvan('');
    setNewTrainingId('');
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Başlık ve Buton Alanı */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Unvan Eğitim Tanımları</h1>
          <p className="text-sm text-muted-foreground">
            Personel unvanlarına göre zorunlu tutulan eğitimleri buradan yönetebilirsiniz.
          </p>
        </div>
        {canManage && (
          <button 
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Yeni Tanım Ekle
          </button>
        )}
      </div>

      {/* İçerik Alanı */}
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
        <div className="p-6">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span>Yükleniyor...</span>
            </div>
          ) : error ? (
            <div className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              <span>Veriler yüklenirken bir hata oluştu.</span>
            </div>
          ) : !requirements || requirements.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center text-center text-muted-foreground">
              <p>Henüz tanımlı bir unvan eğitimi bulunmuyor.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Unvan</th>
                    <th className="px-4 py-3 font-medium">Eğitim Adı</th>
                    {canManage && <th className="px-4 py-3 font-medium text-right">İşlemler</th>}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {requirements.map((req: any) => (
                    <tr key={req.id} className="hover:bg-muted/50">
                      <td className="px-4 py-3 font-medium">{req.title_name}</td>
                      <td className="px-4 py-3">{req.training_name}</td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => deleteRequirement(req.id)} className="text-destructive hover:underline">Sil</button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-lg bg-card p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Yeni Unvan Eğitimi Tanımı</h3>
              <button onClick={() => setIsModalOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Unvan</label>
              <input value={newUnvan} onChange={(e) => setNewUnvan(e.target.value)} placeholder="Örn: AOI Teknisyeni" className="w-full rounded-md border border-input px-3 py-2 text-sm" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Eğitim</label>
              <select value={newTrainingId} onChange={(e) => setNewTrainingId(e.target.value)} className="w-full rounded-md border border-input px-3 py-2 text-sm">
                <option value="">Eğitim seçiniz...</option>
                {activeTrainings.map((t: any) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </select>
            </div>
            <button onClick={handleCreate} disabled={isCreating} className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {isCreating ? 'Kaydediliyor...' : 'Kaydet'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}