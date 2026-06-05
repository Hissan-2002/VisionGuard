FROM python:3.11-slim-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends \
    cmake \
    build-essential \
    libopenblas-dev \
    liblapack-dev \
    libx11-dev \
    libgtk-3-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY config.py utils.py api.py ./

ENV DATA_DIR=/data
ENV PORT=8000

RUN mkdir -p /data/student_images

EXPOSE 8000

CMD uvicorn api:app --host 0.0.0.0 --port ${PORT}
