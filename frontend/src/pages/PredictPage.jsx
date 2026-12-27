import { useEffect, useState } from "react";
import { Calculator, Info, SlidersHorizontal } from "lucide-react";
import api from "../api/client";
import DemoModelBanner from "../components/DemoModelBanner";
import { useToast } from "../context/ToastContext";

export default function PredictPage() {
  const toast = useToast();
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [modelStatus, setModelStatus] = useState(null);
  const [config, setConfig] = useState({
    passing_threshold: 40,
    categories: { excellent_min: 80, good_min: 65, average_min: 40 },
  });
  const [showSettings, setShowSettings] = useState(false);

  const [inputs, setInputs] = useState({
    attendance: "",
    internal_marks: "",
    assignment_marks: "",
    quiz_marks: "",
    previous_marks: "",
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [recentPredictions, setRecentPredictions] = useState([]);

  const loadInitial = async () => {
    try {
      const [stuRes, modelRes, cfgRes, predRes] = await Promise.all([
        api.get("/students", { params: { per_page: 100 } }),
        api.get("/model/status"),
        api.get("/predictions/settings"),
        api.get("/predictions", { params: { limit: 15 } }),
      ]);
      setStudents(stuRes.data.students || []);
      setModelStatus(modelRes.data);
      if (cfgRes.data.config) setConfig(cfgRes.data.config);
      setRecentPredictions(predRes.data.predictions || []);
    } catch (err) {
      toast.error(err.userMessage || "Failed to load prediction workspace.");
    }
  };

  useEffect(() => {
    loadInitial();
  }, []);

  const handleStudentSelect = (id) => {
    setSelectedStudentId(id);
    if (!id) return;
    const stu = students.find((s) => String(s.id) === String(id));
    if (stu?.latest_academic_record) {
      const r = stu.latest_academic_record;
      setInputs({
        attendance: String(r.attendance ?? ""),
        internal_marks: String(r.internal_marks ?? ""),
        assignment_marks: String(r.assignment_marks ?? ""),
        quiz_marks: String(r.quiz_marks ?? ""),
        previous_marks: String(r.previous_marks ?? ""),
      });
      setErrors({});
    }
  };

  const handleInputChange = (name, value) => {
    setInputs((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const validate = () => {
    const errs = {};
    const fields = [
      ["attendance", "Attendance %"],
      ["internal_marks", "Internal Marks"],
      ["assignment_marks", "Assignment Marks"],
      ["quiz_marks", "Quiz Marks"],
      ["previous_marks", "Previous Marks"],
    ];
    for (const [k, label] of fields) {
      const num = Number(inputs[k]);
      if (inputs[k] === "" || Number.isNaN(num) || num < 0 || num > 100) {
        errs[k] = `${label} must be between 0 and 100.`;
      }
    }
    return errs;
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/predictions/predict", {
        student_id: selectedStudentId || null,
        update_academic_record: Boolean(selectedStudentId),
        attendance: Number(inputs.attendance),
        internal_marks: Number(inputs.internal_marks),
        assignment_marks: Number(inputs.assignment_marks),
        quiz_marks: Number(inputs.quiz_marks),
        previous_marks: Number(inputs.previous_marks),
      });
      setResult(res.data);
      toast.success("Predicted final marks computed and saved.");
      const predRes = await api.get("/predictions", { params: { limit: 15 } });
      setRecentPredictions(predRes.data.predictions || []);
    } catch (err) {
      toast.error(err.userMessage || "Prediction failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put("/predictions/settings", {
        passing_threshold: Number(config.passing_threshold),
        categories: {
          excellent_min: Number(config.categories.excellent_min),
          good_min: Number(config.categories.good_min),
          average_min: Number(config.categories.average_min),
        },
      });
      setConfig(res.data.config);
      toast.success("Passing threshold and category rules updated.");
      setShowSettings(false);
      loadInitial();
    } catch (err) {
      toast.error(err.userMessage || "Failed to update thresholds.");
    }
  };

  const activeModel = modelStatus?.active_model;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Predict Individual Student Marks
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Evaluate predicted final examination marks using the active Multiple Linear Regression model.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSettings((prev) => !prev)}
          aria-expanded={showSettings}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Configure Thresholds
        </button>
      </div>

      <DemoModelBanner model={activeModel} />

      {showSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900">
            Configurable Passing Threshold &amp; Performance Categories
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label htmlFor="cfg-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                Passing Threshold
              </label>
              <input
                id="cfg-pass"
                type="number"
                min={0}
                max={100}
                value={config.passing_threshold}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, passing_threshold: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="cfg-avg" className="block text-xs font-semibold text-slate-700 mb-1">
                Average Min Score
              </label>
              <input
                id="cfg-avg"
                type="number"
                min={0}
                max={100}
                value={config.categories.average_min}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    categories: { ...prev.categories, average_min: e.target.value },
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="cfg-good" className="block text-xs font-semibold text-slate-700 mb-1">
                Good Min Score
              </label>
              <input
                id="cfg-good"
                type="number"
                min={0}
                max={100}
                value={config.categories.good_min}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    categories: { ...prev.categories, good_min: e.target.value },
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="cfg-exc" className="block text-xs font-semibold text-slate-700 mb-1">
                Excellent Min Score
              </label>
              <input
                id="cfg-exc"
                type="number"
                min={0}
                max={100}
                value={config.categories.excellent_min}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    categories: { ...prev.categories, excellent_min: e.target.value },
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0f294a] px-4 py-1.5 text-xs font-semibold text-white"
            >
              Save &amp; Reclassify
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Prediction Input Form */}
        <form
          onSubmit={handlePredict}
          noValidate
          className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">Academic Input Parameters</h2>

          <div>
            <label htmlFor="select-student" className="block text-xs font-semibold text-slate-700 mb-1">
              Link to Enrolled Student (Optional)
            </label>
            <select
              id="select-student"
              value={selectedStudentId}
              onChange={(e) => handleStudentSelect(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0f294a] focus:outline-none"
            >
              <option value="">Standalone / Ad-hoc Evaluation</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.student_id} — {s.student_name} (Sem {s.semester}-{s.section})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              ["attendance", "Attendance Percentage (X1)", "0–100%"],
              ["internal_marks", "Internal Exam Marks (X2)", "0–100"],
              ["assignment_marks", "Assignment Marks (X3)", "0–100"],
              ["quiz_marks", "Quiz Marks (X4)", "0–100"],
              ["previous_marks", "Previous Exam Marks (X5)", "0–100"],
            ].map(([key, label, hint]) => (
              <div key={key}>
                <label htmlFor={`pred-${key}`} className="block text-xs font-semibold text-slate-700 mb-1">
                  {label} <span className="text-rose-600">*</span>
                </label>
                <input
                  id={`pred-${key}`}
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  required
                  value={inputs[key]}
                  onChange={(e) => handleInputChange(key, e.target.value)}
                  placeholder={hint}
                  aria-invalid={Boolean(errors[key])}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f294a] focus:outline-none focus:ring-2 focus:ring-[#0f294a]/20"
                />
                {errors[key] && <p className="mt-1 text-xs text-rose-600">{errors[key]}</p>}
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting || !modelStatus?.has_active_model}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0f294a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163a66] disabled:opacity-50"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            {submitting
              ? "Computing Prediction..."
              : modelStatus?.has_active_model
              ? "Predict Final Examination Marks"
              : "Train a Model First to Enable Predictions"}
          </button>
        </form>

        {/* Prediction Result Panel */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between">
          {!result ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center py-10">
              <Calculator className="h-10 w-10 text-slate-300" aria-hidden="true" />
              <h2 className="mt-3 text-base font-semibold text-slate-800">
                Prediction Output Preview
              </h2>
              <p className="mt-1 text-xs text-slate-500 max-w-sm">
                Enter student academic metrics and submit to compute the predicted final marks using
                the fitted Multiple Linear Regression model.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Predicted Final Examination Marks
                  </p>
                  <p className="mt-1 font-mono text-4xl font-bold text-[#0f294a]">
                    {result.details.predicted_marks}
                    <span className="text-lg font-normal text-slate-500"> / 100</span>
                  </p>
                </div>
                <div className="text-right space-y-1.5">
                  <span className="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-bold text-[#0f294a]">
                    {result.details.performance_category}
                  </span>
                  {result.details.is_demo_prediction && (
                    <div>
                      <span className="inline-block rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                        DEMO MODEL ESTIMATE
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-200">
                  <span className="text-slate-500 block">Attendance (X1)</span>
                  <strong className="font-mono text-sm">{result.prediction.attendance}%</strong>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-200">
                  <span className="text-slate-500 block">Internal (X2)</span>
                  <strong className="font-mono text-sm">{result.prediction.internal_marks}</strong>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-200">
                  <span className="text-slate-500 block">Assignment (X3)</span>
                  <strong className="font-mono text-sm">{result.prediction.assignment_marks}</strong>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-200">
                  <span className="text-slate-500 block">Quiz (X4)</span>
                  <strong className="font-mono text-sm">{result.prediction.quiz_marks}</strong>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-200">
                  <span className="text-slate-500 block">Previous (X5)</span>
                  <strong className="font-mono text-sm">{result.prediction.previous_marks}</strong>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-200">
                  <span className="text-slate-500 block">Threshold Status</span>
                  <strong
                    className={
                      result.details.predicted_pass ? "text-emerald-700" : "text-rose-700"
                    }
                  >
                    {result.details.predicted_pass
                      ? `Pass (≥ ${result.details.passing_threshold})`
                      : `Support Needed (< ${result.details.passing_threshold})`}
                  </strong>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 space-y-1">
                <p>
                  <strong>Model Version:</strong>{" "}
                  <code className="font-mono">{result.details.model_version}</code>
                </p>
                <p>
                  <strong>Evaluation Metrics (Test Split):</strong> MAE ={" "}
                  {result.details.model_metrics.mae}, RMSE = {result.details.model_metrics.rmse},
                  R² = {result.details.model_metrics.r2_score}
                </p>
                <p>
                  <strong>Prediction Timestamp:</strong>{" "}
                  {new Date(result.prediction.created_at).toLocaleString()}
                </p>
              </div>

              <div className="flex items-start gap-2 rounded-lg bg-blue-50/70 border border-blue-200 px-3 py-2.5 text-xs text-slate-700">
                <Info className="h-4 w-4 text-[#0f294a] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  This output is a statistical estimate generated by Multiple Linear Regression for
                  academic planning and early support—not a guaranteed or confirmed examination result.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Predictions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900 mb-3">Saved Prediction Log</h2>
        {recentPredictions.length === 0 ? (
          <p className="text-xs text-slate-500">No predictions saved yet.</p>
        ) : (
          <div className="table-scroll-region rounded-xl border border-slate-200">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Student</th>
                  <th className="px-4 py-2.5">Inputs (Att / Int / Assg / Quiz / Prev)</th>
                  <th className="px-4 py-2.5">Predicted</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Model</th>
                  <th className="px-4 py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentPredictions.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {p.student_name} {p.student_code ? `(${p.student_code})` : ""}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">
                      {p.attendance}% / {p.internal_marks} / {p.assignment_marks} / {p.quiz_marks} /{" "}
                      {p.previous_marks}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-bold text-[#0f294a]">
                      {p.predicted_marks}
                    </td>
                    <td className="px-4 py-2.5">{p.performance_category}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">
                      {p.model_version}
                      {p.is_demo_prediction && (
                        <span className="ml-1.5 rounded bg-amber-100 px-1 py-0.5 text-[10px] font-bold text-amber-900">
                          DEMO
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">
                      {new Date(p.created_at).toLocaleString()}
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
