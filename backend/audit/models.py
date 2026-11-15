import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone


class AuditLog(models.Model):
    """Journal d'audit : qui (user/email/IP) a fait quoi (action) et quand (created_at).

    Les entrées sont immuables. D'autres modules peuvent enregistrer leurs propres
    actions avec audit.services.record(request, "facture.creee", ...).
    """

    class Action(models.TextChoices):
        REGISTER = "register", "Inscription"
        LOGIN_SUCCESS = "login_success", "Connexion réussie"
        LOGIN_FAILED = "login_failed", "Connexion échouée"
        LOGOUT = "logout", "Déconnexion"
        PASSWORD_CHANGE = "password_change", "Changement de mot de passe"
        PASSWORD_RESET_REQUEST = "password_reset_request", "Demande de réinitialisation"
        PASSWORD_RESET_CONFIRM = "password_reset_confirm", "Réinitialisation du mot de passe"
        EMAIL_VERIFIED = "email_verified", "Email confirmé"
        PROFILE_UPDATE = "profile_update", "Modification du profil"
        AUDIT_EXPORT = "audit_export", "Export du journal d'audit"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(default=timezone.now, db_index=True, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="audit_logs",
    )
    # Copie de l'email au moment de l'action (utile pour les échecs et si le compte est supprimé).
    email = models.CharField(max_length=254, blank=True)
    action = models.CharField(max_length=60, choices=Action.choices, db_index=True)
    success = models.BooleanField(default=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=300, blank=True)
    client = models.CharField(max_length=20, blank=True)  # web | mobile | api
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.created_at:%Y-%m-%d %H:%M:%S} {self.email or '-'} {self.action}"

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise PermissionError("Les entrées d'audit sont immuables.")
        super().save(*args, **kwargs)
