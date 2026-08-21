import * as XLSX from 'xlsx';

export interface EgitimVerisi {
  Tarih?: string | number;
  Durum?: string;
  [key: string]: any;
}

export const getExcelData = async (): Promise<EgitimVerisi[]> => {
  try {
    const response = await fetch('/egitimler.xls');
    const arrayBuffer = await response.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) return [];

    // Buraya eklenen ünlem (!) TypeScript'in hatasını tamamen ortadan kaldırır
    const worksheet = workbook.Sheets[sheetName]!;
    
    const jsonData: EgitimVerisi[] = XLSX.utils.sheet_to_json(worksheet);
    return jsonData;
  } catch (error) {
    console.error("Excel dosyası okunurken hata oluştu:", error);
    return [];
  }
};