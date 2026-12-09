import json
import os
import urllib.error
import urllib.parse
import urllib.request


BUCKET = "profile-avatars"


class AvatarStorageError(Exception):
    pass


def _config():
    base_url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not base_url or not service_key:
        raise AvatarStorageError(
            "Le stockage des photos n'est pas encore configuré sur le serveur."
        )
    return base_url, service_key


def _request(url, key, method, body=None, content_type="application/json", extra=None):
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": content_type,
    }
    headers.update(extra or {})
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=25) as response:
            return response.read()
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        if exc.code == 409:
            return b""
        raise AvatarStorageError(f"Erreur du stockage des photos ({exc.code}).") from exc
    except (urllib.error.URLError, TimeoutError) as exc:
        raise AvatarStorageError("Le stockage des photos est momentanément inaccessible.") from exc


def ensure_bucket():
    base_url, key = _config()
    payload = json.dumps({
        "id": BUCKET,
        "name": BUCKET,
        "public": True,
        "file_size_limit": 5242880,
        "allowed_mime_types": ["image/jpeg", "image/png", "image/webp"],
    }).encode()
    _request(f"{base_url}/storage/v1/bucket", key, "POST", payload)


def upload_avatar(user_id, filename, content_type, content):
    base_url, key = _config()
    ensure_bucket()
    path = f"{user_id}/{filename}"
    encoded_path = urllib.parse.quote(path, safe="/")
    _request(
        f"{base_url}/storage/v1/object/{BUCKET}/{encoded_path}",
        key,
        "POST",
        content,
        content_type,
        {"x-upsert": "true", "cache-control": "3600"},
    )
    public_url = f"{base_url}/storage/v1/object/public/{BUCKET}/{encoded_path}"
    return path, public_url


def delete_avatar(path):
    if not path:
        return
    base_url, key = _config()
    encoded_path = urllib.parse.quote(path, safe="/")
    _request(
        f"{base_url}/storage/v1/object/{BUCKET}/{encoded_path}",
        key,
        "DELETE",
        b"",
        "application/json",
    )
