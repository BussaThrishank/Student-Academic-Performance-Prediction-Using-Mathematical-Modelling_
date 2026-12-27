import { AlertTriangle, FlaskConical } from "lucide-react";
import { Link } from "react-router-dom";

export default function DemoModelBanner({ model, compact = false }) {
  if (!model) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0" aria-hidden="true" />
          <div className="text-sm">
            <span className="font-semibold">No Regression Model Trained:</span>{" "}
            Predictions are unavailable until you train a Multiple Linear Regression model using
            historical records or the demonstration synthetic dataset.
          </div>
        </div>
        <Link
          to="/model"
          className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 transition"
        >
          Configure &amp; Train Model
        </Link>
      </div>
    );
  }

  if (!model.is_demo_model) {
    return null;
  }

  return (
    <div
      className={`rounded-xl border border-amber-300 bg-amber-50/90 text-amber-950 flex flex-wrap items-center justify-between gap-3 ${
        compact ? "px-3.5 py-2.5" : "px-4 py-3"
      }`}
    >
      <div className="flex items-start sm:items-center gap-2.5">
        <FlaskConical className="h-5 w-5 text-amber-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
        <div className="text-sm">
          <span className="inline-flex items-center rounded bg-amber-200 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-amber-950 mr-2">
            DEMO MODEL
          </span>
          Active model (<code className="font-mono text-xs">{model.model_version}</code>) is trained
          on <strong>{model.training_records} synthetic records</strong> for demonstration only.
          Predictions are not real-world validated until retrained on historical student data.
        </div>
      </div>
      <Link
        to="/model"
        className="text-xs font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700 shrink-0"
      >
        Train on Historical Data →
      </Link>
    </div>
  );
}
