
from django.urls import path

from rest_framework_simplejwt.views import TokenRefreshView

from . import views
from .jwt_serializers import AccountTokenRefreshSerializer


class AccountTokenRefreshView(TokenRefreshView):
    serializer_class = AccountTokenRefreshSerializer


urlpatterns = [
    # Authentification
    path("auth/register/", views.RegisterView.as_view()),
    path("auth/login/", views.LoginView.as_view()),
    path("auth/token/refresh/", AccountTokenRefreshView.as_view()),
    path("auth/logout/", views.LogoutView.as_view()),

    # Gestion personnelle du compte
    path("auth/password/change/", views.ChangePasswordView.as_view()),
    path("auth/password/reset/", views.PasswordResetRequestView.as_view()),
    path("auth/password/reset/confirm/", views.PasswordResetConfirmView.as_view()),
    path("auth/email/verify/", views.VerifyEmailView.as_view()),
    path("auth/email/resend/", views.ResendVerificationView.as_view()),
    path("auth/me/", views.MeView.as_view()),
    path("auth/me/avatar/", views.ProfileAvatarView.as_view()),

    # Administration des comptes
    path("organizations/stock-member-candidates/", views.StockOrganizationCandidatesView.as_view()),
    path("admin/users/", views.AdminUserListView.as_view()),
    path("admin/users/<uuid:pk>/", views.AdminUserDetailView.as_view()),
    path("admin/permissions/", views.AdminPermissionListView.as_view()),
    path("admin/groups/", views.AdminGroupListCreateView.as_view()),
    path("admin/groups/<int:pk>/", views.AdminGroupDetailView.as_view()),
    path("admin/users/<uuid:pk>/access/", views.AdminUserAccessControlView.as_view()),
]
