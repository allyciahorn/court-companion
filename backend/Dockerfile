# backend/Dockerfile

# 1. Lightweight Python base image
FROM python:3.11-slim

# 2. Set working directory
WORKDIR /app

# 3. Install system dependencies (if you later need poppler, tesseract, etc, add here)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# 4. Copy dependency file first (better build cache)
COPY requirements.txt /app/requirements.txt

# 5. Install Python dependencies
RUN pip3 install --no-cache-dir -r requirements.txt

# 6. Copy the rest of the backend code
COPY . /app

# 7. Expose port (Cloud Run ignores this, but nice for local)
EXPOSE 8000

# 8. Start FastAPI with Uvicorn
# If your FastAPI app lives in main.py and object is app = FastAPI()
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

