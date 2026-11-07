import fastapi
import uvicorn
import sqlite3
import hashlib
import secrets
import os
import shutil
import json
import threading
from pathlib import Path
from datetime import datetime, timedelta, timezone
from fastapi import FastAPI, HTTPException, Header, UploadFile, File, Form, Depends
from fastapi.middleware.cors import CORSMiddleware
from typing import Optional

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
DATA_DIR = Path("./user_data")
AUTH_FILE = Path("./auth.json")

_lock = threading.Lock()

# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(title="Bitirme Tezi API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "https://*.vercel.app"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Startup
# ---------------------------------------------------------------------------
@app.on_event("startup")
async def startup():
    DATA_DIR.mkdir(exist_ok=True)
    if not AUTH_FILE.exists():
        AUTH_FILE.write_text(json.dumps({"users": {}, "sessions": {}}))

# ---------------------------------------------------------------------------
# Helpers — auth.json
# ---------------------------------------------------------------------------
def load_auth() -> dict:
    with _lock:
        return json.loads(AUTH_FILE.read_text(encoding="utf-8"))


def save_auth(data: dict) -> None:
    with _lock:
        AUTH_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def _hash_password(salt: str, password: str) -> str:
    return hashlib.sha256((salt + password).encode()).hexdigest()


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _expires_iso(days: int = 30) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def _create_session(user_id: str) -> str:
    token = secrets.token_urlsafe(32)
    data = load_auth()
    # Remove expired sessions (cleanup)
    now = datetime.now(timezone.utc)
    data["sessions"] = {
        t: s for t, s in data["sessions"].items()
        if datetime.fromisoformat(s["expires_at"]) > now
    }
    data["sessions"][token] = {
        "user_id": user_id,
        "expires_at": _expires_iso(30),
    }
    save_auth(data)
    return token


def get_user_from_token(token: Optional[str]) -> Optional[dict]:
    if not token:
        return None
    data = load_auth()
    session = data["sessions"].get(token)
    if not session:
        return None
    expires_at = datetime.fromisoformat(session["expires_at"])
    if datetime.now(timezone.utc) > expires_at:
        return None
    user = data["users"].get(session["user_id"])
    return user


def _require_user(authorization: Optional[str] = Header(default=None)) -> dict:
    token = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
    user = get_user_from_token(token)
    if user is None:
        raise HTTPException(status_code=401, detail="Geçersiz veya süresi dolmuş oturum.")
    return user


def _get_token_from_header(authorization: Optional[str] = Header(default=None)) -> str:
    if authorization and authorization.startswith("Bearer "):
        return authorization[7:]
    raise HTTPException(status_code=401, detail="Authorization başlığı eksik.")


# ---------------------------------------------------------------------------
# Auth Endpoints
# ---------------------------------------------------------------------------

@app.post("/api/auth/register")
async def register(body: dict):
    email = body.get("email", "").strip().lower()
    password = body.get("password", "")
    company = body.get("company", "").strip()

    if not email or not password:
        raise HTTPException(status_code=400, detail="E-posta ve şifre zorunludur.")

    data = load_auth()

    # Check duplicate email
    for u in data["users"].values():
        if u["email"].lower() == email:
            raise HTTPException(status_code=400, detail="Bu e-posta adresi zaten kayıtlı.")

    salt = secrets.token_hex(16)
    password_hash = _hash_password(salt, password)
    user_id = secrets.token_urlsafe(16)

    # Create user directory
    user_dir = DATA_DIR / user_id
    user_dir.mkdir(parents=True, exist_ok=True)

    new_user = {
        "id": user_id,
        "email": email,
        "company": company,
        "password_hash": password_hash,
        "salt": salt,
        "created_at": _now_iso(),
        "databases": [],
    }
    data["users"][user_id] = new_user
    save_auth(data)

    token = _create_session(user_id)

    return {
        "token": token,
        "user": {"id": user_id, "email": email, "company": company},
    }


@app.post("/api/auth/login")
async def login(body: dict):
    email = body.get("email", "").strip().lower()
    password = body.get("password", "")

    if not email or not password:
        raise HTTPException(status_code=400, detail="E-posta ve şifre zorunludur.")

    data = load_auth()

    user = None
    for u in data["users"].values():
        if u["email"].lower() == email:
            user = u
            break

    if user is None:
        raise HTTPException(status_code=401, detail="E-posta veya şifre hatalı.")

    expected_hash = _hash_password(user["salt"], password)
    if expected_hash != user["password_hash"]:
        raise HTTPException(status_code=401, detail="E-posta veya şifre hatalı.")

    token = _create_session(user["id"])

    return {
        "token": token,
        "user": {"id": user["id"], "email": user["email"], "company": user["company"]},
    }


@app.post("/api/auth/logout")
async def logout(authorization: Optional[str] = Header(default=None)):
    token = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Authorization başlığı eksik.")

    data = load_auth()
    if token in data["sessions"]:
        del data["sessions"][token]
        save_auth(data)

    return {"message": "Başarıyla çıkış yapıldı."}


@app.get("/api/auth/me")
async def me(user: dict = Depends(_require_user)):
    return {
        "user": {"id": user["id"], "email": user["email"], "company": user["company"]},
        "databases": user.get("databases", []),
    }


# ---------------------------------------------------------------------------
# DB Endpoints
# ---------------------------------------------------------------------------

@app.post("/api/db/upload")
async def upload_db(
    file: UploadFile = File(...),
    label: Optional[str] = Form(default=None),
    authorization: Optional[str] = Header(default=None),
):
    # Auth
    token = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
    user = get_user_from_token(token)
    if user is None:
        raise HTTPException(status_code=401, detail="Geçersiz veya süresi dolmuş oturum.")

    # Validate extension
    original_filename = file.filename or ""
    if not original_filename.lower().endswith(".db"):
        raise HTTPException(status_code=400, detail="Sadece .db uzantılı dosyalar yüklenebilir.")

    db_id = secrets.token_urlsafe(16)
    save_filename = f"db_{db_id}.db"
    user_dir = DATA_DIR / user["id"]
    user_dir.mkdir(parents=True, exist_ok=True)
    dest_path = user_dir / save_filename

    # Save file
    try:
        with dest_path.open("wb") as f:
            shutil.copyfileobj(file.file, f)
    finally:
        file.file.close()

    uploaded_at = _now_iso()
    db_label = label.strip() if label else original_filename

    db_record = {
        "id": db_id,
        "filename": original_filename,
        "saved_as": save_filename,
        "label": db_label,
        "uploaded_at": uploaded_at,
    }

    # Persist
    data = load_auth()
    data["users"][user["id"]]["databases"].append(db_record)
    save_auth(data)

    return db_record


@app.get("/api/db/list")
async def list_dbs(user: dict = Depends(_require_user)):
    # Re-read fresh data
    data = load_auth()
    fresh_user = data["users"].get(user["id"], {})
    return {"databases": fresh_user.get("databases", [])}


@app.delete("/api/db/{db_id}")
async def delete_db(db_id: str, user: dict = Depends(_require_user)):
    data = load_auth()
    user_data = data["users"].get(user["id"])
    if user_data is None:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")

    db_record = None
    for db in user_data.get("databases", []):
        if db["id"] == db_id:
            db_record = db
            break

    if db_record is None:
        raise HTTPException(status_code=404, detail="Veritabanı bulunamadı.")

    # Delete file
    file_path = DATA_DIR / user["id"] / db_record["saved_as"]
    if file_path.exists():
        file_path.unlink()

    # Remove record
    user_data["databases"] = [d for d in user_data["databases"] if d["id"] != db_id]
    data["users"][user["id"]] = user_data
    save_auth(data)

    return {"message": "Veritabanı başarıyla silindi."}


# ---------------------------------------------------------------------------
# Run
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
