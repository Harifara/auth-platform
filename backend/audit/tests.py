
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from accounts.models import User

from .models import AuditLog

PWD = "Str0ng-Passw0rd!"


class AuditTests(APITestCase):

    def setUp(self):
        cache.clear()

        self.user = User.objects.create_user(
            "u@example.com",
            PWD,
        )

        self.admin = User.objects.create_superuser(
            "admin@example.com",
            PWD,
        )

    def test_login_success_and_failure_are_logged(self):
        self.client.post(
            "/api/v1/auth/login/",
            {
                "email": "u@example.com",
                "password": "bad",
            },
            HTTP_X_CLIENT="mobile",
        )

        self.client.post(
            "/api/v1/auth/login/",
            {
                "email": "U@example.com",
                "password": PWD,
            },
            HTTP_USER_AGENT="pytest",
        )

        failed = AuditLog.objects.get(action="login_failed")

        self.assertFalse(failed.success)
        self.assertEqual(failed.user, self.user)
        self.assertEqual(failed.client, "mobile")

        ok = AuditLog.objects.get(action="login_success")

        self.assertEqual(ok.user, self.user)
        self.assertEqual(ok.ip_address, "127.0.0.1")
        self.assertEqual(ok.user_agent, "pytest")

    def test_unknown_email_failure_keeps_email(self):
        self.client.post(
            "/api/v1/auth/login/",
            {
                "email": "ghost@example.com",
                "password": "x",
            },
        )

        e = AuditLog.objects.get(action="login_failed")

        self.assertIsNone(e.user)
        self.assertEqual(e.email, "ghost@example.com")

    def test_logout_is_logged(self):
        response = self.client.post(
            "/api/v1/auth/login/",
            {
                "email": "u@example.com",
                "password": PWD,
            },
        )

        self.client.post(
            "/api/v1/auth/logout/",
            {
                "refresh": response.data["refresh"],
            },
        )

        self.assertTrue(
            AuditLog.objects.filter(
                action="logout",
                user=self.user,
            ).exists()
        )

    def test_list_requires_admin(self):
        self.client.force_authenticate(self.user)

        response = self.client.get("/api/v1/audit/")

        self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(self.admin)

        response = self.client.get("/api/v1/audit/")

        self.assertEqual(response.status_code, 200)

    def test_me_returns_only_own_entries(self):
        AuditLog.objects.create(
            user=self.user,
            email="u@example.com",
            action="login_success",
        )

        AuditLog.objects.create(
            user=self.admin,
            email="admin@example.com",
            action="login_success",
        )

        self.client.force_authenticate(self.user)

        response = self.client.get("/api/v1/audit/me/")

        self.assertEqual(response.data["count"], 1)

    def test_filters_and_stats(self):
        AuditLog.objects.create(
            email="a@x.com",
            action="login_failed",
            success=False,
            ip_address="10.0.0.1",
        )

        AuditLog.objects.create(
            email="b@x.com",
            action="login_success",
        )

        self.client.force_authenticate(self.admin)

        response = self.client.get(
            "/api/v1/audit/?success=false"
        )

        self.assertEqual(response.data["count"], 1)

        stats = self.client.get(
            "/api/v1/audit/stats/"
        )

        self.assertEqual(stats.data["failed_logins"], 1)

        self.assertEqual(
            stats.data["top_failed_ips"][0]["ip"],
            "10.0.0.1",
        )

    def test_export_csv(self):
        AuditLog.objects.create(
            email="a@x.com",
            action="login_success",
        )

        self.client.force_authenticate(self.admin)

        response = self.client.get(
            "/api/v1/audit/export/"
        )

        self.assertEqual(response.status_code, 200)

        self.assertIn(
            "a@x.com",
            response.content.decode("utf-8"),
        )

    def test_entries_are_immutable(self):
        log = AuditLog.objects.create(
            email="a@x.com",
            action="login_success",
        )

        log.success = False

        with self.assertRaises(PermissionError):
            log.save()

    @override_settings(AUDIT_IP_HEADER="True-Client-IP")
    def test_ip_taken_from_configured_header(self):
        self.client.post(
            "/api/v1/auth/login/",
            {
                "email": "u@example.com",
                "password": PWD,
            },
            HTTP_TRUE_CLIENT_IP="203.0.113.7",
            HTTP_X_FORWARDED_FOR="1.2.3.4",
        )

        self.assertEqual(
            AuditLog.objects.get(
                action="login_success"
            ).ip_address,
            "203.0.113.7",
        )

    # ==========================================
    # TESTS DE SECURITE DES STATUTS DE COMPTE
    # ==========================================

    def test_non_approved_accounts_cannot_access_my_audit(self):
        statuses = [
            User.AccountStatus.PENDING,
            User.AccountStatus.REJECTED,
            User.AccountStatus.SUSPENDED,
        ]

        for index, status in enumerate(statuses):
            user = User.objects.create_user(
                email=f"blocked{index}@example.com",
                password=PWD,
                account_status=status,
            )

            self.client.force_authenticate(user)

            response = self.client.get(
                "/api/v1/audit/me/"
            )

            self.assertEqual(
                response.status_code,
                403,
                f"Le statut {status} devrait être refusé.",
            )

    def test_pending_admin_cannot_access_full_audit(self):
        pending_admin = User.objects.create_user(
            email="pending-admin@example.com",
            password=PWD,
            role=User.Role.ADMIN,
            account_status=User.AccountStatus.PENDING,
        )

        self.client.force_authenticate(pending_admin)

        response = self.client.get(
            "/api/v1/audit/"
        )

        self.assertEqual(response.status_code, 403)

    def test_jwt_is_denied_after_account_suspension(self):
        login = self.client.post(
            "/api/v1/auth/login/",
            {
                "email": "admin@example.com",
                "password": PWD,
            },
        )

        self.assertEqual(login.status_code, 200)

        access_token = login.data["access"]

        User.objects.filter(
            pk=self.admin.pk
        ).update(
            account_status=User.AccountStatus.SUSPENDED
        )

        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {access_token}"
        )

        response = self.client.get(
            "/api/v1/audit/"
        )

        self.assertEqual(response.status_code, 403)


    def test_inactive_admin_cannot_access_full_audit(self):
        User.objects.filter(
            pk=self.admin.pk
        ).update(
            is_active=False
        )

        # Actualiser l'objet depuis la base de données.
        self.admin.refresh_from_db()

        self.client.force_authenticate(self.admin)

        response = self.client.get(
            "/api/v1/audit/"
        )

        self.assertEqual(response.status_code, 403)
