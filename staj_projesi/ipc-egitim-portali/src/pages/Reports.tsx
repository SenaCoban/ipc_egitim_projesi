import React, { useMemo, useState } from 'react';
import { useGetLegacyFullReportQuery, useGetGuncelReportQuery } from '@/services/reportsApi';
import { STATUS_TR_MAP } from '@/services/trainingApi';

interface ReportItem {
  personel_id: string;
  ad_soyad: string;
  bolum: string;
  takim: string;
  egitim_adi: string;
  tarih: string;
  durum: 'Geçti' | 'Kaldı' | 'Yenilemedi/Süresi Doldu';
}

const LEGACY_COLUMNS: [string, string][] = [
  ['egitim_basligi', 'EĞİTİM BAŞLIĞI'],
  ['bolum_adi', 'BÖLÜM ADI'],
  ['ekip', 'EKİP'],
  ['sicil_no', 'SİCİL NO'],
  ['personel', 'PERSONEL'],
  ['ise_giris_tarihi', 'İŞE GİRİŞ TARİHİ'],
  ['is_yeri', 'İŞ YERİ'],
  ['gorev_adi', 'GÖREV ADI'],
  ['kadro', 'KADRO'],
  ['kadro_durumu', 'KADRO DURUMU'],
  ['e_posta', 'E-POSTA'],
  ['baslangic_tarih', 'BAŞLANGIÇ TARİHİ'],
  ['bitis_tarih', 'BİTİŞ TARİHİ'],
  ['sonuc', 'SONUÇ'],
  ['calisma_durumu', 'ÇALIŞMA DURUMU'],
];

function durumBadgeClass(durum: string) {
  const upper = (durum || '').toLocaleUpperCase('tr');
  if (upper.includes('GEÇ')) return 'bg-green-100 text-green-800';
  if (upper.includes('KALD')) return 'bg-red-100 text-red-800';
  if (upper.includes('ALMAD')) return 'bg-purple-100 text-purple-800';
  return 'bg-gray-100 text-gray-800';
}

interface CombinedRow {
  kaynak: 'Legacy' | 'Güncel';
  egitim: string;
  personel: string;
  bolum: string;
  ekip: string;
  sicilNo: string;
  durum: string;
  tarih: string;
}

export default function LegacyReports() {
  const [activeTab, setActiveTab] = useState<'legacy' | 'guncel' | 'birlesik'>('legacy');

  // Birleşik sekmesi açıkken iki sorguyu da çekiyoruz, diğer sekmelerde
  // sadece o sekmeye ait sorguyu çekiyoruz (gereksiz istek yapmamak için).
  const { data: reports = [], isLoading: loading } = useGetLegacyFullReportQuery(undefined, {
    skip: activeTab === 'guncel',
  });
  const { data: guncelReports = [], isLoading: guncelLoading } = useGetGuncelReportQuery(undefined, {
    skip: activeTab === 'legacy',
  });

  const [filters, setFilters] = useState<Record<string, string>>({});
  const setFilter = (key: string, value: string) => setFilters((prev) => ({ ...prev, [key]: value }));

  const filteredReports = reports.filter((item) => {
    return Object.entries(filters).every(([key, val]) => {
      if (!val) return true;
      const cellVal = String((item as any)[key] ?? '').toLocaleLowerCase('tr');
      return cellVal.includes(val.toLocaleLowerCase('tr'));
    });
  });

  const combinedRows = useMemo<CombinedRow[]>(() => {
    const fromLegacy: CombinedRow[] = reports.map((item) => ({
      kaynak: 'Legacy',
      egitim: String((item as any).egitim_basligi ?? ''),
      personel: String((item as any).personel ?? ''),
      bolum: String((item as any).bolum_adi ?? ''),
      ekip: String((item as any).ekip ?? ''),
      sicilNo: String((item as any).sicil_no ?? ''),
      durum: String((item as any).sonuc ?? ''),
      tarih: String((item as any).baslangic_tarih ?? ''),
    }));
    const fromGuncel: CombinedRow[] = guncelReports.map((item) => ({
      kaynak: 'Güncel',
      egitim: String((item as any).egitim ?? ''),
      personel: String((item as any).personel_adi ?? ''),
      bolum: String((item as any).bolumu ?? ''),
      ekip: String((item as any).ekip ?? ''),
      sicilNo: String((item as any).sicil_no ?? ''),
      durum: String((item as any).durum ?? ''),
      tarih: String((item as any).mail_tarihi ?? ''),
    }));
    return [...fromGuncel, ...fromLegacy];
  }, [reports, guncelReports]);

  const [combinedFilter, setCombinedFilter] = useState('');
  const filteredCombinedRows = combinedRows.filter((row) => {
    if (!combinedFilter) return true;
    const q = combinedFilter.toLocaleLowerCase('tr');
    return (
      row.egitim.toLocaleLowerCase('tr').includes(q) ||
      row.personel.toLocaleLowerCase('tr').includes(q) ||
      row.bolum.toLocaleLowerCase('tr').includes(q) ||
      row.ekip.toLocaleLowerCase('tr').includes(q) ||
      row.sicilNo.toLocaleLowerCase('tr').includes(q) ||
      row.durum.toLocaleLowerCase('tr').includes(q)
    );
  });

  return (
    <div className="p-6">
      <div className="flex items-center gap-3 mb-4">
        <button
          onClick={() => setActiveTab('legacy')}
          className={`text-xl font-bold ${activeTab === 'legacy' ? 'text-gray-800 underline' : 'text-gray-400'}`}
        >
          Eski IPC Raporları (Legacy)
        </button>
        <button
          onClick={() => setActiveTab('guncel')}
          className={`text-xl font-bold ${activeTab === 'guncel' ? 'text-gray-800 underline' : 'text-gray-400'}`}
        >
          Güncel Raporlar
        </button>
        <button
          onClick={() => setActiveTab('birlesik')}
          className={`text-xl font-bold ${activeTab === 'birlesik' ? 'text-gray-800 underline' : 'text-gray-400'}`}
        >
          Tüm Raporlar (Birleşik)
        </button>
      </div>
      <p className="text-sm text-gray-500 mb-4">
        {activeTab === 'legacy'
          ? 'Geçmiş eğitim kayıtları, personel ID, bölüm, takım ve durum filtreleriyle listelenmektedir.'
          : activeTab === 'guncel'
          ? 'Eğitim Oluştur ekranından gönderilen duyuruların kişi bazlı kaydı.'
          : 'Eski ve güncel eğitim kayıtlarının tek tabloda birleştirilmiş görünümü.'}
      </p>

      {activeTab === 'legacy' ? (
        loading ? (
          <div className="p-6 text-white">Yükleniyor...</div>
        ) : (
      <div className="bg-white shadow rounded-lg overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {LEGACY_COLUMNS.map(([key, label]) => (
                <th key={key} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  <div>{label}</div>
                  <input
                    type="text"
                    value={filters[key] || ''}
                    onChange={(e) => setFilter(key, e.target.value)}
                    placeholder="Filtrele..."
                    className="mt-1 w-full rounded border border-gray-300 px-2 py-1 text-xs font-normal normal-case text-gray-700 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                    onClick={(e) => e.stopPropagation()}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredReports.map((item, index) => {
              const calisiyorMu = (item as any).calisma_durumu === 'Çalışıyor';
              const rowClass = calisiyorMu ? 'font-semibold text-gray-900' : 'text-gray-400';
              return (
              <tr key={index} className={rowClass}>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).egitim_basligi}</td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).bolum_adi}</td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).ekip}</td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).sicil_no}</td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).personel}</td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).ise_giris_tarihi}</td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).is_yeri}</td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).gorev_adi}</td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).kadro}</td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).kadro_durumu}</td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).e_posta}</td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).baslangic_tarih}</td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).bitis_tarih}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  {(() => {
                    const sonuc = (item as any).sonuc;
                    return (
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${durumBadgeClass(sonuc)}`}>
                        {sonuc}
                      </span>
                    );
                  })()}
                </td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm ${rowClass}`}>{(item as any).calisma_durumu}</td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
        )
      ) : activeTab === 'guncel' ? (
        guncelLoading ? (
        <div className="p-6 text-white">Yükleniyor...</div>
      ) : (
        <div className="bg-white shadow rounded-lg overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">PERSONEL</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">ÜNVANI</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">BÖLÜMÜ</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">TAKIMI</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">EĞİTİM</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">DURUM</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">SİCİL NO</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">EKİP</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">İŞE GİRİŞ</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">İŞYERİ</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">GÖREV ADI</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">KADRO DURUMU</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">MAİL TARİHİ</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {guncelReports.map((item, index) => (
                <tr key={index}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{(item as any).personel_adi}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(item as any).unvani}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(item as any).bolumu}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(item as any).takimi}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(item as any).egitim}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    {(() => {
                      const durum = (item as any).durum;
                      return (
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${durumBadgeClass(durum)}`}>
                          {durum}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(item as any).sicil_no}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(item as any).ekip}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(item as any).ise_giris}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(item as any).isyeri}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(item as any).gorev_adi}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(item as any).kadro_durumu}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(item as any).mail_tarihi}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )
      ) : (
        // ─── BİRLEŞİK (Legacy + Güncel) ───
        loading || guncelLoading ? (
          <div className="p-6 text-white">Yükleniyor...</div>
        ) : (
          <div>
            <input
              type="text"
              value={combinedFilter}
              onChange={(e) => setCombinedFilter(e.target.value)}
              placeholder="Eğitim, personel, bölüm, ekip, sicil no veya durum ara..."
              className="mb-3 w-full max-w-md rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400"
            />
            <div className="bg-white shadow rounded-lg overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">KAYNAK</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">EĞİTİM</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">PERSONEL</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">BÖLÜM</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">EKİP</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">SİCİL NO</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">DURUM</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">TARİH</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredCombinedRows.map((row, index) => (
                    <tr key={index}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <span
                          className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                            row.kaynak === 'Legacy' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {row.kaynak}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{row.egitim}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{row.personel}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{row.bolum}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{row.ekip}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{row.sicilNo}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${durumBadgeClass(row.durum)}`}>
                          {row.durum}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{row.tarih}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>
  );
}