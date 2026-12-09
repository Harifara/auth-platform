from django.urls import path

from organizations.views import MyOrganizationsView

urlpatterns = [
    path("", MyOrganizationsView.as_view(), name="my-organizations"),
]
