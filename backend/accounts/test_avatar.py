from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase

from .models import User


class ProfileAvatarTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="avatar@example.com",
            password="Str0ng-Passw0rd!",
        )
        self.client.force_authenticate(self.user)
        self.url = "/api/v1/auth/me/avatar/"

    def test_rejects_non_image_upload(self):
        image = SimpleUploadedFile(
            "not-image.txt",
            b"not an image",
            content_type="text/plain",
        )
        response = self.client.post(self.url, {"avatar": image}, format="multipart")
        self.assertEqual(response.status_code, 400)
        self.user.refresh_from_db()
        self.assertEqual(self.user.avatar_url, "")

    @patch("accounts.views.upload_avatar", return_value=("user/avatar.jpg", "https://example.supabase.co/avatar.jpg"))
    def test_upload_saves_avatar_url(self, upload):
        image = SimpleUploadedFile(
            "avatar.jpg",
            b"\\xff\\xd8\\xff\\xd9",
            content_type="image/jpeg",
        )
        response = self.client.post(self.url, {"avatar": image}, format="multipart")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["avatar_url"], "https://example.supabase.co/avatar.jpg")
        self.user.refresh_from_db()
        self.assertEqual(self.user.avatar_path, "user/avatar.jpg")
        upload.assert_called_once()

    @patch("accounts.views.delete_avatar")
    def test_delete_clears_avatar(self, delete):
        self.user.avatar_path = "user/avatar.jpg"
        self.user.avatar_url = "https://example.supabase.co/avatar.jpg"
        self.user.save(update_fields=["avatar_path", "avatar_url"])
        response = self.client.delete(self.url)
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.avatar_path, "")
        self.assertEqual(self.user.avatar_url, "")
        delete.assert_called_once_with("user/avatar.jpg")
