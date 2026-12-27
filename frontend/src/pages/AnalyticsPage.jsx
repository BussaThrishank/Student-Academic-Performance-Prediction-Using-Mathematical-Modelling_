import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api/client";
import StatCard from "../components/StatCard";
import { useToast } from "../context/ToastContext";

export default function AnalyticsPage() {
  const toast = useToast();
  const [filtersMeta, setFiltersMeta] = useState({ departments: [], semesters: [], sections: [] });
  const [department, setDepartment] = useState("");
  const [semester, setSemester] = useState("");
  const [section, setSection] = useState("");
  const [perf, setPerf] = useState(null);
  const [dist, setDist] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        department: department || undefined,
        semester: semester || undefined,
        section: section || undefined,
      };
      const [perfRes, distRes, stuRes] = await Promise.all([
        api.get("/analytics/performance", { params }),
        api.get("/analytics/distribution", { params }),
        api.get("/students", { params: { per_page: 1 } }),
      ]);
      setPerf(perfRes.data);
      setDist(distRes.data);
      setFiltersMeta(stuRes.data.filters || { departments: [], semesters: [], sections: [] });
    } catch (err) {
      toast.error(err.userMessage || "Failed to load class analytics.");
    } finally {
      setLoading(false);
    }
  }, [department, semester, section, toast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const rows = perf?.predicted_by_student || [];
  const scores = rows.map((r) => r.predicted_marks);
  const threshold = perf?.passing_threshold ?? 40;
  const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2) : "—";
  const high = scores.length ? Math.max(...scores).toFixed(2) : "—";
  const low = scores.length ? Math.min(...scores).toFixed(2) : "—";
  const passPct = scores.length
    ? ((scores.filter((s) => s >= threshold).length / scores.length) * 100).toFixed(1)
    : "0.0";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Class Analytics</h1>
        <p className="mt-1 text-sm text-slate-600">
          Deep-dive cohort correlations, semester/section comparisons, and academic support identification.
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          aria-label="Filter analytics by department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Departments</option>
          {filtersMeta.departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter analytics by semester"
          value={semester}
          onChange={(e) => setSemester(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Semesters</option>
          {filtersMeta.semesters.map((s) => (
            <option key={s} value={s}>
              Semester {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter analytics by section"
          value={section}
          onChange={(e) => setSection(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Sections</option>
          {filtersMeta.sections.map((sec) => (
            <option key={sec} value={sec}>
              Section {sec}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex h-56 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-slate-200 border-t-[#0f294a]" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Class Average" value={avg} subtitle={`${scores.length} predicted students`} />
            <StatCard title="Highest Predicted" value={high} accent="emerald" />
            <StatCard title="Lowest Predicted" value={low} accent="amber" />
            <StatCard
              title="Predicted Pass Rate"
              value={`${passPct}%`}
              subtitle={`Threshold ≥ ${threshold}`}
              accent="blue"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                Class Comparison by Semester &amp; Section
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={perf?.class_comparison || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="average_predicted" name="Avg Predicted" fill="#0f294a" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="pass_rate" name="Pass Rate %" fill="#0d9488" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                Category Distribution
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dist?.category_distribution || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Students" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                Attendance vs. Predicted Final Marks
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" dataKey="attendance" name="Attendance %" domain={[0, 100]} />
                    <YAxis type="number" dataKey="predicted_marks" name="Predicted" domain={[0, 100]} />
                    <Tooltip />
                    <Scatter data={perf?.attendance_vs_predicted || []} fill="#0f294a" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                Internal Marks vs. Predicted Final Marks
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" dataKey="internal_marks" name="Internal Marks" domain={[0, 100]} />
                    <YAxis type="number" dataKey="predicted_marks" name="Predicted" domain={[0, 100]} />
                    <Tooltip />
                    <Scatter data={perf?.internal_vs_predicted || []} fill="#0d9488" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Support Needed Students */}
          <div className="rounded-2xl border border-rose-200 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="h-5 w-5 text-rose-600" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900">
                Students Recommended for Academic Intervention ({perf?.support_needed_students?.length || 0})
              </h2>
            </div>

            {!perf?.support_needed_students?.length ? (
              <p className="text-xs text-slate-600">
                No students currently fall below the passing threshold ({threshold} marks).
              </p>
            ) : (
              <div className="table-scroll-region rounded-xl border border-slate-200">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead className="bg-rose-50/70 border-b border-rose-200 font-semibold text-rose-950">
                    <tr>
                      <th className="px-4 py-2.5">Student ID</th>
                      <th className="px-4 py-2.5">Name</th>
                      <th className="px-4 py-2.5">Sem / Sec</th>
                      <th className="px-4 py-2.5">Attendance %</th>
                      <th className="px-4 py-2.5">Internal Marks</th>
                      <th className="px-4 py-2.5">Predicted Marks</th>
                      <th className="px-4 py-2.5">Category</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {perf.support_needed_students.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#0f294a]">
                          <Link to={`/students/${s.id}`} className="hover:underline">
                            {s.student_id}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 font-medium">{s.student_name}</td>
                        <td className="px-4 py-2.5">
                          Sem {s.semester} - {s.section}
                        </td>
                        <td className="px-4 py-2.5">{s.attendance}%</td>
                        <td className="px-4 py-2.5">{s.internal_marks}</td>
                        <td className="px-4 py-2.5 font-mono font-bold text-rose-700">
                          {s.predicted_marks}
                        </td>
                        <td className="px-4 py-2.5">{s.performance_category}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
