# Drift-Watch 🛰️

A production-grade ML Model Monitoring Dashboard featuring real-time data drift detection, performance analytics, and 3D stability visualization.

![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi)
![React](https://img.shields.io/badge/react-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![Threejs](https://img.shields.io/badge/threejs-black?style=for-the-badge&logo=three.js&logoColor=white)

## 🚀 Key Features

- **Drift Detection Engine**: Implements Kolmogorov-Smirnov (KS) test and Population Stability Index (PSI) with 10-bin distribution checking.
- **3D Stability Sphere**: Real-time Three.js visualization of model entropy. Higher drift scores trigger physical "jitter" and color shifts.
- **Automated Alerting**: PostgreSQL triggers automatically generate alerts when accuracy falls below 80%.
- **Retro-Futuristic UI**: High-contrast terminal aesthetic with CRT scanline effects and monospace data density.
- **Deployment Ready**: Fully containerized with Docker and optimized for Railway.app one-click deployment.

## 🛠️ Architecture

```text
Browser → React 19 Frontend (Vite) → FastAPI Backend (Python 3.11)
                ↑                          ↓
          Recharts / R3F               PostgreSQL 16
          Framer Motion                Alembic Migrations
```

## 🚥 Quick Start

### Docker (Recommended)
1. Clone the repository.
2. Configure `.env` from `.env.example`.
3. Run the stack:
   ```bash
   docker-compose up --build
   ```

### Manual Setup
**Backend:**
```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

## 📊 API Summary

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/v1/health` | System health check | No |
| POST | `/api/v1/metrics/ingest` | Ingest new metrics | Yes |
| POST | `/api/v1/drift/check` | Trigger drift analysis | Yes |
| GET | `/api/v1/metrics/{id}` | Historical performance | No |
| POST | `/api/v1/models/retrain/{id}` | Simulate retraining | Yes |

## 🛡️ Security
Write-access endpoints are protected via a mandatory `X-API-Key` header. This ensures only authorized pipelines (CI/CD, ML Ingestion scripts) can modify model states.

---
*Built for ML Reliability Engineers who value both precision and aesthetics.*
