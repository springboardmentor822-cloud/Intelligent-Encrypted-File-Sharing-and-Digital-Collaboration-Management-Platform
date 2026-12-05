
import os
from pathlib import Path

from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv(Path(__file__).resolve().parent / ".env")

SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "").strip()
BUCKET_NAME = "trustshare-files"

if not SUPABASE_URL or not SUPABASE_KEY:
    raise RuntimeError(
        "SUPABASE_URL and SUPABASE_KEY must be set in backend/.env"
    )

# Use the project base URL, not a REST or Storage endpoint.
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)


def upload_encrypted_file(storage_path: str, encrypted_data: bytes):
    return supabase.storage.from_(BUCKET_NAME).upload(
        path=storage_path,
        file=encrypted_data,
        file_options={
            "content-type": "application/octet-stream",
            "upsert": "true",
        },
    )


def download_encrypted_file(storage_path: str) -> bytes:
    return supabase.storage.from_(BUCKET_NAME).download(storage_path)


def delete_stored_file(storage_path: str):
    return supabase.storage.from_(BUCKET_NAME).remove([storage_path])
