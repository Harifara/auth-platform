import csv
import json
import uuid
from datetime import timedelta
from io import StringIO

from django.db.models import Count
from django.http import HttpResponse
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import generics
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import AuditLog
from .serializers import AuditLogSerializer
from .services import record


class IsAuditor(BasePermission):
    """Réservé aux administrateurs (role = admin ou superuser)."""

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and (u.is_superuser or u.role == "admin"))


class AuditPagination(PageNumberPagination):
    page_size = 25
    page_size_query_param = "page_size"
    max_page_size = 200


def apply_filters(qs, params, allow_user_filters=True):
    if action := params.get("action"):
        qs = qs.filter(action=action)
    if (success := params.get("success")) in ("true", "false", "1", "0"):
        qs = qs.filter(success=success in ("true", "1"))
    if d := parse_date(params.get("date_from") or ""):
        qs = qs.filter(created_at__date__gte=d)
    if d := parse_date(params.get("date_to") or ""):
        qs = qs.filter(created_at__date__lte=d)
    if allow_user_filters:
        if email := params.get("email"):
            qs = qs.filter(email__icontains=email)
        if ip := params.get("ip"):
            qs = qs.filter(ip_address=ip)
        if client := params.get("client"):
            qs = qs.filter(client=client)
        if user := params.get("user"):
            try:
                qs = qs.filter(user_id=uuid.UUID(user))
            except ValueError:
                qs = qs.none()
    return qs


class AuditListView(generics.ListAPIView):
    """Journal complet (admin) : filtres email, action, success, ip, client, user, dates."""

    serializer_class = AuditLogSerializer
    permission_classes = [IsAuditor]
    pagination_class = AuditPagination

    def get_queryset(self):
        qs = AuditLog.objects.select_related("user")
        return apply_filters(qs, self.request.query_params)


class MyAuditView(generics.ListAPIView):
    """Activité du compte connecté."""

    serializer_class = AuditLogSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = AuditPagination

    def get_queryset(self):
        qs = AuditLog.objects.filter(user=self.request.user)
        return apply_filters(qs, self.request.query_params, allow_user_filters=False)


class AuditStatsView(APIView):
    permission_classes = [IsAuditor]

    def get(self, request):
        since = timezone.now() - timedelta(hours=24)
        recent = AuditLog.objects.filter(created_at__gte=since)
        by_action = {r["action"]: r["n"] for r in recent.values("action").annotate(n=Count("id"))}
        failed = recent.filter(action=AuditLog.Action.LOGIN_FAILED)
        top_ips = (
            failed.exclude(ip_address=None)
            .values("ip_address").annotate(n=Count("id")).order_by("-n")[:5]
        )
        return Response({
            "since": since,
            "total": recent.count(),
            "by_action": by_action,
            "failed_logins": failed.count(),
            "top_failed_ips": [{"ip": r["ip_address"], "count": r["n"]} for r in top_ips],
        })


class AuditExportView(APIView):
    """Export CSV (max 10 000 lignes) avec les mêmes filtres que la liste."""

    permission_classes = [IsAuditor]

    def get(self, request):
        rows = list(apply_filters(AuditLog.objects.select_related("user"), request.query_params)[:10000])
        buf = StringIO()
        buf.write("\ufeff")  # BOM pour qu'Excel lise bien l'UTF-8
        w = csv.writer(buf, delimiter=";")
        w.writerow(["date_utc", "email", "user_id", "action", "succes", "ip", "client", "appareil", "details"])
        for e in rows:
            w.writerow([
                e.created_at.isoformat(), e.email, e.user_id or "", e.action, int(e.success),
                e.ip_address or "", e.client, e.user_agent, json.dumps(e.metadata, ensure_ascii=False),
            ])
        record(request, AuditLog.Action.AUDIT_EXPORT, rows=len(rows))
        resp = HttpResponse(buf.getvalue(), content_type="text/csv; charset=utf-8")
        resp["Content-Disposition"] = 'attachment; filename="audit.csv"'
        return resp
