from django.urls import path

from organizations.members import OrganizationMemberDetailView, OrganizationMemberListCreateView
from organizations.roles import OrganizationRoleListView
from organizations.views import MyOrganizationsView

urlpatterns = [
    path("", MyOrganizationsView.as_view(), name="my-organizations"),
    path("members/", OrganizationMemberListCreateView.as_view(), name="organization-members"),
    path("members/<uuid:pk>/", OrganizationMemberDetailView.as_view(), name="organization-member-detail"),
    path("roles/", OrganizationRoleListView.as_view(), name="organization-roles"),
]
