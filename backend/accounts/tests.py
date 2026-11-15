from django.core import mail
from rest_framework.test import APITestCase

from .models import User

PWD = "Str0ng-Passw0rd!"


class AuthFlowTests(APITestCase):
    def register(self, email="a@example.com"):
        return self.client.post(
            "/api/v1/auth/register/", {"email": email, "password": PWD, "full_name": "A"}
        )

    def test_register_login_me(self):
        r = self.register()
        self.assertEqual(r.status_code, 201)
        self.assertEqual(len(mail.outbox), 1)
        r = self.client.post("/api/v1/auth/login/", {"email": "A@Example.com", "password": PWD})
        self.assertEqual(r.status_code, 200)
        self.assertIn("refresh", r.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
        me = self.client.get("/api/v1/auth/me/")
        self.assertEqual(me.data["email"], "a@example.com")

    def test_duplicate_email(self):
        self.register()
        self.assertEqual(self.register("A@example.com").status_code, 400)

    def test_refresh_rotation_and_logout(self):
        tokens = self.register().data
        r = self.client.post("/api/v1/auth/token/refresh/", {"refresh": tokens["refresh"]})
        self.assertEqual(r.status_code, 200)
        # l'ancien refresh est blacklisté après rotation
        r2 = self.client.post("/api/v1/auth/token/refresh/", {"refresh": tokens["refresh"]})
        self.assertEqual(r2.status_code, 401)
        self.client.post("/api/v1/auth/logout/", {"refresh": r.data["refresh"]})
        r3 = self.client.post("/api/v1/auth/token/refresh/", {"refresh": r.data["refresh"]})
        self.assertEqual(r3.status_code, 401)

    def test_change_password_revokes_old_tokens(self):
        tokens = self.register().data
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        r = self.client.post(
            "/api/v1/auth/password/change/",
            {"old_password": PWD, "new_password": "An0ther-Passw0rd!"},
        )
        self.assertEqual(r.status_code, 200)
        self.client.credentials()
        r = self.client.post("/api/v1/auth/token/refresh/", {"refresh": tokens["refresh"]})
        self.assertEqual(r.status_code, 401)

    def test_password_reset_does_not_leak(self):
        r = self.client.post("/api/v1/auth/password/reset/", {"email": "nobody@example.com"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(mail.outbox), 0)
