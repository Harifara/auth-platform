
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
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsApprovedAccount, IsApprovedAuditor

from .models import AuditLog
from .serializers import AuditLogSerializer
from .services import record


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
    """Journal complet réservé aux administrateurs approuvés."""

    serializer_class = AuditLogSerializer
    permission_classes = [IsApprovedAuditor]
    pagination_class = AuditPagination

    def get_queryset(self):
        qs = AuditLog.objects.select_related("user")
        return apply_filters(qs, self.request.query_params)


class MyAuditView(generics.ListAPIView):
    """Activité du compte connecté."""

    serializer_class = AuditLogSerializer
    permission_classes = [IsApprovedAccount]
    pagination_class = AuditPagination

    def get_queryset(self):
        qs = AuditLog.objects.filter(user=self.request.user)

        return apply_filters(
            qs,
            self.request.query_params,
            allow_user_filters=False,
        )


class AuditStatsView(APIView):
    permission_classes = [IsApprovedAuditor]

    def get(self, request):
        since = timezone.now() - timedelta(hours=24)

        recent = AuditLog.objects.filter(created_at__gte=since)

        by_action = {
            r["action"]: r["n"]
            for r in recent.values("action").annotate(n=Count("id"))
        }

        failed = recent.filter(
            action=AuditLog.Action.LOGIN_FAILED
        )

        top_ips = (
            failed.exclude(ip_address=None)
            .values("ip_address")
            .annotate(n=Count("id"))
            .order_by("-n")[:5]
        )

        return Response({
            "since": since,
            "total": recent.count(),
            "by_action": by_action,
            "failed_logins": failed.count(),
            "top_failed_ips": [
                {"ip": r["ip_address"], "count": r["n"]}
                for r in top_ips
            ],
        })


class AuditExportView(APIView):
    """Export CSV réservé aux administrateurs approuvés."""

    permission_classes = [IsApprovedAuditor]

    def get(self, request):
        rows = list(
            apply_filters(
                AuditLog.objects.select_related("user"),
                request.query_params,
            )[:10000]
        )

        buf = StringIO()
        buf.write("\ufeff")

        writer = csv.writer(buf, delimiter=";")

        writer.writerow([
            "date_utc",
            "email",
            "user_id",
            "action",
            "succes",
            "ip",
            "client",
            "appareil",
            "details",
        ])

        for entry in rows:
            writer.writerow([
                entry.created_at.isoformat(),
                entry.email,
                entry.user_id or "",
                entry.action,
                int(entry.success),
                entry.ip_address or "",
                entry.client,
                entry.user_agent,
                json.dumps(entry.metadata, ensure_ascii=False),
            ])

        record(request, AuditLog.Action.AUDIT_EXPORT, rows=len(rows))

        response = HttpResponse(
            buf.getvalue(),
            content_type="text/csv; charset=utf-8",
        )

        response["Content-Disposition"] = (
            'attachment; filename="audit.csv"'
        )

        return response
