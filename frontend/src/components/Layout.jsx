import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Calculator,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Sigma,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/students", label: "Students", icon: Users },
  { to: "/upload", label: "Bulk Upload", icon: Upload },
  { to: "/predict", label: "Predict Marks", icon: Calculator },
  { to: "/model", label: "ML Model & Equation", icon: Sigma },
  { to: "/analytics", label: "Class Analytics", icon: BarChart3 },
  { to: "/reports", label: "Reports & Exports", icon: FileText },
];

export default function Layout() {
  const { lecturer, isHead, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = isHead
    ? [...NAV_ITEMS, { to: "/lecturers", label: "Manage Lecturers", icon: ShieldCheck }]
    : NAV_ITEMS;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const handleLogout = async () => {
    await logout();
    toast.info("Signed out of lecturer portal.");
    navigate("/login", { replace: true });
  };

  const renderNavLinks = () => (
    <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3 py-4">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-white/15 text-white shadow-xs"
                  : "text-slate-200 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  const sidebarFooter = (
    <div className="border-t border-white/15 p-4">
      <div className="flex items-center gap-3 rounded-lg bg-white/10 px-3 py-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-400/20 text-xs font-bold text-blue-100">
          {lecturer?.name?.slice(0, 2).toUpperCase() || "LC"}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-white">{lecturer?.name}</p>
          <p className="truncate text-[11px] text-slate-300">{lecturer?.email}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={handleLogout}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10 transition focus-visible:outline-2 focus-visible:outline-white"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        Sign Out
      </button>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0f294a] text-white shadow-xl">
        <div className="flex items-center gap-3 border-b border-white/15 px-5 py-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <GraduationCap className="h-6 w-6 text-blue-200" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-white leading-tight">
              Student Performance
            </p>
            <p className="text-[11px] font-medium text-blue-200">
              Predict. Analyse. Improve.
            </p>
          </div>
        </div>
        <div className="px-4 pt-3">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-500/20 px-2.5 py-1 text-[11px] font-medium text-blue-100">
            <FileSpreadsheet className="h-3 w-3" aria-hidden="true" />
            Lecturer ERP Portal
          </span>
        </div>
        {renderNavLinks()}
        {sidebarFooter}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside
            id="mobile-sidebar"
            className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#0f294a] text-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/15 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="h-6 w-6 text-blue-200" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider">
                    Student Performance
                  </p>
                  <p className="text-[11px] text-blue-200">Predict. Analyse. Improve.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks()}
            {sidebarFooter}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur-xs px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-sidebar"
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-[#0f294a]">
                STUDENT PERFORMANCE ANALYTICS
              </span>
              <span aria-hidden="true">•</span>
              <span>BTech 2nd-Year Equation Modelling</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              {isHead ? "Head" : "Lecturer"}: {lecturer?.name}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
