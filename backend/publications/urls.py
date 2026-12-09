from django.urls import path

from . import views

urlpatterns = [
    path("public/", views.PublicPublicationListView.as_view(), name="publication-public-list"),
    path("public/<uuid:id>/", views.PublicPublicationDetailView.as_view(), name="publication-public-detail"),
    path("manage/", views.PublicationManagementListCreateView.as_view(), name="publication-manage-list"),
    path("manage/<uuid:id>/", views.PublicationManagementDetailView.as_view(), name="publication-manage-detail"),
    path("media/upload/", views.PublicationImageUploadView.as_view(), name="publication-media-upload"),
]
