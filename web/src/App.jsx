import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";
import AppLayout from "./components/AppLayout.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Profile from "./pages/Profile.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";
import VerifyEmail from "./pages/VerifyEmail.jsx";
import Activity from "./pages/Activity.jsx";
import AuditLog from "./pages/AuditLog.jsx";
import StockManagement from "./pages/StockManagement.jsx";
import AdminUsers from "./pages/AdminUsers.jsx";
import PublicHome from "./pages/PublicHome.jsx";
import PublicationManagement from "./pages/PublicationManagement.jsx";
import PublicPublicationDetail from "./pages/PublicPublicationDetail.jsx";

function Private() {
  const { user, loading } = useAuth();
  if (loading) return <p className="center">Chargement...</p>;
  return user ? <AppLayout /> : <Navigate to="/login" replace />;
}

function Public({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="center">Chargement...</p>;
  return user ? <Navigate to="/workspace" replace /> : children;
}

function ApprovedOnly() {
  const { user } = useAuth();
  return user?.account_status === "approved" ? <Outlet /> : <Navigate to="/workspace" replace />;
}

function StockOnly() {
  const { user } = useAuth();
  return (user?.is_superuser || user?.service_code === "stock") ? <Outlet /> : <Navigate to="/workspace" replace />;
}

function PublicationOnly() {
  const { user } = useAuth();
  return (user?.is_superuser || user?.service_code === "publication") ? <Outlet /> : <Navigate to="/workspace" replace />;
}

function AdminOnly() {
  const { user } = useAuth();
  return (user?.role === "admin" || user?.is_superuser) ? <Outlet /> : <Navigate to="/workspace" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PublicHome />} />
      <Route path="/publications/:id" element={<PublicPublicationDetail />} />
      <Route element={<Private />}>
        <Route path="/workspace" element={<Dashboard />} />
        <Route path="/profile" element={<Profile />} />
        <Route element={<ApprovedOnly />}>
          <Route path="/activity" element={<Activity />} />
          <Route element={<StockOnly />}>
            <Route path="/stock" element={<StockManagement section="Vue d'ensemble" />} />
            <Route path="/stock/products" element={<StockManagement section="Produits" />} />
            <Route path="/stock/warehouses" element={<StockManagement section="Entrepôts" />} />
            <Route path="/stock/inventory" element={<StockManagement section="Stocks" />} />
            <Route path="/stock/expiry" element={<StockManagement section="Péremption" />} />
            <Route path="/stock/movements" element={<StockManagement section="Mouvements" />} />
            <Route path="/stock/members" element={<StockManagement section="Membres" />} />
          </Route>
          <Route element={<PublicationOnly />}>
            <Route path="/publication" element={<PublicationManagement />} />
          </Route>
          <Route element={<AdminOnly />}>
            <Route path="/audit" element={<AuditLog />} />
            <Route path="/users" element={<AdminUsers />} />
          </Route>
        </Route>
      </Route>
      <Route path="/login" element={<Public><Login /></Public>} />
      <Route path="/register" element={<Public><Register /></Public>} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
