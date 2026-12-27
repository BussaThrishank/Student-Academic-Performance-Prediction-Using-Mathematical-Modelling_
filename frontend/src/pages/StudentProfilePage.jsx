import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Download, FileSpreadsheet, Printer } from "lucide-react";
import api from "../api/client";
import DemoModelBanner from "../components/DemoModelBanner";
import { useToast } from "../context/ToastContext";

export default function StudentProfilePage() {
  const { id } = useParams();
  const toast = useToast();
  const [student, setStudent] = useState(null);
  const [model, setModel] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [stuRes, modelRes] = await Promise.all([
          api.get(`/students/${id}`),
          api.get("/model/status"),
        ]);
        if (!active) return;
        setStudent(stuRes.data.student);
        setModel(modelRes.data.active_model);
      } catch (err) {
        toast.error(err.userMessage || "Failed to load student profile.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, toast]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-slate-200 border-t-[#0f294a]" />
      </div>
    );
  }

  if (!student) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm text-slate-600">Student record not found.</p>
        <Link to="/students" className="mt-3 inline-block text-xs font-semibold text-[#0f294a] hover:underline">
          ← Back to Students
        </Link>
      </div>
    );
  }

  const rec = student.latest_academic_record || {};
  const pred = student.latest_prediction;
  const apiBase = import.meta.env.VITE_API_BASE_URL || "/api";

  return (
    <div className="space-y-6 print-container">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/students"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0f294a]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Students
        </Link>
        <div className="flex flex-wrap gap-2">
          <a
            href={`${apiBase}/reports/students/${student.id}?format=csv`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Download CSV
          </a>
          <a
            href={`${apiBase}/reports/students/${student.id}?format=pdf`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f294a] px-3 py-2 text-xs font-semibold text-white hover:bg-[#163a66]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PDF Report
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print
          </button>
        </div>
      </div>

      <DemoModelBanner model={model} compact />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#0f294a]">
              {student.student_id}
            </span>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{student.student_name}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {student.department} • {student.branch} • Semester {student.semester} • Section{" "}
              {student.section}
            </p>
          </div>
          {pred && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Predicted Final Marks
              </p>
              <p className="mt-1 font-mono text-3xl font-bold text-[#0f294a]">
                {pred.predicted_marks}
                <span className="text-sm font-normal text-slate-500"> / 100</span>
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-700">
                {pred.performance_category}
                {pred.is_demo_prediction && (
                  <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                    DEMO MODEL
                  </span>
                )}
              </p>
            </div>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            ["Attendance (X1)", `${rec.attendance ?? "—"}%`],
            ["Internal Marks (X2)", rec.internal_marks ?? "—"],
            ["Assignment Marks (X3)", rec.assignment_marks ?? "—"],
            ["Quiz Marks (X4)", rec.quiz_marks ?? "—"],
            ["Previous Marks (X5)", rec.previous_marks ?? "—"],
            ["Actual Final Marks", rec.actual_final_marks ?? "Pending"],
          ].map(([label, val]) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-[11px] font-semibold uppercase text-slate-500">{label}</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900">{val}</p>
            </div>
          ))}
        </div>

        <div className="mt-8">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Prediction History</h2>
          {student.predictions?.length ? (
            <div className="table-scroll-region rounded-xl border border-slate-200">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Predicted Marks</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5">Model Version</th>
                    <th className="px-4 py-2.5">Model Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {student.predictions.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 text-slate-600">
                        {new Date(p.created_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#0f294a]">
                        {p.predicted_marks}
                      </td>
                      <td className="px-4 py-2.5 font-medium">{p.performance_category}</td>
                      <td className="px-4 py-2.5 font-mono">{p.model_version}</td>
                      <td className="px-4 py-2.5">
                        {p.is_demo_prediction ? "Synthetic Demo" : "Historical Production"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              No predictions have been generated for this student yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
