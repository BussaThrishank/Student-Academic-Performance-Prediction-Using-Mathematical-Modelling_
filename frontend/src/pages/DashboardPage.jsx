import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileSpreadsheet,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api/client";
import DemoModelBanner from "../components/DemoModelBanner";
import StatCard from "../components/StatCard";

const CATEGORY_COLORS = {
  Excellent: "#0f294a",
  Good: "#1d4ed8",
  Average: "#d97706",
  "Needs Improvement": "#dc2626",
};

export default function DashboardPage() {
  const [overview, setOverview] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [distribution, setDistribution] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [ovRes, perfRes, distRes] = await Promise.all([
          api.get("/analytics/overview"),
          api.get("/analytics/performance"),
          api.get("/analytics/distribution"),
        ]);
        if (!active) return;
        setOverview(ovRes.data);
        setPerformance(perfRes.data);
        setDistribution(distRes.data);
      } catch (err) {
        if (!active) return;
        setError(err.userMessage || "Failed to load dashboard data.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-slate-200 border-t-[#0f294a]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        {error}
      </div>
    );
  }

  const kpis = overview?.kpis || {};
  const activeModel = overview?.active_model;
  const recent = overview?.recent_activity || {};
  const hasPredictedData = (kpis.predicted_students || 0) > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Academic Performance Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live class summary, regression predictions, and early intervention indicators.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/students"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Manage Students
          </Link>
          <Link
            to="/predict"
            className="rounded-lg bg-[#0f294a] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163a66]"
          >
            Predict Individual Marks
          </Link>
        </div>
      </div>

      <DemoModelBanner model={activeModel} />

      {/* KPI Cards */}
      <section aria-label="Key performance metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="Total Students"
          value={kpis.total_students ?? 0}
          subtitle={`${kpis.predicted_students ?? 0} students with predictions`}
          icon={Users}
          accent="navy"
        />
        <StatCard
          title="Average Predicted Marks"
          value={kpis.average_predicted_marks !== null ? `${kpis.average_predicted_marks}` : "—"}
          subtitle="Out of 100 marks"
          icon={Award}
          accent="blue"
        />
        <StatCard
          title="Highest Predicted Marks"
          value={kpis.highest_predicted_marks !== null ? `${kpis.highest_predicted_marks}` : "—"}
          subtitle="Top predicted class score"
          icon={TrendingUp}
          accent="emerald"
        />
        <StatCard
          title="Lowest Predicted Marks"
          value={kpis.lowest_predicted_marks !== null ? `${kpis.lowest_predicted_marks}` : "—"}
          subtitle="Minimum predicted class score"
          icon={TrendingDown}
          accent="amber"
        />
        <StatCard
          title="Predicted to Pass"
          value={kpis.students_predicted_to_pass ?? 0}
          subtitle={`${kpis.pass_percentage ?? 0}% (Threshold ≥ ${kpis.passing_threshold ?? 40})`}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Requiring Support"
          value={kpis.students_requiring_support ?? 0}
          subtitle={`Below passing threshold (${kpis.passing_threshold ?? 40})`}
          icon={AlertTriangle}
          accent="rose"
        />
      </section>

      {/* Charts */}
      {!hasPredictedData ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileSpreadsheet className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            No Student Predictions Available Yet
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
            Train a Multiple Linear Regression model and add or upload student records to populate
            live class charts and distributions.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              to="/model"
              className="rounded-lg bg-[#0f294a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163a66]"
            >
              1. Train Model
            </Link>
            <Link
              to="/upload"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              2. Upload / Add Students
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Chart 1: Class Performance Distribution */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">
              Class Performance Distribution
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Student counts grouped by predicted final score range
            </p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distribution?.score_distribution || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="range" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Students" fill="#0f294a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Performance Category Distribution */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">
              Performance Category Breakdown
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Distribution across configurable academic tiers
            </p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distribution?.category_distribution || []}
                    dataKey="count"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={86}
                    paddingAngle={3}
                  >
                    {(distribution?.category_distribution || []).map((entry) => (
                      <Cell
                        key={entry.category}
                        fill={CATEGORY_COLORS[entry.category] || "#64748b"}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 3: Predicted Marks by Student */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
            <h2 className="text-sm font-bold text-slate-900">
              Predicted Marks by Student
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Latest predicted final examination scores across enrolled students (showing up to 25)
            </p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={(performance?.predicted_by_student || []).slice(0, 25)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="student_id" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value) => [`${value} / 100`, "Predicted Marks"]}
                    labelFormatter={(label, payload) =>
                      payload?.[0]?.payload?.student_name
                        ? `${label} — ${payload[0].payload.student_name}`
                        : label
                    }
                  />
                  <Bar
                    dataKey="predicted_marks"
                    name="Predicted Marks"
                    fill="#1d4ed8"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 4: Attendance vs Predicted Marks */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">
              Attendance vs. Predicted Marks
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Relationship between attendance percentage (X1) and predicted final marks (Y)
            </p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    dataKey="attendance"
                    name="Attendance %"
                    domain={[0, 100]}
                    tick={{ fontSize: 12 }}
                  />
                  <YAxis
                    type="number"
                    dataKey="predicted_marks"
                    name="Predicted Marks"
                    domain={[0, 100]}
                    tick={{ fontSize: 12 }}
                  />
                  <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                  <Scatter
                    name="Students"
                    data={performance?.attendance_vs_predicted || []}
                    fill="#0f294a"
                  />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 5: Internal Marks vs Predicted Marks */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">
              Internal Marks vs. Predicted Marks
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Relationship between internal exam marks (X2) and predicted final marks (Y)
            </p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    dataKey="internal_marks"
                    name="Internal Marks"
                    domain={[0, 100]}
                    tick={{ fontSize: 12 }}
                  />
                  <YAxis
                    type="number"
                    dataKey="predicted_marks"
                    name="Predicted Marks"
                    domain={[0, 100]}
                    tick={{ fontSize: 12 }}
                  />
                  <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                  <Scatter
                    name="Students"
                    data={performance?.internal_vs_predicted || []}
                    fill="#0d9488"
                  />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <section aria-label="Recent activity" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Recently Added Students</h2>
            <Link to="/students" className="text-xs font-semibold text-[#0f294a] hover:underline">
              View all
            </Link>
          </div>
          {recent.students?.length ? (
            <ul className="divide-y divide-slate-100">
              {recent.students.map((s) => (
                <li key={s.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <Link
                      to={`/students/${s.id}`}
                      className="font-semibold text-slate-900 hover:text-[#0f294a] hover:underline"
                    >
                      {s.student_name}
                    </Link>
                    <p className="text-slate-500">
                      {s.student_id} • {s.department} (Sem {s.semester}-{s.section})
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[#0f294a]">
                    {s.latest_prediction ? `${s.latest_prediction.predicted_marks}` : "—"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500 py-4">No students recorded yet.</p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Recent Bulk Uploads</h2>
            <Link to="/upload" className="text-xs font-semibold text-[#0f294a] hover:underline">
              Upload file
            </Link>
          </div>
          {recent.uploads?.length ? (
            <ul className="divide-y divide-slate-100">
              {recent.uploads.map((u) => (
                <li key={u.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="min-w-0 pr-2">
                    <p className="font-semibold text-slate-900 truncate">{u.filename}</p>
                    <p className="text-slate-500">
                      {u.upload_type === "training" ? "Historical Training" : "Student Roster"} •{" "}
                      {new Date(u.upload_date).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                    {u.successful_rows}/{u.total_rows}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500 py-4">No bulk uploads yet.</p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Recent Predictions</h2>
            <Link to="/predict" className="text-xs font-semibold text-[#0f294a] hover:underline">
              New prediction
            </Link>
          </div>
          {recent.predictions?.length ? (
            <ul className="divide-y divide-slate-100">
              {recent.predictions.map((p) => (
                <li key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{p.student_name}</p>
                    <p className="text-slate-500">
                      {p.performance_category}{" "}
                      {p.is_demo_prediction && (
                        <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                          DEMO
                        </span>
                      )}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-[#0f294a]">
                    {p.predicted_marks}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500 py-4">No predictions generated yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
