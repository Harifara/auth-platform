import json
import os
import urllib.error
import urllib.parse
import urllib.request

BUCKET = "publication-media"
BUCKET_CONFIG = {"id": BUCKET, "name": BUCKET, "public": True, "file_size_limit": 10485760, "allowed_mime_types": ["image/jpeg", "image/png", "image/webp"]}


class PublicationStorageError(Exception):
    pass


def _request(url, key, method, body=None, content_type="application/json", extra=None):
    headers = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": content_type}
    headers.update(extra or {})
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as response:
            return response.read()
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        if exc.code == 409:
            return b""
        raise PublicationStorageError(f"Supabase Storage ({exc.code}): {detail[:400] or exc.reason}") from exc
    except (urllib.error.URLError, TimeoutError) as exc:
        raise PublicationStorageError("Le stockage des images est momentanément inaccessible.") from exc


def _ensure_bucket(base_url, key):
    endpoint = f"{base_url}/storage/v1/bucket"
    existing = json.loads(_request(endpoint, key, "GET") or b"[]")
    if any(item.get("id") == BUCKET or item.get("name") == BUCKET for item in existing):
        _request(f"{endpoint}/{BUCKET}", key, "PUT", json.dumps(BUCKET_CONFIG).encode())
        return
    try:
        _request(endpoint, key, "POST", json.dumps(BUCKET_CONFIG).encode())
    except PublicationStorageError:
        latest = json.loads(_request(endpoint, key, "GET") or b"[]")
        if not any(item.get("id") == BUCKET or item.get("name") == BUCKET for item in latest):
            raise
        _request(f"{endpoint}/{BUCKET}", key, "PUT", json.dumps(BUCKET_CONFIG).encode())


def upload_publication_image(organization_id, filename, content_type, content):
    base_url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not base_url or not service_key:
        raise PublicationStorageError("Le stockage des images n'est pas configuré sur le serveur.")
    _ensure_bucket(base_url, service_key)
    path = f"{organization_id}/{filename}"
    encoded_path = urllib.parse.quote(path, safe="/")
    _request(f"{base_url}/storage/v1/object/{BUCKET}/{encoded_path}", key=service_key, method="POST",
             body=content, content_type=content_type,
             extra={"x-upsert": "false", "cache-control": "31536000"})
    public_url = f"{base_url}/storage/v1/object/public/{BUCKET}/{encoded_path}"
    return path, public_url
