import { useEffect, useState } from "react";
import { ShieldCheck, Trash2, UserPlus } from "lucide-react";
import api from "../api/client";
import ConfirmDialog from "../components/ConfirmDialog";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export default function LecturersPage() {
  const { lecturer, isHead } = useAuth();
  const toast = useToast();

  const [lecturers, setLecturers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadLecturers = async () => {
    setLoading(true);
    try {
      const res = await api.get("/auth/lecturers");
      setLecturers(res.data.lecturers || []);
    } catch (err) {
      toast.error(err.userMessage || "Failed to load lecturer accounts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isHead) {
      loadLecturers();
    } else {
      setLoading(false);
    }
  }, [isHead]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters long.");
      return;
    }
    setCreating(true);
    try {
      const res = await api.post("/auth/lecturers", {
        name: name.trim(),
        email: email.trim(),
        password,
        role: "lecturer",
      });
      toast.success(res.data.message);
      setName("");
      setEmail("");
      setPassword("");
      loadLecturers();
    } catch (err) {
      toast.error(err.userMessage || "Failed to create lecturer account.");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.delete(`/auth/lecturers/${deleteTarget.id}`);
      toast.success(res.data.message);
      setDeleteTarget(null);
      loadLecturers();
    } catch (err) {
      toast.error(err.userMessage || "Failed to remove lecturer account.");
    } finally {
      setDeleting(false);
    }
  };

  if (!isHead) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
        Only the Head of Department can access lecturer account management.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Manage Lecturer Accounts
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Head-only access: create and manage authorized lecturer credentials.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-[#0f294a]" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">Create Lecturer Account</h2>
          </div>

          <div>
            <label htmlFor="new-lec-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name <span className="text-rose-600">*</span>
            </label>
            <input
              id="new-lec-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Prof. Meera Iyer"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f294a] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="new-lec-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Institutional Email <span className="text-rose-600">*</span>
            </label>
            <input
              id="new-lec-email"
              type="email"
              required
              spellCheck="false"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="meera.iyer@college.edu"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f294a] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="new-lec-pw" className="block text-xs font-semibold text-slate-700 mb-1">
              Temporary Password (min 8 chars) <span className="text-rose-600">*</span>
            </label>
            <input
              id="new-lec-pw"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f294a] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full rounded-lg bg-[#0f294a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163a66] disabled:opacity-60"
          >
            {creating ? "Creating Account..." : "Create Lecturer Account"}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <ShieldCheck className="h-5 w-5 text-[#0f294a]" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              Authorized Lecturers ({lecturers.length})
            </h2>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500">Loading lecturers...</p>
          ) : (
            <div className="table-scroll-region rounded-xl border border-slate-200">
              <table className="w-full min-w-[500px] border-collapse text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Name</th>
                    <th className="px-4 py-2.5">Email</th>
                    <th className="px-4 py-2.5">Role</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lecturers.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{l.name}</td>
                      <td className="px-4 py-2.5 text-slate-600">{l.email}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${
                            l.role === "head"
                              ? "bg-[#0f294a] text-white"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {l.role}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {l.id !== lecturer?.id ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(l)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                            aria-label={`Delete ${l.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">You</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Lecturer Account?"
        message={
          deleteTarget
            ? `Are you sure you want to remove ${deleteTarget.name} (${deleteTarget.email})? They will no longer be able to log in.`
            : ""
        }
        confirmLabel="Remove Lecturer"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
