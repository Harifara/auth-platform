from django.urls import path

from organizations.members import (
    AcceptInvitationView,
    MyInvitationsView,
    OrganizationMemberDetailView,
    OrganizationMemberListCreateView,
)
from organizations.roles import OrganizationRoleListView
from organizations.views import (
    MyOrganizationsView,
    SuperAdminOrganizationListView,
    SuperAdminAssignOrganizationView,
)

urlpatterns = [
    path("admin/all/", SuperAdminOrganizationListView.as_view(), name="admin-all-organizations"),
    path("admin/assign/", SuperAdminAssignOrganizationView.as_view(), name="admin-assign-organization"),
    path("", MyOrganizationsView.as_view(), name="my-organizations"),
    path("invitations/", MyInvitationsView.as_view(), name="my-invitations"),
    path("invitations/<uuid:pk>/accept/", AcceptInvitationView.as_view(), name="accept-invitation"),
    path("members/", OrganizationMemberListCreateView.as_view(), name="organization-members"),
    path("members/<uuid:pk>/", OrganizationMemberDetailView.as_view(), name="organization-member-detail"),
    path("roles/", OrganizationRoleListView.as_view(), name="organization-roles"),
]
