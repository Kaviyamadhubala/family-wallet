import sys
import unittest
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine, SessionLocal

class TestFamilyFinanceManager(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        Base.metadata.create_all(bind=engine)
        cls.client = TestClient(app)

    def test_01_root_endpoint(self):
        res = self.client.get("/")
        self.assertEqual(res.status_code, 200)
        self.assertIn("online", res.json()["status"])

    def test_02_admin_login_mutheeshwari(self):
        res = self.client.post("/api/auth/login", json={
            "username_or_mobile": "mutheeshwari",
            "password": "Admin@123"
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("access_token", data)
        self.assertEqual(data["user"]["role"], "admin")
        self.__class__.admin_token = data["access_token"]

    def test_03_admin_login_with_alias(self):
        # Can also login typing "admin"
        res = self.client.post("/api/auth/login", json={
            "username_or_mobile": "admin",
            "password": "Admin@123"
        })
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["user"]["role"], "admin")

    def test_04_member_login_kaviya(self):
        res = self.client.post("/api/auth/login", json={
            "username_or_mobile": "Kaviya",
            "password": "User@123"
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("access_token", data)
        self.assertEqual(data["user"]["role"], "member")
        self.__class__.member_token = data["access_token"]

    def test_05_rbac_member_cannot_access_admin_routes(self):
        headers = {"Authorization": f"Bearer {self.member_token}"}
        res = self.client.get("/api/admin/dashboard-stats", headers=headers)
        self.assertEqual(res.status_code, 403)
        self.assertIn("Admin privileges required", res.json()["detail"])

    def test_06_admin_dashboard_stats(self):
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = self.client.get("/api/admin/dashboard-stats", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertGreaterEqual(data["total_members"], 1)

    def test_07_user_dashboard(self):
        headers = {"Authorization": f"Bearer {self.member_token}"}
        res = self.client.get("/api/user/dashboard", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("member_name", data)

    def test_08_mutheeshwari_can_access_member_dashboard(self):
        # Mutheeshwari is both admin and member
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = self.client.get("/api/user/dashboard", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("Mutheeshwari", data["member_name"])

    def test_09_forgot_password_otp_flow(self):
        # Request OTP for Mutheeshwari (mobile: 9876543200)
        req_res = self.client.post("/api/auth/forgot-password/request-otp", json={
            "mobile_number": "9876543200"
        })
        self.assertEqual(req_res.status_code, 200)
        otp = req_res.json()["demo_otp"]
        self.assertEqual(len(otp), 6)

        # Reset with OTP
        reset_res = self.client.post("/api/auth/forgot-password/verify-reset", json={
            "mobile_number": "9876543200",
            "otp": otp,
            "new_password": "Admin@123"
        })
        self.assertEqual(reset_res.status_code, 200)

    def test_10_reports_summary_and_excel(self):
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = self.client.get("/api/reports/summary?year=2026", headers=headers)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["year"], 2026)

        excel_res = self.client.get("/api/reports/export/collection-excel?year=2026", headers=headers)
        self.assertEqual(excel_res.status_code, 200)
        self.assertIn("application/vnd.openxmlformats", excel_res.headers["content-type"])

if __name__ == "__main__":
    unittest.main()
