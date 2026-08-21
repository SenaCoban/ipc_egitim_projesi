import pandas as pd

# Masaüstüne kaydettiğimiz dosyanın yolu
excel_path = r"C:\Users\sena.coban.KAREL\Desktop\legacy_egitimler.xls"

# Excel dosyasını okuyoruz
df = pd.read_excel(excel_path)

print("Excel başarıyla okundu!")
print("Toplam satır sayısı:", len(df))
print("Sütunlar:", df.columns.tolist())
print(df.head(3))