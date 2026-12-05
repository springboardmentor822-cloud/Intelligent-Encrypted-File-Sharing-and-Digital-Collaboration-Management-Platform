
import os
from pathlib import Path
from dotenv import load_dotenv
from supabase import create_client, Client
load_dotenv(Path(__file__).resolve().parent / ".env")

from supabase_storage import supabase, SUPABASE_URL, BUCKET_NAME

print("Project host:", SUPABASE_URL.split("://", 1)[-1].split("/", 1)[0])
print("Storage endpoint:", supabase.storage_url)
print("Bucket:", BUCKET_NAME)

try:
    result = supabase.storage.from_(BUCKET_NAME).list()
    print("SUCCESS: Supabase Storage is connected.")
    print("Items returned:", len(result))
except Exception as e:
    print("ERROR TYPE:", type(e).__name__)
    print("ERROR DETAILS:", str(e))
