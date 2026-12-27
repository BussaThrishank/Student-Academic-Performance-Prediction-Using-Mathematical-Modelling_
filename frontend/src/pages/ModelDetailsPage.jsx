import { useEffect, useState } from "react";
import { Database, FlaskConical, Play, RefreshCw, Sigma } from "lucide-react";
import api from "../api/client";
import DemoModelBanner from "../components/DemoModelBanner";
import { useToast } from "../context/ToastContext";

export default function ModelDetailsPage() {
  const toast = useToast();
  const [status, setStatus] = useState(null);
  const [equation, setEquation] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [training, setTraining] = useState(false);

  const loadModelData = async () => {
    setLoading(true);
    try {
      const statusRes = await api.get("/model/status");
      setStatus(statusRes.data);

      if (statusRes.data.has_active_model) {
        const [eqRes, metRes] = await Promise.all([
          api.get("/model/equation"),
          api.get("/model/metrics"),
        ]);
        setEquation(eqRes.data);
        setMetrics(metRes.data);
      } else {
        setEquation(null);
        setMetrics(null);
      }
    } catch (err) {
      toast.error(err.userMessage || "Failed to load mathematical model details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadModelData();
  }, []);

  const handleTrain = async (datasetType) => {
    setTraining(true);
    try {
      const res = await api.post("/model/train", {
        dataset_type: datasetType,
        generate_demo: datasetType === "synthetic",
        demo_sample_size: 240,
      });
      toast.success(res.data.message);
      await loadModelData();
    } catch (err) {
      toast.error(err.userMessage || "Model training failed.");
    } finally {
      setTraining(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-slate-200 border-t-[#0f294a]" />
      </div>
    );
  }

  const counts = status?.dataset_counts || {};
  const active = status?.active_model;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Mathematical Modelling &amp; Regression Equation
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Multiple Linear Regression parameter estimation, evaluation metrics, and dataset training controls.
        </p>
      </div>

      <DemoModelBanner model={active} />

      {/* Training Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-[#0f294a]" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              Historical Production Training Dataset
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Trains the Multiple Linear Regression model exclusively on real historical student records
            with known <code>actual_final_marks</code> (uploaded via Historical Training Upload or
            completed student records). Requires at least 15 records.
          </p>
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs flex items-center justify-between">
            <span className="text-slate-600">Available Historical Training Records:</span>
            <strong className="font-mono text-sm text-[#0f294a]">
              {counts.historical_records ?? 0}
            </strong>
          </div>
          <button
            type="button"
            disabled={training || (counts.historical_records ?? 0) < 15}
            onClick={() => handleTrain("historical")}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0f294a] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#163a66] disabled:opacity-50"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            {training ? "Training..." : "Train Model on Historical Records"}
          </button>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <FlaskConical className="h-5 w-5 text-amber-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              Synthetic Demonstration Dataset (DEMO MODEL)
            </h2>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            Generates a reproducible synthetic dataset (seed=42, 240 records) with realistic
            correlations between attendance, internal, assignment, quiz, previous marks, and final
            scores. Kept strictly separate from student records and labeled <strong>DEMO MODEL</strong>.
          </p>
          <div className="rounded-xl bg-white border border-amber-200 px-4 py-3 text-xs flex items-center justify-between">
            <span className="text-slate-600">Synthetic Training Records Stored:</span>
            <strong className="font-mono text-sm text-amber-900">
              {counts.synthetic_records ?? 0}
            </strong>
          </div>
          <button
            type="button"
            disabled={training}
            onClick={() => handleTrain("synthetic")}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {training ? "Generating & Training..." : "Generate Synthetic Dataset & Train Demo Model"}
          </button>
        </div>
      </div>

      {/* Equation Display */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sigma className="h-5 w-5 text-[#0f294a]" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              Multiple Linear Regression Equation
            </h2>
          </div>
          {active && (
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                active.is_demo_model
                  ? "bg-amber-100 text-amber-900"
                  : "bg-emerald-100 text-emerald-900"
              }`}
            >
              {active.is_demo_model ? "DEMO MODEL (Synthetic)" : "HISTORICAL PRODUCTION MODEL"} •{" "}
              {active.model_version}
            </span>
          )}
        </div>

        <div className="rounded-xl bg-[#0f294a] p-5 text-white space-y-2">
          <p className="text-xs uppercase tracking-wider text-blue-200 font-semibold">
            General Mathematical Formulation
          </p>
          <p className="font-mono text-base sm:text-lg font-semibold">
            Y = b₀ + b₁X₁ + b₂X₂ + b₃X₃ + b₄X₄ + b₅X₅
          </p>
          {equation?.fitted_equation && (
            <div className="pt-3 border-t border-white/15">
              <p className="text-xs uppercase tracking-wider text-blue-200 font-semibold">
                Learned Equation (Fitted on {active?.training_records} Training Samples)
              </p>
              <p className="mt-1 font-mono text-sm sm:text-base text-emerald-300 break-words">
                {equation.fitted_equation}
              </p>
            </div>
          )}
        </div>

        {equation && (
          <div className="table-scroll-region rounded-xl border border-slate-200">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Symbol</th>
                  <th className="px-4 py-2.5">Variable Name</th>
                  <th className="px-4 py-2.5">Learned Coefficient</th>
                  <th className="px-4 py-2.5">Mathematical Interpretation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-2.5 font-mono font-bold text-[#0f294a]">b₀</td>
                  <td className="px-4 py-2.5 font-semibold">Intercept (Constant)</td>
                  <td className="px-4 py-2.5 font-mono font-bold">{equation.intercept}</td>
                  <td className="px-4 py-2.5 text-slate-600">
                    Baseline predicted final score when all input variables X₁…X₅ equal zero.
                  </td>
                </tr>
                {equation.variables.map((v) => {
                  const coefInfo = equation.coefficients?.[v.key] || {};
                  return (
                    <tr key={v.key}>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#0f294a]">
                        {v.symbol} ({coefInfo.beta})
                      </td>
                      <td className="px-4 py-2.5 font-semibold">{v.name}</td>
                      <td className="px-4 py-2.5 font-mono font-bold">
                        {coefInfo.coefficient ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{v.description}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Evaluation Metrics */}
      {metrics && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              Model Evaluation Metrics (Held-Out Test Split: {metrics.test_records} records)
            </h2>
            <span className="text-xs text-slate-500">
              Trained on {metrics.training_records} records (80/20 reproducible split)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ["MAE (Mean Absolute Error)", metrics.metrics.mae, metrics.metric_explanations.mae],
              ["MSE (Mean Squared Error)", metrics.metrics.mse, metrics.metric_explanations.mse],
              ["RMSE (Root Mean Squared Error)", metrics.metrics.rmse, metrics.metric_explanations.rmse],
              ["R² Score (Coefficient of Determination)", metrics.metrics.r2_score, metrics.metric_explanations.r2_score],
            ].map(([title, val, desc]) => (
              <div key={title} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-500">{title}</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#0f294a]">{val}</p>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Model Training History */}
      {status?.history?.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Model Training History</h2>
          <div className="table-scroll-region rounded-xl border border-slate-200">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Version</th>
                  <th className="px-4 py-2.5">Dataset Type</th>
                  <th className="px-4 py-2.5">Train / Test</th>
                  <th className="px-4 py-2.5">MAE</th>
                  <th className="px-4 py-2.5">RMSE</th>
                  <th className="px-4 py-2.5">R²</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {status.history.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{m.model_version}</td>
                    <td className="px-4 py-2.5">
                      {m.is_demo_model ? "Synthetic (DEMO)" : "Historical"}
                    </td>
                    <td className="px-4 py-2.5">
                      {m.training_records} / {m.test_records}
                    </td>
                    <td className="px-4 py-2.5 font-mono">{m.mae}</td>
                    <td className="px-4 py-2.5 font-mono">{m.rmse}</td>
                    <td className="px-4 py-2.5 font-mono">{m.r2_score}</td>
                    <td className="px-4 py-2.5">
                      {m.is_active ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                          Active
                        </span>
                      ) : (
                        <span className="text-slate-400">Archived</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
