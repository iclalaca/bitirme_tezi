## Nasıl Çalıştırılır?

### Terminal 1 — FastAPI Backend

```bash
cd bitirme_tezi/backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Terminal 2 — Next.js Frontend

```bash
cd bitirme_tezi/frontend
npm run dev
```

Tarayıcıda aç: **http://localhost:3000**

---

Backend ilk çalıştığında `backend/user_data/` ve `backend/auth.json` otomatik oluşur.
