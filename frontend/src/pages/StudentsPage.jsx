import { useCallback, useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Edit3,
  Eye,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import api from "../api/client";
import ConfirmDialog from "../components/ConfirmDialog";
import StudentModal from "../components/StudentModal";
import { useToast } from "../context/ToastContext";

export default function StudentsPage() {
  const toast = useToast();
  const captionId = useId();

  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, per_page: 12, total: 0, pages: 1 });
  const [filtersMeta, setFiltersMeta] = useState({ departments: [], semesters: [], sections: [] });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [semester, setSemester] = useState("");
  const [section, setSection] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [batchPredicting, setBatchPredicting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/students", {
        params: {
          search: search || undefined,
          department: department || undefined,
          semester: semester || undefined,
          section: section || undefined,
          sort_by: sortBy,
          sort_dir: sortDir,
          page,
          per_page: 12,
        },
      });
      setStudents(res.data.students || []);
      setPagination(res.data.pagination || { page: 1, per_page: 12, total: 0, pages: 1 });
      setFiltersMeta(res.data.filters || { departments: [], semesters: [], sections: [] });
    } catch (err) {
      toast.error(err.userMessage || "Failed to fetch student records.");
    } finally {
      setLoading(false);
    }
  }, [search, department, semester, section, sortBy, sortDir, page, toast]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const handleSort = (col) => {
    if (sortBy === col) {
      const next = sortDir === "asc" ? "desc" : "asc";
      setSortDir(next);
      setStatusMessage(`Sorted by ${col}, ${next === "asc" ? "ascending" : "descending"}`);
    } else {
      setSortBy(col);
      setSortDir("asc");
      setStatusMessage(`Sorted by ${col}, ascending`);
    }
    setPage(1);
  };

  const renderSortIcon = (col) => {
    if (sortBy !== col) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />;
    return sortDir === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5 text-[#0f294a]" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[#0f294a]" aria-hidden="true" />
    );
  };

  const handleSaveStudent = async (payload) => {
    if (editingStudent) {
      await api.put(`/students/${editingStudent.id}`, payload);
      toast.success(`Updated ${payload.student_name} (${payload.student_id}).`);
    } else {
      await api.post("/students", payload);
      toast.success(`Added ${payload.student_name} (${payload.student_id}).`);
    }
    setModalOpen(false);
    setEditingStudent(null);
    fetchStudents();
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/students/${deleteTarget.id}`);
      toast.success(`Deleted student ${deleteTarget.student_name}.`);
      setDeleteTarget(null);
      fetchStudents();
    } catch (err) {
      toast.error(err.userMessage || "Failed to delete student.");
    } finally {
      setDeleting(false);
    }
  };

  const handlePredictAll = async () => {
    setBatchPredicting(true);
    try {
      const res = await api.post("/model/predict-all");
      toast.success(res.data.message);
      fetchStudents();
    } catch (err) {
      toast.error(err.userMessage || "Train a model before running batch predictions.");
    } finally {
      setBatchPredicting(false);
    }
  };

  const badgeClass = (cat) => {
    if (cat === "Excellent") return "bg-emerald-50 text-emerald-800 border-emerald-200";
    if (cat === "Good") return "bg-blue-50 text-blue-800 border-blue-200";
    if (cat === "Average") return "bg-amber-50 text-amber-800 border-amber-200";
    if (cat === "Needs Improvement") return "bg-rose-50 text-rose-800 border-rose-200";
    return "bg-slate-100 text-slate-600 border-slate-200";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Student Academic Records
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Add, edit, filter, and review student marks and predicted final scores.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handlePredictAll}
            disabled={batchPredicting || pagination.total === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 text-[#0f294a]" aria-hidden="true" />
            {batchPredicting ? "Predicting..." : "Run Active Model on All"}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingStudent(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0f294a] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#163a66]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Student
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <search>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            fetchStudents();
          }}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <div className="lg:col-span-2 relative">
            <label htmlFor="student-search" className="visually-hidden">
              Search students
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="student-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by Student ID, name, department..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-[#0f294a] focus:outline-none focus:ring-2 focus:ring-[#0f294a]/20"
            />
          </div>

          <div>
            <label htmlFor="filter-dept" className="visually-hidden">
              Filter by department
            </label>
            <select
              id="filter-dept"
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0f294a] focus:outline-none"
            >
              <option value="">All Departments</option>
              {filtersMeta.departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-sem" className="visually-hidden">
              Filter by semester
            </label>
            <select
              id="filter-sem"
              value={semester}
              onChange={(e) => {
                setSemester(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0f294a] focus:outline-none"
            >
              <option value="">All Semesters</option>
              {filtersMeta.semesters.map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-sec" className="visually-hidden">
              Filter by section
            </label>
            <select
              id="filter-sec"
              value={section}
              onChange={(e) => {
                setSection(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0f294a] focus:outline-none"
            >
              <option value="">All Sections</option>
              {filtersMeta.sections.map((sec) => (
                <option key={sec} value={sec}>
                  Section {sec}
                </option>
              ))}
            </select>
          </div>
        </form>
      </search>

      {/* Live region for sort announcements */}
      <div role="status" className="visually-hidden">
        {statusMessage}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={captionId}
          className="table-scroll-region"
        >
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <caption id={captionId} className="visually-hidden">
              Student academic records and predicted final marks
            </caption>
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                {[
                  ["student_id", "Student ID"],
                  ["student_name", "Student Name"],
                  ["department", "Dept / Branch"],
                  ["semester", "Sem / Sec"],
                ].map(([colKey, label]) => (
                  <th
                    key={colKey}
                    scope="col"
                    aria-sort={
                      sortBy === colKey
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className="p-0"
                  >
                    <button
                      type="button"
                      aria-description="Sortable"
                      onClick={() => handleSort(colKey)}
                      className="flex w-full items-center gap-1.5 px-4 py-3 text-left font-semibold hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#0f294a]"
                    >
                      <span>{label}</span>
                      {renderSortIcon(colKey)}
                    </button>
                  </th>
                ))}
                <th scope="col" className="px-3 py-3">Att%</th>
                <th scope="col" className="px-3 py-3">Int</th>
                <th scope="col" className="px-3 py-3">Asgn/Qz</th>
                <th scope="col" className="px-3 py-3">Prev</th>
                <th scope="col" className="px-3 py-3">Predicted</th>
                <th scope="col" className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-sm text-slate-500">
                    Loading student records...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-sm text-slate-500">
                    No student records match your current criteria. Add a student manually or
                    import via Bulk Upload.
                  </td>
                </tr>
              ) : (
                students.map((s) => {
                  const rec = s.latest_academic_record || {};
                  const pred = s.latest_prediction;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/80 transition">
                      <th scope="row" className="px-3 py-3 font-mono text-xs font-semibold text-[#0f294a]">
                        {s.student_id}
                      </th>
                      <td className="px-3 py-3 font-medium text-slate-900">
                        <Link to={`/students/${s.id}`} className="hover:underline">
                          {s.student_name}
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600">
                        <div className="font-medium text-slate-800">{s.department}</div>
                        <div>{s.branch}</div>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                        S{s.semester} • {s.section}
                      </td>
                      <td className="px-3 py-3 tabular-nums text-xs">{rec.attendance ?? "—"}%</td>
                      <td className="px-3 py-3 tabular-nums text-xs">{rec.internal_marks ?? "—"}</td>
                      <td className="px-3 py-3 tabular-nums text-xs whitespace-nowrap">
                        {rec.assignment_marks ?? "—"} / {rec.quiz_marks ?? "—"}
                      </td>
                      <td className="px-3 py-3 tabular-nums text-xs">{rec.previous_marks ?? "—"}</td>
                      <td className="px-3 py-3">
                        {pred ? (
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-900">
                              {pred.predicted_marks}
                            </span>
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClass(
                                pred.performance_category
                              )}`}
                            >
                              {pred.performance_category}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Not predicted</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/students/${s.id}`}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0f294a]"
                            title="View Profile"
                            aria-label={`View profile for ${s.student_name}`}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStudent(s);
                              setModalOpen(true);
                            }}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0f294a]"
                            title="Edit Student"
                            aria-label={`Edit ${s.student_name}`}
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                            title="Delete Student"
                            aria-label={`Delete ${s.student_name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <p>
            Showing <strong>{students.length}</strong> of <strong>{pagination.total}</strong>{" "}
            students (Page {pagination.page} of {Math.max(1, pagination.pages)})
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= pagination.pages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <StudentModal
        open={modalOpen}
        initialStudent={editingStudent}
        onClose={() => {
          setModalOpen(false);
          setEditingStudent(null);
        }}
        onSave={handleSaveStudent}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Student Record?"
        message={
          deleteTarget
            ? `Are you sure you want to delete ${deleteTarget.student_name} (${deleteTarget.student_id})? This will permanently remove their academic records and prediction history.`
            : ""
        }
        confirmLabel="Delete Student"
        destructive
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
