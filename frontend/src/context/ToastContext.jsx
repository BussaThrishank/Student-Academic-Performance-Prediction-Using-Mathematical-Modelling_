import { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message, type = "info", duration = 4500) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
    },
    [removeToast]
  );

  const toast = {
    success: (msg) => addToast(msg, "success"),
    error: (msg) => addToast(msg, "error", 6000),
    info: (msg) => addToast(msg, "info"),
  };

  const iconFor = (type) => {
    if (type === "success") return <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />;
    if (type === "error") return <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />;
    return <Info className="h-5 w-5 text-blue-600 shrink-0" />;
  };

  const styleFor = (type) => {
    if (type === "success") return "border-emerald-200 bg-emerald-50 text-emerald-950";
    if (type === "error") return "border-rose-200 bg-rose-50 text-rose-950";
    return "border-blue-200 bg-blue-50 text-slate-900";
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 shadow-lg transition-all ${styleFor(
              t.type
            )}`}
          >
            {iconFor(t.type)}
            <p className="text-sm font-medium flex-1 leading-snug">{t.message}</p>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              className="rounded p-0.5 text-slate-500 hover:bg-white/60 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-700"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
