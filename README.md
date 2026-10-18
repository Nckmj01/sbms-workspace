# Student Beneficiary Management System (SBMS)

An enterprise-grade entity resolution and beneficiary management system, built with a decoupled microservices architecture to support scalable active learning and real-time duplicate detection.

## Architecture

- **`backend-api/` (Node.js/Express):** Core web server, handles user authentication, PostgreSQL database operations, and API routing.
- **`ml-service/` (Python/FastAPI):** Dedicated machine learning microservice hosting the Random Forest champion model for real-time inference and active learning retraining.
- **`frontend-vue/` (Vue.js):** The client-facing user interface for Beneficiary Officers (to be implemented in Sprint 4).

## Local Development Setup

### 1. Core Backend (Node.js)
```bash
cd backend-api
npm install
# Copy .env.example to .env and add your PostgreSQL credentials
npm start
```

### 2. Machine Learning API (Python)
```bash
cd ml-service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## Docker Deployment
To spin up the entire microservices cluster via Docker Compose:
```bash
docker-compose up --build
```
