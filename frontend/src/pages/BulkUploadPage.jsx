import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";

export default function BulkUploadPage() {
  const toast = useToast();
  const [uploadType, setUploadType] = useState("students");
  const [file, setFile] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);

  const loadHistory = async () => {
    try {
      const res = await api.get("/uploads/history");
      setHistory(res.data.history || []);
    } catch {
      // ignore initial
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handlePreview = async (e) => {
    e.preventDefault();
    if (!file) {
      toast.error("Please select a .csv or .xlsx file first.");
      return;
    }

    setPreviewing(true);
    setSummary(null);
    setPreviewData(null);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_type", uploadType);

    try {
      const res = await api.post("/uploads/preview", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setPreviewData(res.data);
      toast.info(
        `Validated ${res.data.total_rows} rows: ${res.data.valid_count} valid, ${res.data.error_count} errors.`
      );
    } catch (err) {
      toast.error(err.userMessage || "Failed to parse uploaded file.");
    } finally {
      setPreviewing(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!previewData?.upload_token) return;
    setCommitting(true);
    try {
      const res = await api.post("/uploads", { upload_token: previewData.upload_token });
      setSummary(res.data.summary);
      setPreviewData(null);
      setFile(null);
      toast.success(res.data.message);
      loadHistory();
    } catch (err) {
      toast.error(err.userMessage || "Failed to commit uploaded records.");
    } finally {
      setCommitting(false);
    }
  };

  const apiBase = import.meta.env.VITE_API_BASE_URL || "/api";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Bulk CSV &amp; Excel Upload
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Import student rosters or historical training datasets with row-wise validation.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`${apiBase}/uploads/template?format=csv`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Sample CSV Template
          </a>
          <a
            href={`${apiBase}/uploads/template?format=xlsx`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Sample Excel (.xlsx)
          </a>
        </div>
      </div>

      {/* Upload Form */}
      <form
        onSubmit={handlePreview}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5"
      >
        <fieldset>
          <legend className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            1. Select Dataset Purpose
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                uploadType === "students"
                  ? "border-[#0f294a] bg-blue-50/40"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="upload_type"
                value="students"
                checked={uploadType === "students"}
                onChange={() => {
                  setUploadType("students");
                  setPreviewData(null);
                }}
                className="mt-1 accent-[#0f294a]"
              />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  New Student Academic Records
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Imports students into the roster and predicts final marks if a model is active.{" "}
                  <code>final_marks</code> column is optional.
                </p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                uploadType === "training"
                  ? "border-[#0f294a] bg-blue-50/40"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="upload_type"
                value="training"
                checked={uploadType === "training"}
                onChange={() => {
                  setUploadType("training");
                  setPreviewData(null);
                }}
                className="mt-1 accent-[#0f294a]"
              />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Historical Training Dataset
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Stored separately from current students for Multiple Linear Regression training.{" "}
                  <code>final_marks</code> column is required.
                </p>
              </div>
            </label>
          </div>
        </fieldset>

        <div>
          <label htmlFor="bulk-file" className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            2. Select CSV or Excel (.xlsx) File
          </label>
          <div className="flex flex-wrap items-center gap-4">
            <input
              id="bulk-file"
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setPreviewData(null);
                setSummary(null);
              }}
              className="block w-full max-w-md text-sm text-slate-700 file:mr-4 file:rounded-lg file:border-0 file:bg-[#0f294a] file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-[#163a66]"
            />
            <button
              type="submit"
              disabled={!file || previewing}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0f294a] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#163a66] disabled:opacity-50"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {previewing ? "Validating File..." : "Validate & Preview Data"}
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Required columns:{" "}
            <code className="text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">
              student_id, student_name, department, branch, semester, section, attendance,
              internal_marks, assignment_marks, quiz_marks, previous_marks
            </code>{" "}
            (+ <code className="text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">final_marks</code>{" "}
            {uploadType === "training" ? "required" : "optional"}).
          </p>
        </div>
      </form>

      {/* Upload Commit Summary */}
      {summary && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950 flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-bold">Upload Completed: {summary.filename}</p>
            <p className="mt-1">
              Imported <strong>{summary.successful_rows}</strong> valid records out of{" "}
              <strong>{summary.total_rows}</strong> rows ({summary.failed_rows} invalid/skipped).
            </p>
          </div>
        </div>
      )}

      {/* Preview & Row-wise Validation Errors */}
      {previewData && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Validation Preview — {previewData.filename}
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Total rows: <strong>{previewData.total_rows}</strong> • Valid:{" "}
                <strong className="text-emerald-700">{previewData.valid_count}</strong> • Errors:{" "}
                <strong className="text-rose-700">{previewData.error_count}</strong>
              </p>
            </div>
            <button
              type="button"
              disabled={previewData.valid_count === 0 || committing}
              onClick={handleConfirmImport}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {committing
                ? "Importing..."
                : `Confirm & Import ${previewData.valid_count} Valid Records`}
            </button>
          </div>

          {previewData.errors?.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-900">
                <AlertCircle className="h-4 w-4 text-rose-700" aria-hidden="true" />
                Row-wise Validation Errors (Invalid rows will not be imported)
              </div>
              <ul className="max-h-48 overflow-y-auto space-y-1.5 text-xs text-rose-800">
                {previewData.errors.map((errItem) => (
                  <li key={errItem.row}>
                    <strong>Row {errItem.row}</strong>{" "}
                    {errItem.student_id ? `(${errItem.student_id})` : ""}:{" "}
                    {Object.values(errItem.errors).join("; ")}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="table-scroll-region rounded-xl border border-slate-200">
            <table className="w-full min-w-[800px] border-collapse text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Row</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Student ID</th>
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Dept</th>
                  <th className="px-3 py-2.5">Sem/Sec</th>
                  <th className="px-3 py-2.5">Att%</th>
                  <th className="px-3 py-2.5">Int</th>
                  <th className="px-3 py-2.5">Assign</th>
                  <th className="px-3 py-2.5">Quiz</th>
                  <th className="px-3 py-2.5">Prev</th>
                  <th className="px-3 py-2.5">Final</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewData.preview_rows.map((row) => (
                  <tr
                    key={row.row}
                    className={row.status === "invalid" ? "bg-rose-50/70" : "bg-white"}
                  >
                    <td className="px-3 py-2 font-mono">{row.row}</td>
                    <td className="px-3 py-2">
                      {row.status === "valid" ? (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          VALID
                        </span>
                      ) : (
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                          ERROR
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono">{row.data.student_id ?? "—"}</td>
                    <td className="px-3 py-2">{row.data.student_name ?? "—"}</td>
                    <td className="px-3 py-2">{row.data.department ?? "—"}</td>
                    <td className="px-3 py-2">
                      {row.data.semester ?? "—"}-{row.data.section ?? "—"}
                    </td>
                    <td className="px-3 py-2">{row.data.attendance ?? "—"}</td>
                    <td className="px-3 py-2">{row.data.internal_marks ?? "—"}</td>
                    <td className="px-3 py-2">{row.data.assignment_marks ?? "—"}</td>
                    <td className="px-3 py-2">{row.data.quiz_marks ?? "—"}</td>
                    <td className="px-3 py-2">{row.data.previous_marks ?? "—"}</td>
                    <td className="px-3 py-2">
                      {row.data.actual_final_marks ?? row.data.final_marks ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Upload History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900 mb-4">Upload Audit History</h2>
        {history.length === 0 ? (
          <p className="text-xs text-slate-500">No bulk upload operations recorded yet.</p>
        ) : (
          <div className="table-scroll-region rounded-xl border border-slate-200">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Filename</th>
                  <th className="px-4 py-2.5">Dataset Type</th>
                  <th className="px-4 py-2.5">Total Rows</th>
                  <th className="px-4 py-2.5">Imported</th>
                  <th className="px-4 py-2.5">Failed</th>
                  <th className="px-4 py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{h.filename}</td>
                    <td className="px-4 py-2.5 capitalize">{h.upload_type}</td>
                    <td className="px-4 py-2.5">{h.total_rows}</td>
                    <td className="px-4 py-2.5 font-semibold text-emerald-700">
                      {h.successful_rows}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-rose-700">{h.failed_rows}</td>
                    <td className="px-4 py-2.5 text-slate-500">
                      {new Date(h.upload_date).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
