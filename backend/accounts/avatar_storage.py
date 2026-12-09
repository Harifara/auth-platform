import json
import os
import urllib.error
import urllib.parse
import urllib.request


BUCKET = "profile-avatars"
BUCKET_CONFIG = {
    "id": BUCKET,
    "name": BUCKET,
    "public": True,
    "file_size_limit": 5242880,
    "allowed_mime_types": ["image/jpeg", "image/png", "image/webp"],
}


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
        # Keep the upstream reason in server logs and the API response so
        # configuration errors can be diagnosed instead of hiding them.
        raise AvatarStorageError(
            f"Supabase Storage ({exc.code}): {detail[:500] or exc.reason}"
        ) from exc
    except (urllib.error.URLError, TimeoutError) as exc:
        raise AvatarStorageError(
            "Le stockage des photos est momentanément inaccessible."
        ) from exc


def ensure_bucket():
    base_url, key = _config()
    buckets_url = f"{base_url}/storage/v1/bucket"
    existing = json.loads(_request(buckets_url, key, "GET") or b"[]")
    bucket_exists = any(
        item.get("id") == BUCKET or item.get("name") == BUCKET
        for item in existing
    )

    payload = json.dumps(BUCKET_CONFIG).encode()
    if bucket_exists:
        # Keep an existing bucket compatible with profile image uploads.
        _request(
            f"{buckets_url}/{BUCKET}",
            key,
            "PUT",
            payload,
        )
        return

    try:
        _request(buckets_url, key, "POST", payload)
    except AvatarStorageError:
        # Another request may have created the bucket between GET and POST.
        latest = json.loads(_request(buckets_url, key, "GET") or b"[]")
        if not any(
            item.get("id") == BUCKET or item.get("name") == BUCKET
            for item in latest
        ):
            raise
        _request(
            f"{buckets_url}/{BUCKET}",
            key,
            "PUT",
            payload,
        )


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
