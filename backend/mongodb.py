
import os
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient

# Load backend/.env
env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(env_path)

MONGODB_URL = os.getenv("MONGODB_URL")

client = None
database = None
activity_collection = None
audit_collection = None
security_collection = None

try:
    if not MONGODB_URL:
        raise RuntimeError("MONGODB_URL is not configured")

    # Use the normal Windows DNS configuration.
    client = MongoClient(
        MONGODB_URL,
        serverSelectionTimeoutMS=10000
    )

    database = client["trustshare"]
    activity_collection = database["activities"]
    audit_collection = database["audit_logs"]
    security_collection = database["security_events"]

    print("MongoDB client initialized.")

except Exception as e:
    print("MongoDB connection initialization failed:", e)
    print("TrustShare will continue without MongoDB.")

def test_mongodb_connection():
    if client is None:
        raise ConnectionError("MongoDB client is unavailable")

    return client.admin.command("ping")
