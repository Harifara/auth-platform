
from django.core import mail
from rest_framework.test import APITestCase

from .models import User

PWD = "Str0ng-Passw0rd!"


class AuthFlowTests(APITestCase):

    def register(self, email="a@example.com"):
        return self.client.post(
            "/api/v1/auth/register/",
            {
                "email": email,
                "password": PWD,
                "full_name": "A",
            },
        )

    def test_register_login_me(self):
        r = self.register()
        self.assertEqual(r.status_code, 201)
        self.assertEqual(len(mail.outbox), 1)

        r = self.client.post(
            "/api/v1/auth/login/",
            {
                "email": "A@Example.com",
                "password": PWD,
            },
        )

        self.assertEqual(r.status_code, 200)
        self.assertIn("refresh", r.data)

        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {r.data['access']}"
        )

        me = self.client.get("/api/v1/auth/me/")
        self.assertEqual(me.data["email"], "a@example.com")

    def test_duplicate_email(self):
        self.register()
        self.assertEqual(
            self.register("A@example.com").status_code,
            400,
        )

    def test_refresh_rotation_and_logout(self):
        tokens = self.register().data

        r = self.client.post(
            "/api/v1/auth/token/refresh/",
            {"refresh": tokens["refresh"]},
        )
        self.assertEqual(r.status_code, 200)

        r2 = self.client.post(
            "/api/v1/auth/token/refresh/",
            {"refresh": tokens["refresh"]},
        )
        self.assertEqual(r2.status_code, 401)

        self.client.post(
            "/api/v1/auth/logout/",
            {"refresh": r.data["refresh"]},
        )

        r3 = self.client.post(
            "/api/v1/auth/token/refresh/",
            {"refresh": r.data["refresh"]},
        )
        self.assertEqual(r3.status_code, 401)

    def test_change_password_revokes_old_tokens(self):
        tokens = self.register().data

        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {tokens['access']}"
        )

        r = self.client.post(
            "/api/v1/auth/password/change/",
            {
                "old_password": PWD,
                "new_password": "An0ther-Passw0rd!",
            },
        )

        self.assertEqual(r.status_code, 200)

        self.client.credentials()

        r = self.client.post(
            "/api/v1/auth/token/refresh/",
            {"refresh": tokens["refresh"]},
        )
        self.assertEqual(r.status_code, 401)

    def test_password_reset_does_not_leak(self):
        r = self.client.post(
            "/api/v1/auth/password/reset/",
            {"email": "nobody@example.com"},
        )

        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(mail.outbox), 0)


class AccountStatusTests(APITestCase):

    def test_public_registration_creates_pending_account(self):
        response = self.client.post(
            "/api/v1/auth/register/",
            {
                "email": "pending@example.com",
                "password": PWD,
                "full_name": "Pending User",
            },
        )

        self.assertEqual(response.status_code, 201)

        user = User.objects.get(email="pending@example.com")

        self.assertEqual(
            user.account_status,
            User.AccountStatus.PENDING,
        )

        self.assertEqual(user.role, User.Role.USER)

        self.assertEqual(
            response.data["user"]["account_status"],
            User.AccountStatus.PENDING,
        )

    def test_normal_user_creation_defaults_to_approved(self):
        user = User.objects.create_user(
            email="approved@example.com",
            password=PWD,
        )

        self.assertEqual(
            user.account_status,
            User.AccountStatus.APPROVED,
        )

    def test_user_cannot_change_own_role_or_account_status(self):
        registration = self.client.post(
            "/api/v1/auth/register/",
            {
                "email": "protected@example.com",
                "password": PWD,
                "full_name": "Protected User",
            },
        )

        self.assertEqual(registration.status_code, 201)

        login = self.client.post(
            "/api/v1/auth/login/",
            {
                "email": "protected@example.com",
                "password": PWD,
            },
        )

        self.assertEqual(login.status_code, 200)

        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login.data['access']}"
        )

        response = self.client.patch(
            "/api/v1/auth/me/",
            {
                "role": "admin",
                "account_status": "approved",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        user = User.objects.get(email="protected@example.com")

        self.assertEqual(user.role, User.Role.USER)

        self.assertEqual(
            user.account_status,
            User.AccountStatus.PENDING,
        )

    def test_pending_account_can_refresh_token(self):
        registration = self.client.post(
            "/api/v1/auth/register/",
            {
                "email": "pending-refresh@example.com",
                "password": PWD,
                "full_name": "Pending Refresh",
            },
        )

        self.assertEqual(registration.status_code, 201)

        response = self.client.post(
            "/api/v1/auth/token/refresh/",
            {"refresh": registration.data["refresh"]},
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("access", response.data)

    def test_rejected_and_suspended_accounts_cannot_refresh(self):
        for account_status in (
            User.AccountStatus.REJECTED,
            User.AccountStatus.SUSPENDED,
        ):
            with self.subTest(account_status=account_status):
                user = User.objects.create_user(
                    email=f"{account_status}@example.com",
                    password=PWD,
                )

                tokens = self.client.post(
                    "/api/v1/auth/login/",
                    {
                        "email": user.email,
                        "password": PWD,
                    },
                )

                self.assertEqual(tokens.status_code, 200)

                user.account_status = account_status
                user.save(update_fields=["account_status"])

                response = self.client.post(
                    "/api/v1/auth/token/refresh/",
                    {"refresh": tokens.data["refresh"]},
                )

                self.assertEqual(response.status_code, 401)

    def test_inactive_account_cannot_refresh(self):
        user = User.objects.create_user(
            email="inactive@example.com",
            password=PWD,
        )

        tokens = self.client.post(
            "/api/v1/auth/login/",
            {
                "email": user.email,
                "password": PWD,
            },
        )

        self.assertEqual(tokens.status_code, 200)

        user.is_active = False
        user.save(update_fields=["is_active"])

        response = self.client.post(
            "/api/v1/auth/token/refresh/",
            {"refresh": tokens.data["refresh"]},
        )

        self.assertEqual(response.status_code, 401)

from audit.models import AuditLog


class AdminUserManagementTests(APITestCase):

    def setUp(self):
        self.admin = User.objects.create_user(
            email="ordinary-admin@example.com",
            password=PWD,
            role=User.Role.ADMIN,
            account_status=User.AccountStatus.APPROVED,
        )

        self.superadmin = User.objects.create_superuser(
            email="superadmin@example.com",
            password=PWD,
        )

        self.user = User.objects.create_user(
            email="ordinary-user@example.com",
            password=PWD,
        )

        self.manager = User.objects.create_user(
            email="manager@example.com",
            password=PWD,
            role=User.Role.MANAGER,
        )

        self.other_admin = User.objects.create_user(
            email="other-admin@example.com",
            password=PWD,
            role=User.Role.ADMIN,
        )

    def test_admin_can_list_all_accounts(self):
        self.client.force_authenticate(self.admin)

        response = self.client.get("/api/v1/admin/users/")

        self.assertEqual(response.status_code, 200)

    def test_admin_can_view_manager_but_cannot_modify_manager(self):
        self.client.force_authenticate(self.admin)

        url = f"/api/v1/admin/users/{self.manager.pk}/"

        detail = self.client.get(url)
        self.assertEqual(detail.status_code, 200)

        update = self.client.patch(
            url,
            {"full_name": "Modification interdite"},
            format="json",
        )

        self.assertEqual(update.status_code, 403)

        self.manager.refresh_from_db()
        self.assertNotEqual(
            self.manager.full_name,
            "Modification interdite",
        )

    def test_admin_cannot_modify_another_admin(self):
        self.client.force_authenticate(self.admin)

        response = self.client.patch(
            f"/api/v1/admin/users/{self.other_admin.pk}/",
            {"full_name": "Modification interdite"},
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_admin_can_update_ordinary_user(self):
        self.client.force_authenticate(self.admin)

        response = self.client.patch(
            f"/api/v1/admin/users/{self.user.pk}/",
            {
                "full_name": "Utilisateur approuvé",
                "account_status": User.AccountStatus.APPROVED,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.user.refresh_from_db()

        self.assertEqual(
            self.user.full_name,
            "Utilisateur approuvé",
        )
        self.assertEqual(
            self.user.account_status,
            User.AccountStatus.APPROVED,
        )

    def test_admin_cannot_promote_user_or_assign_privileges(self):
        self.client.force_authenticate(self.admin)

        response = self.client.patch(
            f"/api/v1/admin/users/{self.user.pk}/",
            {
                "role": User.Role.ADMIN,
                "is_staff": True,
                "is_superuser": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        self.user.refresh_from_db()

        self.assertEqual(self.user.role, User.Role.USER)
        self.assertFalse(self.user.is_staff)
        self.assertFalse(self.user.is_superuser)

    def test_admin_cannot_promote_self(self):
        self.client.force_authenticate(self.admin)

        response = self.client.patch(
            f"/api/v1/admin/users/{self.admin.pk}/",
            {"role": User.Role.ADMIN},
            format="json",
        )

        self.assertEqual(response.status_code, 403)

        self.admin.refresh_from_db()
        self.assertEqual(self.admin.role, User.Role.ADMIN)
        self.assertFalse(self.admin.is_superuser)

    def test_superadmin_can_manage_manager_role(self):
        self.client.force_authenticate(self.superadmin)

        response = self.client.patch(
            f"/api/v1/admin/users/{self.manager.pk}/",
            {"role": User.Role.ADMIN},
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.manager.refresh_from_db()
        self.assertEqual(self.manager.role, User.Role.ADMIN)

    def test_admin_update_is_logged(self):
        self.client.force_authenticate(self.admin)

        response = self.client.patch(
            f"/api/v1/admin/users/{self.user.pk}/",
            {"full_name": "Profil modifié"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        log = AuditLog.objects.get(
            action="user.updated",
            user=self.admin,
        )

        self.assertEqual(
            log.metadata["target_user_id"],
            str(self.user.pk),
        )
        self.assertIn(
            "full_name",
            log.metadata["changed_fields"],
        )

from django.contrib.auth.models import Group, Permission


class AdminAccessControlTests(APITestCase):

    def setUp(self):
        self.admin = User.objects.create_user(
            email="access-admin@example.com",
            password=PWD,
            role=User.Role.ADMIN,
            account_status=User.AccountStatus.APPROVED,
        )

        self.superadmin = User.objects.create_superuser(
            email="access-superadmin@example.com",
            password=PWD,
        )

        self.user = User.objects.create_user(
            email="access-user@example.com",
            password=PWD,
        )

        self.protected_permission = Permission.objects.get(
            content_type__app_label="accounts",
            codename="add_user",
        )

    def test_ordinary_admin_cannot_manage_groups_or_permissions(self):
        self.client.force_authenticate(self.admin)

        permissions = self.client.get(
            "/api/v1/admin/permissions/"
        )
        groups = self.client.get(
            "/api/v1/admin/groups/"
        )
        group_creation = self.client.post(
            "/api/v1/admin/groups/",
            {"name": "Test group"},
            format="json",
        )
        access = self.client.get(
            f"/api/v1/admin/users/{self.user.pk}/access/"
        )

        self.assertEqual(permissions.status_code, 403)
        self.assertEqual(groups.status_code, 403)
        self.assertEqual(group_creation.status_code, 403)
        self.assertEqual(access.status_code, 403)

    def test_superadmin_permission_list_excludes_protected_permissions(self):
        self.client.force_authenticate(self.superadmin)

        response = self.client.get(
            "/api/v1/admin/permissions/"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])

    def test_superadmin_cannot_assign_protected_permission_to_group(self):
        self.client.force_authenticate(self.superadmin)

        response = self.client.post(
            "/api/v1/admin/groups/",
            {
                "name": "Groupe protégé",
                "permission_ids": [
                    self.protected_permission.pk
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(
            Group.objects.filter(name="Groupe protégé").exists()
        )

    def test_superadmin_cannot_assign_protected_individual_permission(self):
        self.client.force_authenticate(self.superadmin)

        response = self.client.patch(
            f"/api/v1/admin/users/{self.user.pk}/access/",
            {
                "user_permissions": [
                    self.protected_permission.pk
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        self.user.refresh_from_db()
        self.assertFalse(
            self.user.user_permissions.filter(
                pk=self.protected_permission.pk
            ).exists()
        )

    def test_superadmin_can_create_group_without_permissions(self):
        self.client.force_authenticate(self.superadmin)

        response = self.client.post(
            "/api/v1/admin/groups/",
            {"name": "Groupe sans permission"},
            format="json",
        )

        self.assertEqual(response.status_code, 201)

        group = Group.objects.get(
            name="Groupe sans permission"
        )

        self.assertEqual(group.permissions.count(), 0)

        self.assertTrue(
            AuditLog.objects.filter(
                action="group.created",
                user=self.superadmin,
                metadata__target_group_id=group.pk,
            ).exists()
        )


class JwtAccountStatusClaimTests(APITestCase):
    def test_registration_and_refresh_propagate_account_status_claim(self):
        from rest_framework_simplejwt.tokens import AccessToken

        response = self.client.post(
            "/api/v1/auth/register/",
            {"email": "claims@example.com", "password": PWD, "full_name": "Claims"},
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(AccessToken(response.data["access"])["account_status"], "pending")

        user = User.objects.get(email="claims@example.com")
        user.account_status = User.AccountStatus.APPROVED
        user.save(update_fields=["account_status"])

        refreshed = self.client.post(
            "/api/v1/auth/token/refresh/",
            {"refresh": response.data["refresh"]},
        )
        self.assertEqual(refreshed.status_code, 200, refreshed.data)
        self.assertEqual(AccessToken(refreshed.data["access"])["account_status"], "approved")
