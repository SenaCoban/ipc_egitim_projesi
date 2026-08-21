import { useRef } from 'react';
import { X, Download } from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import certificateTemplate from '../../assets/sertifika-template.png';

const TURKISH_MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

function formatTurkishDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parseInt(parts[0]!, 10);
  const month = parseInt(parts[1] || '1', 10);
  const day = parseInt(parts[2] || '1', 10);

  const endDate = new Date(year, month - 1, day);
  const dayNumbers: number[] = [];
  for (let i = 2; i >= 0; i--) {
    const d = new Date(endDate);
    d.setDate(d.getDate() - i);
    dayNumbers.push(d.getDate());
  }

  const monthName = TURKISH_MONTHS[endDate.getMonth()];
  return `${dayNumbers.join('-')} ${monthName} ${endDate.getFullYear()}`;
}

interface CertificateModalProps {
  personnelName: string;
  trainingName: string;
  date: string;
  onClose: () => void;
}

export default function CertificateModal({ personnelName, trainingName, date, onClose }: CertificateModalProps) {
  const certRef = useRef<HTMLDivElement>(null);

  const handleDownload = async () => {
    if (!certRef.current) return;
    const canvas = await html2canvas(certRef.current, { scale: 2, useCORS: true });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [canvas.width, canvas.height] });
    pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
    pdf.save(`sertifika_${personnelName.replace(/\s+/g, '_')}.pdf`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-4xl rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
          <h3 className="text-base font-bold text-gray-800">Sertifika Önizleme</h3>
          <div className="flex items-center gap-2">
            <button onClick={handleDownload} className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700">
              <Download className="h-4 w-4" /> PDF İndir
            </button>
            <button onClick={onClose} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-auto flex justify-center">
          <div
            ref={certRef}
            style={{
              position: 'relative',
              width: '760px',
              maxWidth: '100%',
            }}
          >
            <img src={certificateTemplate} alt="Sertifika şablonu" style={{ width: '100%', display: 'block' }} />

            <div
              style={{
                position: 'absolute',
                top: '31%',
                left: '9%',
                right: '9%',
                fontFamily: 'Arial, Helvetica, sans-serif',
                color: '#111827',
              }}
            >
              <p style={{ fontSize: '16px', marginBottom: '14px' }}>
                Sayın <strong>{personnelName}</strong>,
              </p>
              <p style={{ fontSize: '15px', lineHeight: '1.7' }}>
                <strong>{trainingName}</strong> Eğitim Programı'na, <strong>{formatTurkishDate(date)}</strong> tarihlerinde katılarak eğitimi başarıyla tamamlamış ve katılım sertifikasını almaya hak kazanmıştır.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}