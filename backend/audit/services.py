import ipaddress
import logging

from django.conf import settings

from .models import AuditLog

logger = logging.getLogger(__name__)


def client_ip(request):
    meta = request.META
    raw = None
    # AUDIT_IP_HEADER : en-tête posé par VOTRE proxy/CDN (ex. "True-Client-IP" sur Render).
    # Vide = on utilise l'adresse de la connexion (REMOTE_ADDR).
    header = getattr(settings, "AUDIT_IP_HEADER", "")
    if header:
        raw = meta.get("HTTP_" + header.upper().replace("-", "_"), "")
        if header.lower() == "x-forwarded-for":  # falsifiable : à éviter si possible
            raw = raw.split(",")[0]
        raw = raw.strip() or None
    raw = raw or meta.get("REMOTE_ADDR")
    try:
        return str(ipaddress.ip_address(raw))
    except (ValueError, TypeError):
        return None


def record(request, action, *, user=None, email="", success=True, **metadata):
    """Enregistre une entrée d'audit. N'interrompt jamais la requête en cas d'erreur."""
    try:
        meta = request.META if request is not None else {}
        if user is None and request is not None:
            current = getattr(request, "user", None)
            if current is not None and current.is_authenticated:
                user = current
        if user is not None and not email:
            email = user.email
        client = meta.get("HTTP_X_CLIENT", "")
        AuditLog.objects.create(
            user=user,
            email=(email or "")[:254],
            action=action,
            success=success,
            ip_address=client_ip(request) if request is not None else None,
            user_agent=meta.get("HTTP_USER_AGENT", "")[:300],
            client=client if client in ("web", "mobile") else "api",
            metadata=metadata,
        )
    except Exception:
        logger.exception("Échec d'écriture du journal d'audit (action=%s)", action)
