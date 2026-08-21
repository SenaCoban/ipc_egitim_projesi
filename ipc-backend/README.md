# Proje Hakkında

Bu yapı gelecekte geliştirilecek projelere bir template oluşturması için oluşturulmuştur. 
Genel olarak FastAPI yapısının ORM olarak kullanımını sağlamayı amaçlar.

Modern ve performanslı Python deneyimi için uv, unicorn, gunicorn, pydantic ve sqlmodel gibi teknolojileri kullanır.

Genel olarak örnekler User isimli modeller üzerinden gösterilmiştir. User örnek çeşitliliği ve kapsam olarak daha iyi senaryolar sunabiliyor.

# Dosya Yapısı

## app/api
'lar, api versiyonları (v1/endpoints/transfer.py).
Controller sınıfları.
Rest Endpointleri (Get, Post, Update, Delete) burada yer alır.

## app/core
Veritabanı motorları, ayarlar, güvenlik ayarları

## app/repositories
(DAO/Repository - Veri Erişim Nesneleri)
Bu katman, verinin veritabanı ile olan etkileşimini yönetir. SQL sorgularının yazılması, veritabanı oturumunun (session) yönetilmesi, commit ve rollback işlemlerinin yapılması bu katmanın sorumluluğundadır.
Veri "nasıl kaydedilmeli?" Burada veritabanı motoruyla (Oracle/TimeScale) konuşan asıl iş mantığı yer alır.

## app/models
ORM modelleri
Mümkün oldukça SQLModel sınıfı kullanılarak oluşturulan Entity sınıfları.
SQLModel yetersiz kaldığında SQLAlchemy kullanılabilir.

## app/schemas
(DTO - Veri Taşıma Nesneleri)
Bu katman, verinin dış dünya (istemci) ile olan kontratını belirler. Pydantic modelleri kullanılarak verinin nasıl alınacağı (validation/doğrulama) ve nasıl gönderileceği (serialization/serileştirme) burada tanımlanır. Örneğin, veritabanınızda 20 sütun olabilir ama schemas ile istemciye sadece 5 sütun gösterebilirsiniz.
Veri "neye benzemeli?" Burada sadece verinin tipini ve kurallarını tanımlarsınız.

## app/services
İş mantığı (Business Logic): Filtreleme ve transfer orkestrasyonu

## app/tests
Senaryolara uygun hazırlanmış birim testleri içerir.

## app/main.py
Uygulamanın entrypointi, ana sınıf. FastAPI bu dosyanın olduğu yolda çalıştırılmalı.

## .python-version
kullanılan python interpreterın versiyonu

## pyproject.toml
uygulama versiyon bilgileri, kütüphane-dependency bilgileri burada yer alır. (application.properties)
örnek yapı:

    [project]
    name = "fastapi-app"
    version = "0.1.0"
    description = "FastAPI SQLModel Project"
    dependencies = [
        "fastapi",
        "sqlmodel",
        "uvicorn",
        "pydantic-settings",
        "oracledb",
    ]

    [tool.uv]
    dev-dependencies = [
        "pytest",
        "httpx",
    ]   

## .env
geliştirme ortamı kullanıcı adı, şifre gibi gizli kalması gereken bilgileri içerir.

## Dockerfile
Kodların dockerize edilmesi için gereken configürasyonları içerir.

## docker-compose.yml
Docker servisleri orkestrasyonu için configürasyonları içerir. Lokal testler için kullanılabilir.

## .gitignore
git-bitbucket'a gönderilmesi istenmeyen dosya-klasörlerin adlarını içerir. Örn: .env, .venv vs.

## .dockerignore
Uygulama dockerize yapılırken hariç tutulmak istenen dosya-klasör isimlerini içerir.

## .venv/
Python kütüphanelerini (dependencyleri) içeren klasör.

# Uygulama Çalıştırma

## Dependencyleri Yükleme
Aşağıdaki komutları sırayla uygulayın.

    cd /home/{user}/myfastapiproject
    uv init

Böylece bir pyproject.toml dosyası oluşur.

    uv add fastapi sqlmodel uvicorn pydantic-settings oracledb 

pyproject.toml dosyasına SQLModel, FastAPI ve veritabanı sürücülerini (Oracle için oracledb) ekler ve kütüphaneleri indirir. 
Ayrıca bir uv.lock dosyası otomatik oluşur. Bu dosya, projenin her ortamda (geliştirme, test, üretim) tam olarak aynı paket sürümleriyle çalışmasını garanti eder.

    uv sync

Bu komut, pyproject.toml içindeki listeyi kontrol eder, eksik paketleri yükler ve sanal ortamı (.venv) dosyalarla tam uyumlu hale getirir.
Bağımlılıkları kilitler ve sanal ortama yükler.

## Birim Test Modu
Kod kalitesini artırmak ve test süreçlerini yönetmek için sadece geliştirme ortamında kullanılacak paketleri --dev bayrağı ile ekleyebilirsiniz:

    cd /home/{user}/myfastapiproject
    uv add --dev pytest httpx
    uv run pytest

## Geliştirme Modu
    Backend;
    uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

    Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass;.venv\Scripts\Activate.ps1;python -m uvicorn app.main:app --reload

    Frontend;
    Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass; cd frontend; npm run dev

### Swagger doküman adresi

    http://localhost:8000/docs

app/
├── api/                    # API routes
│   ├── v1/
│   │   ├── endpoints/
│   │   │   ├── health_check.py
│   │   │   └── users.py
│   │   └── router.py
│   └── dependencies.py     # Shared dependencies
├── core/                   # Core configuration
│   ├── config.py
│   ├── security.py
│   ├── exceptions.py
│   └── database.py
├── models/                 # Database models
│   ├── user.py
│   └── team.py
├── schemas/                # Pydantic schemas
│   ├── user/
│   │   ├── user_create.py
│   │   ├── user_response.py
│   │   ├── user_update.py
│   │   └── user.py
│   │── team/
│   │   ├── team_create.py
│   │   ├── team_response.py
│   │   ├── team_update.py
│   │   └── team.py
├── services/               # Business logic
│   └── user_service.py
├── repositories/           # Data access
│   ├── user_repository.py
│   └── base_repository.py
└── main.py                 # Application entry


# Hatalar

## Linux Thick Mode Setup

Oracle Thick mode için Linux ortamında Oracle Instant Client 64-bit kütüphaneleri kurulu olmalı ve `libclntsh.so` sistem tarafından bulunabilmelidir.

1. Ön gereksinimler:

    sudo apt-get update && sudo apt-get install -y libaio1 unzip

2. Oracle Instant Client Basic (64-bit, zip) paketini indirip açın. Örnek hedef:

    /opt/oracle/instantclient_23_5

3. Kütüphane yolunu linker'a tanıtın:

    echo /opt/oracle/instantclient_23_5 | sudo tee /etc/ld.so.conf.d/oracle-instantclient.conf
    sudo ldconfig

4. Doğrulama:

    ldconfig -p | grep libclntsh

5. Uygulamayı yeniden başlatın:

    uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8001

Notlar:
- `.env` içinde `ORACLE_SYNC_URL` değerini `oracle+oracledb://...` formatında kullanın.
- `ORACLE_THICK_MODE=true` olmalı; istekler sync route ile FastAPI/Starlette threadpool üzerinde çalışır.
- Tablo oluşturma scripti thick mode başlatır; `libclntsh.so` bulunamazsa `DPI-1047` hatası alınır.

## Sync runtime + Starlette native threadpool

Bu projede API istekleri **sync** çalışır. FastAPI/Starlette sync endpoint'leri native threadpool ile çalıştırır; bu yapı Oracle thick mode ile uyumludur.

1. API runtime sync çalışır (thick mode). Uygulamayı başlatın:

    uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8001

2. `DPY-3015` alırsanız thick mode'un yüklenmediğini kontrol edin (`ORACLE_THICK_MODE=true`, `ORACLE_CLIENT_LIB_DIR` doğru yol).

## Thick Mode Sorun Giderme
1- `DPY-3015` hatası alırsanız, uygulamanın thin mode ile açıldığını gösterir. `.env` içinde `ORACLE_THICK_MODE=true` olduğundan emin olun.

2- `ORACLE_CLIENT_LIB_DIR` yolunun Instant Client dizinini gösterdiğini ve `libclntsh.so` dosyasının erişilebilir olduğunu doğrulayın.

3- Uygulamayı yeniden başlatın ve bağlantıyı doğrulamak için `python test_db.py` çalıştırın.

## Swagger'da veri gelirken önyüzde gelmemesi-CORS (Cross-Origin Resource Sharing) problemi
Araştırırken tarayıcının, güvenlik nedeniyle farklı origin’lerden fetch yapılmasına izin vermediği (CORS) görüldü, main.py içine middleware eklendi.
from fastapi.middleware.cors import CORSMiddleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,       # izin verilen originler
    allow_credentials=True,
    allow_methods=["*"],         # GET, POST, PUT, DELETE vs
    allow_headers=["*"],         # tüm headerlar
)
