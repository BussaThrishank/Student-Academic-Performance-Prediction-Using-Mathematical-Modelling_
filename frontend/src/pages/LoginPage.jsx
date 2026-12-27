import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, GraduationCap, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export default function LoginPage() {
  const { lecturer, needsSetup, loading, login, setupInitialLecturer } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && lecturer) {
      navigate("/", { replace: true });
    }
  }, [loading, lecturer, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (needsSetup) {
      if (name.trim().length < 2) {
        setError("Please enter your full name (at least 2 characters).");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    setSubmitting(true);
    try {
      if (needsSetup) {
        await setupInitialLecturer(name.trim(), email.trim(), password);
        toast.success("Lecturer account initialized. Welcome to Student Performance Analytics.");
      } else {
        await login(email.trim(), password, remember);
        toast.success("Welcome back.");
      }
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.userMessage || "Authentication failed. Please check your details.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="h-9 w-9 animate-spin rounded-full border-3 border-slate-200 border-t-[#0f294a]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0f294a] text-white shadow-lg">
          <GraduationCap className="h-8 w-8" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#0f294a]">
          STUDENT PERFORMANCE ANALYTICS
        </h1>
        <p className="mt-1 text-sm font-medium text-slate-600">
          Predict. Analyse. Improve.
        </p>
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-slate-200/70 px-3 py-1 text-xs font-semibold text-slate-700">
          <Lock className="h-3.5 w-3.5 text-[#0f294a]" aria-hidden="true" />
          Lecturer-Only Academic ERP Portal
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-8 shadow-sm sm:px-10">
          {needsSetup ? (
            <div className="mb-6 rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs text-blue-950 flex gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#0f294a] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">First-Time Lecturer Setup</p>
                <p className="mt-0.5 text-blue-900">
                  No lecturer account exists yet. Create your secure lecturer administrator
                  account to unlock the portal.
                </p>
              </div>
            </div>
          ) : (
            <div className="mb-6">
              <h2 className="text-lg font-bold text-slate-900">Lecturer Sign In</h2>
              <p className="mt-1 text-xs text-slate-500">
                Sign in with your authorized lecturer credentials.
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {needsSetup && (
              <div>
                <label htmlFor="lecturer-name" className="block text-sm font-medium text-slate-700 mb-1">
                  Lecturer Full Name
                </label>
                <input
                  id="lecturer-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dr. Rajesh Kumar"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0f294a] focus:outline-none focus:ring-2 focus:ring-[#0f294a]/20"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">
                Institutional Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck="false"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="lecturer@college.edu"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0f294a] focus:outline-none focus:ring-2 focus:ring-[#0f294a]/20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0f294a]"
                >
                  {showPassword ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Hide
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Show
                    </>
                  )}
                </button>
              </div>
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={needsSetup ? "new-password" : "current-password"}
                minLength={needsSetup ? 8 : undefined}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={needsSetup ? "At least 8 characters" : "Enter your password"}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0f294a] focus:outline-none focus:ring-2 focus:ring-[#0f294a]/20"
              />
            </div>

            {needsSetup && (
              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Confirm Password
                </label>
                <input
                  id="confirm-password"
                  name="confirm_password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0f294a] focus:outline-none focus:ring-2 focus:ring-[#0f294a]/20"
                />
              </div>
            )}

            {!needsSetup && (
              <div className="flex items-center gap-2">
                <input
                  id="remember"
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#0f294a]"
                />
                <label htmlFor="remember" className="text-xs text-slate-600">
                  Keep lecturer session active
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-lg bg-[#0f294a] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#163a66] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f294a] disabled:opacity-60 transition"
            >
              {submitting
                ? needsSetup
                  ? "Creating Lecturer Account..."
                  : "Signing In..."
                : needsSetup
                ? "Initialize Lecturer Account"
                : "Sign In"}
            </button>
          </form>
        </div>
        <p className="mt-6 text-center text-xs text-slate-500">
          BTech 2nd-Year Equation Modelling Project • Multiple Linear Regression Analytics
        </p>
      </div>
    </div>
  );
}
