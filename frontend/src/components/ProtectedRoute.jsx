import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute() {
  const { lecturer, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-3 border-slate-200 border-t-[#0f294a]" />
          <p className="text-sm font-medium text-slate-600">Verifying lecturer session...</p>
        </div>
      </div>
    );
  }

  if (!lecturer) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
