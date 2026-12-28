# MCP-Assisted Self-Healing Text-to-SQL Business Intelligence Engine for SMEs

*Türkçe dokümantasyon için: [README.tr.md](README.tr.md) | Note: The application UI is currently in Turkish.*

**Turkish Title:** *KOBİ'ler için MCP Destekli Kendi Kendini Onaran Text-to-SQL İş Zekâsı Motoru*

> Developed as an undergraduate senior graduation thesis in the **Department of Management Information Systems (Yönetim Bilişim Sistemleri)** at **Karadeniz Technical University (KTÜ)**.

---

## 1. Project Overview

Small and medium-sized enterprises (SMEs) frequently store operational data across relational databases, spreadsheets, and CSV exports, yet lack dedicated data engineering or SQL expertise to extract timely insights. This project provides a natural-language (Turkish) Business Intelligence (BI) engine that translates user questions into executable SQLite queries, visualizes results, and generates executive decision summaries without requiring technical SQL knowledge.

**Target Users:**
- **Operational Managers** (store supervisors, warehouse leads, field managers): real-time stock checks, daily order tracking, and rapid operational lookups.
- **Tactical Managers** (sales, finance, and marketing leads): periodic profitability, category-level sales breakdowns, and customer spending analysis.

**Core Capabilities:**
- Multi-format data ingestion (`.db`, `.sqlite`, `.sql`, `.csv`, `.xlsx`, `.xls`) with automated conversion to SQLite and SME-domain relevance checks.
- Natural-language-to-SQL translation with dynamic schema introspection and automated error recovery.
- Interactive data tables, Recharts visualizations, executive summaries, query history, and print-ready PDF reporting.

---

## 2. Architecture & Key Features

- **MCP-Inspired Dynamic Schema Injection:** Database tables, column names, data types, and foreign-key relationships are introspected at runtime via SQLite `PRAGMA` metadata (`_read_schema`, `_schema_to_text`) and injected into the LLM context alongside categorical sample values.
- **Self-Healing Query Loop (`MAX_RETRIES = 1`):** If a generated SQL query raises a `sqlite3.Error` at runtime, the engine captures the database error message and feeds it back to the model to autonomously repair and re-execute the query (up to 1 retry).
- **Gemini Model Fallback Strategy:** Uses `gemini-3.6-flash` as the primary model with a 20-second request timeout and automatic sequential fallback across `gemini-3.5-flash`, `gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.8-flash`, and `gemini-3.7-flash` on quota, rate-limit, timeout, or availability errors (`400`, `404`, `429`, `500`, `503`, `504`), plus deterministic local SQL fallback for known SME query patterns.
- **Fast-Path Optimization:** Pre-validated quick suggestions (`quick_suggestion_id`) and normalized Turkish SME query patterns bypass LLM inference and execute directly against SQLite with local summary generation.
- **Read-Only SQL Security:** Every query passes a regex-based safety filter (`_is_safe_sql`) that blocks destructive or mutating statements (`DROP`, `DELETE`, `UPDATE`, `INSERT`, `ALTER`, `CREATE`, `TRUNCATE`, `REPLACE`, `ATTACH`, `DETACH`), permitting read-only `SELECT` execution.
- **Multi-Tenant Isolation & IndexedDB Persistence:** User accounts, authentication tokens, uploaded databases, and query histories are isolated per user (`backend/user_data/<user_id>/` locally, or `/tmp/kobi_user_data` in Vercel serverless environments). The frontend mirrors uploaded database files and query history in browser **IndexedDB** (`dbBackupStore.ts`, `historyStore.ts`, with `localStorage` fallback for history) to support automatic restoration across stateless restarts.
- **PDF Reporting:** Query results, charts, SQL statements, and executive summaries can be exported as formatted PDF reports via a dedicated `@media print` view (`ResultDashboard.tsx`).

---

## 3. Tech Stack

### Backend
- **Framework:** Python, FastAPI (`0.111.0`), Uvicorn (`0.30.1`)
- **LLM SDK:** `google-genai` (`1.16.0`)
- **Data Processing:** `pandas` (`2.2.2`), `openpyxl` (`3.1.4`), `python-multipart` (`0.0.9`)
- **Configuration:** `python-dotenv` (`1.0.1`)

### Frontend
- **Framework:** Next.js (`^14.2.5`), React (`^18.3.1`), TypeScript (`^5.5.3`)
- **Styling & Icons:** Tailwind CSS (`^3.4.6`), `lucide-react` (`^0.400.0`), `clsx` (`^2.1.1`)
- **Visualization:** Recharts (`^2.12.7`)

### Database & Persistence
- **Query Engine:** SQLite (`sqlite3`)
- **Server-Side Storage:** Per-user SQLite files and `history.json` (last 100 entries) under `backend/user_data/`, authentication/metadata in `backend/auth.json`
- **Client-Side Persistence:** Browser IndexedDB (`dbBackupStore.ts`, `historyStore.ts`)
- **Deployment Target:** Vercel (`vercel.json` routing `/api/(.*)` to `api/index.py` and `/(.*)` to `frontend/`)

---

## 4. Project Structure

```text
bitirme_tezi/
├── api/
│   └── index.py                  # Vercel serverless entrypoint importing backend/main.py
├── backend/
│   ├── main.py                   # FastAPI app: auth, upload/conversion, schema introspection, Text-to-SQL, self-healing
│   ├── requirements.txt          # Backend Python dependencies
│   └── start.sh                  # Convenience script to install dependencies and start Uvicorn
├── frontend/
│   ├── app/                      # Next.js App Router pages and global styles
│   ├── components/               # UI components (AuthPage, SearchBar, ResultDashboard, AnalyticsChart, DataTable, etc.)
│   ├── lib/                      # API client, AuthContext, IndexedDB stores (dbBackupStore, historyStore), helpers
│   ├── public/                   # Static icons and assets
│   ├── next.config.mjs           # Next.js configuration (60MB body size limit)
│   ├── package.json              # Frontend dependencies and npm scripts
│   └── tailwind.config.ts        # Tailwind CSS configuration
├── create_benchmark_db.py        # Script to generate the 50-question benchmark SQLite database
├── init_db.py                    # Script to initialize the sample SME sales database (kobi_satis.db)
├── run_benchmark.py              # Automated evaluation script for the 50-question benchmark
├── test_questions.json           # Benchmark question set
├── Benchmark_Sonuclari_50_Soru.xlsx # Recorded 50-question benchmark evaluation results
├── requirements.txt              # Root Python dependencies (mirrors backend/requirements.txt)
└── vercel.json                   # Vercel monorepo build and routing configuration
```

---

## 5. Prerequisites & Setup Instructions

### Prerequisites
- **Python:** 3.10+ (3.12 used in development)
- **Node.js:** 18+ and `npm`
- **Google Gemini API Key:** Required for LLM-based Text-to-SQL and executive summaries

### 1. Environment Configuration

Create a `.env` file inside `backend/` (never commit `.env` files or real API keys):

```env
GEMINI_API_KEY=your_api_key_here
```

Optionally, create `frontend/.env.local` if the backend runs on a non-default URL:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

*(If omitted on `localhost`, the frontend defaults to `http://localhost:8000`.)*

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Alternatively, you can run `./backend/start.sh`. On first startup, `backend/user_data/` and `backend/auth.json` are created automatically if not already present.

### 3. Frontend Setup

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

**Available Frontend Scripts (`frontend/package.json`):**
- `npm run dev` — Start the Next.js development server
- `npm run build` — Build the production bundle
- `npm run start` — Start the production server
- `npm run lint` — Run ESLint

---

## 6. Usage Flow

1. **Authenticate:** Register a company account or log in via the authentication screen.
2. **Upload or Select a Database:** Upload a `.db`, `.sqlite`, `.sql`, `.csv`, `.xlsx`, or `.xls` file through the upload modal. Non-SQLite files are converted into SQLite tables, validated for SME domain relevance, and backed up in IndexedDB.
3. **Query in Natural Language:** Enter a Turkish analytical question in the search bar or select one of the dynamically generated quick-suggestion cards.
4. **Inspect Results:** Review the generated SQL query, tabular output, Recharts visualization, and natural-language executive summary.
5. **Export PDF:** Use the print/export action in the result dashboard to generate a formatted PDF report containing the query, summary, chart, and data table.

---

## 7. Benchmark Summary

The system was evaluated against a 50-question SME analytical benchmark (`run_benchmark.py`, `test_questions.json`, `Benchmark_Sonuclari_50_Soru.xlsx`):

- **Execution Accuracy:** 74%
- **Operational Decision Success:** ~90%
- **Average Manual Query Latency:** 13.28 s
- **Self-Healing Triggers:** 0

---

## 8. Author & Academic Context

- **Author:** İclal Aca
- **Institution:** Karadeniz Technical University (KTÜ)
- **Department:** Department of Management Information Systems (Yönetim Bilişim Sistemleri)
- **Date:** December 2026
