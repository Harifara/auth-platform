from django.urls import path

from . import views

urlpatterns = [
    path("", views.AuditListView.as_view()),
    path("me/", views.MyAuditView.as_view()),
    path("stats/", views.AuditStatsView.as_view()),
    path("export/", views.AuditExportView.as_view()),
]
