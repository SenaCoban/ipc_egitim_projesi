FROM python:3.12-slim AS builder

COPY --from=ghcr.io/astral-sh/uv:latest /uv /bin/uv

WORKDIR /myfastapiproject

ENV UV_COMPILE_BYTECODE=1
ENV UV_LINK_MODE=copy

COPY pyproject.toml uv.lock ./

# Bağımlılıkları yükle (Gunicorn'un buraya dahil olduğundan emin olun)
RUN uv sync --frozen --no-install-project --no-dev


FROM python:3.12-slim

WORKDIR /myfastapiproject

COPY --from=builder /myfastapiproject/.venv /myfastapiproject/.venv

# Sanal ortamı PATH'e ekle
# Bu sayede 'gunicorn' komutu direkt .venv/bin/gunicorn'u çalıştırır.
ENV PATH="/myfastapiproject/.venv/bin:$PATH"

COPY . .

EXPOSE 8000

# Gunicorn ile başlatma
# -w 4: 4 adet worker process
# -k uvicorn.workers.UvicornWorker: Worker sınıfı olarak Uvicorn kullan (Hız için şart)
# --bind: Dış dünyaya portu aç
# --access-logfile -: Logları stdout'a (Docker loglarına) bas
CMD ["gunicorn", "app.main:app", \
     "--workers", "4", \
     "--worker-class", "uvicorn.workers.UvicornWorker", \
     "--bind", "0.0.0.0:8000", \
     "--access-logfile", "-", \
     "--error-logfile", "-"]
