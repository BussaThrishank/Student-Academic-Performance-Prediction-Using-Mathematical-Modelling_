import { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet, Printer } from "lucide-react";
import api from "../api/client";
import DemoModelBanner from "../components/DemoModelBanner";
import { useToast } from "../context/ToastContext";

export default function ReportsPage() {
  const toast = useToast();
  const [filtersMeta, setFiltersMeta] = useState({ departments: [], semesters: [], sections: [] });
  const [department, setDepartment] = useState("");
  const [semester, setSemester] = useState("");
  const [section, setSection] = useState("");
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const [repRes, stuRes] = await Promise.all([
        api.get("/reports/class", {
          params: {
            format: "json",
            department: department || undefined,
            semester: semester || undefined,
            section: section || undefined,
          },
        }),
        api.get("/students", { params: { per_page: 1 } }),
      ]);
      setReportData(repRes.data);
      setFiltersMeta(stuRes.data.filters || { departments: [], semesters: [], sections: [] });
    } catch (err) {
      toast.error(err.userMessage || "Failed to generate report preview.");
    } finally {
      setLoading(false);
    }
  }, [department, semester, section, toast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const buildDownloadUrl = (format) => {
    const base = import.meta.env.VITE_API_BASE_URL || "/api";
    const qs = new URLSearchParams({ format });
    if (department) qs.set("department", department);
    if (semester) qs.set("semester", semester);
    if (section) qs.set("section", section);
    return `${base}/reports/class?${qs.toString()}`;
  };

  return (
    <div className="space-y-6 print-container">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Performance Reports &amp; Exports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Generate complete class, semester-wise, or section-wise PDF and CSV reports.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={buildDownloadUrl("csv")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </a>
          <a
            href={buildDownloadUrl("pdf")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f294a] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163a66]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PDF
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print Report
          </button>
        </div>
      </div>

      {/* Report Scope Filters */}
      <div className="no-print rounded-xl border border-slate-200 bg-white p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          aria-label="Report department scope"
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
          aria-label="Report semester scope"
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
          aria-label="Report section scope"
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

      <DemoModelBanner model={reportData?.model} compact />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0f294a]">
              {reportData?.title || "Class Performance Report"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Generated: {new Date().toLocaleString()} • Model:{" "}
              {reportData?.model?.model_version || "None"}
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            <span>
              Total: <strong>{reportData?.summary?.total_students ?? 0}</strong>
            </span>
            <span>
              Avg Predicted: <strong>{reportData?.summary?.average_predicted ?? "N/A"}</strong>
            </span>
            <span>
              High: <strong>{reportData?.summary?.highest_predicted ?? "N/A"}</strong>
            </span>
            <span>
              Low: <strong>{reportData?.summary?.lowest_predicted ?? "N/A"}</strong>
            </span>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500 py-8 text-center">Generating report...</p>
        ) : !reportData?.students?.length ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            No student records match the selected report filter.
          </p>
        ) : (
          <div className="table-scroll-region rounded-xl border border-slate-200">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Student ID</th>
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Dept / Sem-Sec</th>
                  <th className="px-3 py-2.5">Att %</th>
                  <th className="px-3 py-2.5">Int</th>
                  <th className="px-3 py-2.5">Assign</th>
                  <th className="px-3 py-2.5">Quiz</th>
                  <th className="px-3 py-2.5">Prev</th>
                  <th className="px-3 py-2.5">Predicted</th>
                  <th className="px-3 py-2.5">Category</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.students.map((s) => {
                  const rec = s.latest_academic_record || {};
                  const pred = s.latest_prediction;
                  return (
                    <tr key={s.id}>
                      <td className="px-3 py-2 font-mono font-semibold text-[#0f294a]">
                        {s.student_id}
                      </td>
                      <td className="px-3 py-2 font-medium">{s.student_name}</td>
                      <td className="px-3 py-2 text-slate-600">
                        {s.department} • S{s.semester}-{s.section}
                      </td>
                      <td className="px-3 py-2">{rec.attendance ?? "—"}%</td>
                      <td className="px-3 py-2">{rec.internal_marks ?? "—"}</td>
                      <td className="px-3 py-2">{rec.assignment_marks ?? "—"}</td>
                      <td className="px-3 py-2">{rec.quiz_marks ?? "—"}</td>
                      <td className="px-3 py-2">{rec.previous_marks ?? "—"}</td>
                      <td className="px-3 py-2 font-mono font-bold text-[#0f294a]">
                        {pred ? pred.predicted_marks : "—"}
                      </td>
                      <td className="px-3 py-2">{pred ? pred.performance_category : "Pending"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
