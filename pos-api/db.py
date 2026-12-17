import os
from urllib.parse import urlparse
import pg8000.dbapi

def connect():
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise SystemExit("Set DATABASE_URL first")
    u = urlparse(url)
    return pg8000.dbapi.connect(
        user=u.username, password=u.password,
        host=u.hostname or "localhost", port=u.port or 5432,
        database=u.path.lstrip("/"))
