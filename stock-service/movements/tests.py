import uuid
from types import SimpleNamespace

from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from accounts.models import Membership, MembershipRole, Role
from organizations.models import Organization
from products.models import Product, Unit
from warehouses.models import Warehouse
from inventory.models import Inventory
from movements.models import StockMovement


class StockApiTests(APITestCase):
    def setUp(self):
        self.user_id = uuid.uuid4()
        self.organization = Organization.objects.create(
            name="Organisation A", slug="organisation-a"
        )
        membership = Membership.objects.create(
            organization=self.organization,
            user_id=self.user_id,
            status=Membership.Status.ACTIVE,
        )
        admin_role = Role.objects.create(
            organization=self.organization,
            name="Administrateur",
            description="Rôle de test",
            is_system=True,
        )
        MembershipRole.objects.create(membership=membership, role=admin_role)
        self.unit = Unit.objects.create(
            organization=self.organization, name="Pièce", symbol="pcs"
        )
        self.product = Product.objects.create(
            organization=self.organization, unit=self.unit,
            name="Produit test", sku="TEST-001",
        )
        self.warehouse = Warehouse.objects.create(
            organization=self.organization, name="Dépôt principal", code="DEP-01",
        )
        self.client.force_authenticate(
            user=SimpleNamespace(id=self.user_id, is_authenticated=True, is_superuser=False),
            token={"account_status": "approved", "is_active": True},
        )
        self.client.credentials(HTTP_X_ORGANIZATION_ID=str(self.organization.id))

    def test_products_are_scoped_to_selected_organization(self):
        other = Organization.objects.create(name="Organisation B", slug="organisation-b")
        other_unit = Unit.objects.create(organization=other, name="Carton", symbol="ctn")
        Product.objects.create(organization=other, unit=other_unit, name="Secret", sku="OTHER-001")
        response = self.client.get("/api/v1/products/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["sku"], "TEST-001")

    def test_organization_list_does_not_require_organization_header(self):
        self.client.credentials()
        response = self.client.get("/api/organizations/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(str(response.data["results"][0]["id"]), str(self.organization.id))

    def test_create_organization_assigns_creator_as_admin(self):
        response = self.client.post("/api/organizations/", {"name": "Nouvelle organisation"}, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        organization = Organization.objects.get(pk=response.data["id"])
        membership = Membership.objects.get(organization=organization, user_id=self.user_id)
        self.assertEqual(membership.status, Membership.Status.ACTIVE)
        self.assertTrue(MembershipRole.objects.filter(membership=membership, role__name="Administrateur").exists())
        self.assertEqual(organization.roles.count(), 3)

    def test_unapproved_account_token_cannot_access_stock(self):
        self.client.force_authenticate(
            user=SimpleNamespace(id=self.user_id, is_authenticated=True, is_superuser=False),
            token={"account_status": "pending", "is_active": True},
        )
        self.assertEqual(self.client.get("/api/organizations/").status_code, 403)

    def test_user_without_membership_cannot_access_another_organization(self):
        other = Organization.objects.create(name="Organisation privée", slug="organisation-privee")
        self.client.credentials(HTTP_X_ORGANIZATION_ID=str(other.id))
        self.assertEqual(self.client.get("/api/v1/products/").status_code, 403)

    def test_invited_member_can_accept_own_invitation(self):
        invited_user_id = uuid.uuid4()
        self.client.post("/api/organizations/members/", {"user_id": str(invited_user_id)}, format="json")
        membership = Membership.objects.get(organization=self.organization, user_id=invited_user_id)
        self.assertEqual(membership.status, Membership.Status.INVITED)

        self.client.force_authenticate(
            user=SimpleNamespace(id=invited_user_id, is_authenticated=True, is_superuser=False),
            token={"account_status": "approved", "is_active": True},
        )
        response = self.client.post(
            f"/api/organizations/invitations/{membership.id}/accept/", {}, format="json"
        )
        self.assertEqual(response.status_code, 200, response.data)
        membership.refresh_from_db()
        self.assertEqual(membership.status, Membership.Status.ACTIVE)

    def test_stock_movement_validation_updates_inventory(self):
        response = self.client.post("/api/v1/movements/", {
            "product": str(self.product.id), "movement_type": StockMovement.MovementType.IN,
            "quantity": "12.500", "destination_warehouse": str(self.warehouse.id),
            "reference": "RECEPTION-001",
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        movement_id = response.data["id"]
        validation = self.client.post(f"/api/v1/movements/{movement_id}/validate/", {}, format="json")
        self.assertEqual(validation.status_code, 200, validation.data)
        inventory = Inventory.objects.get(organization=self.organization, product=self.product, warehouse=self.warehouse)
        self.assertEqual(str(inventory.quantity), "12.500")
        self.assertEqual(validation.data["status"], StockMovement.Status.VALIDATED)

    def test_movement_cannot_remove_more_stock_than_available(self):
        response = self.client.post("/api/v1/movements/", {
            "product": str(self.product.id), "movement_type": StockMovement.MovementType.OUT,
            "quantity": "2.000", "source_warehouse": str(self.warehouse.id),
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        movement_id = response.data["id"]
        validation = self.client.post(f"/api/v1/movements/{movement_id}/validate/", {}, format="json")
        self.assertEqual(validation.status_code, 400)
        self.assertEqual(StockMovement.objects.get(pk=movement_id).status, StockMovement.Status.DRAFT)

    def test_real_jwt_signed_with_shared_key_authenticates_stock_api(self):
        token = AccessToken()
        token["user_id"] = str(self.user_id)
        token["account_status"] = "approved"
        token["is_active"] = True

        self.client.force_authenticate(user=None)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {token}",
            HTTP_X_ORGANIZATION_ID=str(self.organization.id),
        )
        response = self.client.get("/api/v1/products/")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["count"], 1)
