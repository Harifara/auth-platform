from django.urls import path

from organizations.views import MyOrganizationsView
from organizations.members import OrganizationMemberListCreateView, OrganizationMemberDetailView

urlpatterns = [
    path("", MyOrganizationsView.as_view(), name="my-organizations"),
    path("members/", OrganizationMemberListCreateView.as_view(), name="organization-members"),
    path("members/<uuid:pk>/", OrganizationMemberDetailView.as_view(), name="organization-member-detail"),
]
