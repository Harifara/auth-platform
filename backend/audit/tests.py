from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from accounts.models import User

from .models import AuditLog

PWD = "Str0ng-Passw0rd!"


class AuditTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user("u@example.com", PWD)
        self.admin = User.objects.create_superuser("admin@example.com", PWD)

    def test_login_success_and_failure_are_logged(self):
        self.client.post("/api/v1/auth/login/", {"email": "u@example.com", "password": "bad"}, HTTP_X_CLIENT="mobile")
        self.client.post("/api/v1/auth/login/", {"email": "U@example.com", "password": PWD}, HTTP_USER_AGENT="pytest")
        failed = AuditLog.objects.get(action="login_failed")
        self.assertFalse(failed.success)
        self.assertEqual(failed.user, self.user)
        self.assertEqual(failed.client, "mobile")
        ok = AuditLog.objects.get(action="login_success")
        self.assertEqual(ok.user, self.user)
        self.assertEqual(ok.ip_address, "127.0.0.1")
        self.assertEqual(ok.user_agent, "pytest")

    def test_unknown_email_failure_keeps_email(self):
        self.client.post("/api/v1/auth/login/", {"email": "ghost@example.com", "password": "x"})
        e = AuditLog.objects.get(action="login_failed")
        self.assertIsNone(e.user)
        self.assertEqual(e.email, "ghost@example.com")

    def test_logout_is_logged(self):
        r = self.client.post("/api/v1/auth/login/", {"email": "u@example.com", "password": PWD})
        self.client.post("/api/v1/auth/logout/", {"refresh": r.data["refresh"]})
        self.assertTrue(AuditLog.objects.filter(action="logout", user=self.user).exists())

    def test_list_requires_admin(self):
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.get("/api/v1/audit/").status_code, 403)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.get("/api/v1/audit/").status_code, 200)

    def test_me_returns_only_own_entries(self):
        AuditLog.objects.create(user=self.user, email="u@example.com", action="login_success")
        AuditLog.objects.create(user=self.admin, email="admin@example.com", action="login_success")
        self.client.force_authenticate(self.user)
        r = self.client.get("/api/v1/audit/me/")
        self.assertEqual(r.data["count"], 1)

    def test_filters_and_stats(self):
        AuditLog.objects.create(email="a@x.com", action="login_failed", success=False, ip_address="10.0.0.1")
        AuditLog.objects.create(email="b@x.com", action="login_success")
        self.client.force_authenticate(self.admin)
        r = self.client.get("/api/v1/audit/?success=false")
        self.assertEqual(r.data["count"], 1)
        s = self.client.get("/api/v1/audit/stats/")
        self.assertEqual(s.data["failed_logins"], 1)
        self.assertEqual(s.data["top_failed_ips"][0]["ip"], "10.0.0.1")

    def test_export_csv(self):
        AuditLog.objects.create(email="a@x.com", action="login_success")
        self.client.force_authenticate(self.admin)
        r = self.client.get("/api/v1/audit/export/")
        self.assertEqual(r.status_code, 200)
        self.assertIn("a@x.com", r.content.decode("utf-8"))

    def test_entries_are_immutable(self):
        log = AuditLog.objects.create(email="a@x.com", action="login_success")
        log.success = False
        with self.assertRaises(PermissionError):
            log.save()

    @override_settings(AUDIT_IP_HEADER="True-Client-IP")
    def test_ip_taken_from_configured_header(self):
        self.client.post(
            "/api/v1/auth/login/", {"email": "u@example.com", "password": PWD},
            HTTP_TRUE_CLIENT_IP="203.0.113.7", HTTP_X_FORWARDED_FOR="1.2.3.4",
        )
        self.assertEqual(AuditLog.objects.get(action="login_success").ip_address, "203.0.113.7")
