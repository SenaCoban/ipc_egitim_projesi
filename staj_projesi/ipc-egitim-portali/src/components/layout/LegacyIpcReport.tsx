import React, { useEffect, useState, useRef, useMemo } from 'react';
import { TOKEN_KEY } from '@/services/baseApi';

interface ReportItem {
  egitim_basligi: string;
  bolum_adi: string;
  ekip: string;
  sicil_no: string | number;
  personel: string;
  ise_giris_tarihi: string;
  is_yeri: string;
  gorev_adi: string;
  kadro: string;
  kadro_durumu: string;
  e_posta: string;
  baslangic_tarih: string;
  bitis_tarih: string;
  sonuc: string;
  calisma_durumu: string;
}

// Tarihi GG/AA/YYYY formatına çeviren yardımcı fonksiyon
const formatDate = (dateStr: string | undefined) => {
  if (!dateStr) return '';
  
  // Eğer cleanDate tanımlıyorsan, split öncesi undefined kontrolü veya güvenli operatör kullanalım:
  const cleanDate = dateStr.split('T')[0]; // Örnek tarih temizleme varsayımı
  
  // TypeScript'e kesinlikle string olduğunu söylemek için ünlem (!) ekleyebiliriz:
  const parts = cleanDate!.split('-');
  
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day}/${month}/${year}`;
  }
  
  return dateStr;
};

export default function LegacyIpcReport() {
  const [data, setData] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    egitim_basligi: '',
    bolum_adi: '',
    ekip: '',
    sicil_no: '',
    personel: '',
    ise_giris_tarihi: '',
    is_yeri: '',
    gorev_adi: '',
    kadro: '',
    kadro_durumu: '',
    e_posta: '',
    baslangic_tarih: '',
    bitis_tarih: '',
    sonuc: '',
    calisma_durumu: '',
  });

  const topScrollRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const [tableWidth, setTableWidth] = useState(0);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);

    fetch('http://127.0.0.1:8000/api/v1/reports/legacy-full', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
      },
    })
      .then((res) => res.json())
      .then((resData) => {
        if (Array.isArray(resData)) {
          setData(resData);
        } else {
          setData([]);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Rapor yüklenirken hata oluştu:", err);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (tableRef.current) {
      setTableWidth(tableRef.current.scrollWidth);
    }
  }, [data]);

  const handleTopScroll = () => {
    if (topScrollRef.current && tableScrollRef.current) {
      tableScrollRef.current.scrollLeft = topScrollRef.current.scrollLeft;
    }
  };

  const handleTableScroll = () => {
    if (topScrollRef.current && tableScrollRef.current) {
      topScrollRef.current.scrollLeft = topScrollRef.current.scrollLeft;
    }
  };

  const handleFilterChange = (key: string, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const filteredData = useMemo(() => {
    return data.filter((item) => {
      const hasNoEducation = (!item.baslangic_tarih && !item.bitis_tarih) || !item.sonuc;

      return Object.entries(filters).every(([key, val]) => {
        if (!val) return true;
        const filterVal = val.toLocaleLowerCase('tr-TR');

        if (key === 'sonuc' && hasNoEducation) {
          return 'hiç almadı'.includes(filterVal);
        }

        if (key === 'baslangic_tarih' && hasNoEducation) {
          return 'hiç almadı'.includes(filterVal);
        }

        if (key === 'bitis_tarih' && hasNoEducation) {
          return 'hiç almadı'.includes(filterVal);
        }

        const itemVal = String(item[key as keyof ReportItem] || '').toLocaleLowerCase('tr-TR');
        return itemVal.includes(filterVal);
      });
    });
  }, [data, filters]);

  return (
    <div className="p-6">
      <div className="mb-4">
        <h1 className="text-xl font-bold text-gray-800">Eski IPC Raporları (Legacy)</h1>
        <p className="text-sm text-gray-500">Geçmiş Eğitim Kayıtları</p>
      </div>

      <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
        
        <div 
          ref={topScrollRef}
          onScroll={handleTopScroll}
          className="overflow-x-auto overflow-y-hidden bg-gray-50 border-b border-gray-200"
          style={{ height: '16px' }}
        >
          <div style={{ width: `${tableWidth || 1600}px`, height: '1px' }}></div>
        </div>

        <div 
          ref={tableScrollRef}
          onScroll={handleTableScroll}
          tabIndex={0}
          aria-label="Legacy IPC Raporları Tablosu"
          className="overflow-x-auto"
        >
          <table ref={tableRef} className="min-w-full divide-y divide-gray-200 text-xs whitespace-nowrap border-collapse">
            <thead className="bg-gray-50">
              <tr>
                {[
                  { key: 'egitim_basligi', label: 'Eğitim Başlığı' },
                  { key: 'bolum_adi', label: 'Bölüm Adı' },
                  { key: 'ekip', label: 'Ekip' },
                  { key: 'sicil_no', label: 'Sicil No' },
                  { key: 'personel', label: 'Personel' },
                  { key: 'ise_giris_tarihi', label: 'İşe Giriş' },
                  { key: 'is_yeri', label: 'İşyeri Tanım' },
                  { key: 'gorev_adi', label: 'Görev Adı' },
                  { key: 'kadro', label: 'Kadro' },
                  { key: 'kadro_durumu', label: 'Kadro Durumu' },
                  { key: 'e_posta', label: 'E-Posta' },
                  { key: 'baslangic_tarih', label: 'Başlangıç' },
                  { key: 'bitis_tarih', label: 'Bitiş' },
                  { key: 'sonuc', label: 'Sonuç' },
                  { key: 'calisma_durumu', label: 'Çalışma Durumu' },
                ].map((col) => (
                  <th key={col.key} className="px-3 py-2 text-left font-medium text-gray-500 uppercase">
                    <div className="flex flex-col gap-1">
                      <span>{col.label}</span>
                      <input
                        type="text"
                        placeholder="Filtrele..."
                        value={filters[col.key as keyof typeof filters]}
                        onChange={(e) => handleFilterChange(col.key, e.target.value)}
                        className="px-2 py-1 text-xs font-normal normal-case border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-gray-800"
                      />
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={15} className="text-center py-6 text-gray-500">Yükleniyor...</td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={15} className="text-center py-6 text-gray-500">Kayıt bulunamadı.</td>
                </tr>
              ) : (
                filteredData.map((item, index) => {
                  const hasNoEducation = (!item.baslangic_tarih && !item.bitis_tarih) || !item.sonuc;
                  
                  const isWorking = (item.calisma_durumu || '').toLocaleUpperCase('tr-TR') === 'ÇALIŞIYOR';
                  
                  // İkisinin de arka planı beyaz (bg-white), çalışanlar kalın siyah, çalışmayanlar kalın soluk (gray-400)
                  const rowBgClass = 'bg-white';
                  const textStyleClass = isWorking ? 'font-bold text-black' : 'font-bold text-gray-400';

                  const rawVal = String(item.kadro_durumu || '').toLocaleUpperCase('tr-TR').trim();
                  const isMavi = rawVal.includes('MAVİ') || rawVal.includes('MAVI');
                  const isBeyaz = rawVal.includes('BEYAZ') || (!isMavi && rawVal !== '');

                  const upperResult = (item.sonuc || '').toLocaleUpperCase('tr-TR').trim();
                  const isPassed = upperResult === 'GEÇTİ';
                  const isFailed = upperResult === 'KALDI';

                  return (
                    <tr key={index} className="transition-colors">
                      <td className={`px-3 py-3 ${rowBgClass} ${textStyleClass}`}>{item.egitim_basligi}</td>
                      <td className={`px-3 py-3 ${rowBgClass} ${textStyleClass}`}>{item.bolum_adi}</td>
                      <td className={`px-3 py-3 ${rowBgClass} ${textStyleClass}`}>{item.ekip}</td>
                      <td className={`px-3 py-3 ${rowBgClass} ${textStyleClass}`}>{item.sicil_no}</td>
                      <td className={`px-3 py-3 ${rowBgClass} ${textStyleClass}`}>{item.personel}</td>
                      <td className={`px-3 py-3 ${rowBgClass} ${textStyleClass}`}>
                        {hasNoEducation ? '-' : formatDate(item.ise_giris_tarihi)}
                      </td>
                      <td className={`px-3 py-3 ${rowBgClass} ${textStyleClass}`}>{item.is_yeri}</td>
                      <td className={`px-3 py-3 ${rowBgClass} ${textStyleClass}`}>{item.gorev_adi}</td>
                      <td className={`px-3 py-3 ${rowBgClass} ${textStyleClass}`}>{item.kadro}</td>
                      
                      <td 
                        className={`px-3 py-3 ${textStyleClass}`}
                        style={{
                          backgroundColor: isMavi ? '#93c5fd' : '#ffffff',
                        }}
                      >
                        {isMavi ? 'MAVİ YAKA' : item.kadro_durumu}
                      </td>

                      <td className={`px-3 py-3 ${rowBgClass} ${textStyleClass}`}>{item.e_posta}</td>
                      
                      <td className={`px-3 py-3 ${rowBgClass} ${textStyleClass}`}>
                        {hasNoEducation ? <span className="font-semibold text-red-700">HİÇ ALMADI</span> : formatDate(item.baslangic_tarih)}
                      </td>

                      <td className={`px-3 py-3 ${rowBgClass} ${textStyleClass}`}>
                        {hasNoEducation ? <span className="font-semibold text-red-700">HİÇ ALMADI</span> : formatDate(item.bitis_tarih)}
                      </td>

                      <td 
                        className={`px-3 py-3 font-medium ${rowBgClass}`}
                        style={{
                          backgroundColor: hasNoEducation ? '#e9d5ff' : isPassed ? '#d1fae5' : isFailed ? '#fee2e2' : '#ffffff',
                        }}
                      >
                        {hasNoEducation ? (
                          <span className="font-semibold text-purple-900">HİÇ ALMADI</span>
                        ) : isPassed ? (
                          <span className={`font-bold ${textStyleClass}`} style={{ color: isWorking ? '#065f46' : '#9ca3af' }}>{item.sonuc}</span>
                        ) : isFailed ? (
                          <span className={`font-bold ${textStyleClass}`} style={{ color: isWorking ? '#991b1b' : '#9ca3af' }}>{item.sonuc}</span>
                        ) : (
                          <span className={textStyleClass}>{item.sonuc}</span>
                        )}
                      </td>

                      <td className={`px-3 py-3 ${rowBgClass} ${textStyleClass}`}>{item.calisma_durumu}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}