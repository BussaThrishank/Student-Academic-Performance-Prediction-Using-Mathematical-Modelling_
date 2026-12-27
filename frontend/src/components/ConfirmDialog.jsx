import { useEffect, useId, useRef } from "react";
import { AlertTriangle } from "lucide-react";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.returnValue = "";
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const val = dialog.returnValue;
    dialog.returnValue = "";
    if (val !== "confirm") {
      onCancel?.();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleClose}
      className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl"
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
            destructive ? "bg-rose-100 text-rose-700" : "bg-blue-100 text-[#0f294a]"
          }`}
        >
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="flex-1">
          <h1 id={titleId} className="text-lg font-semibold text-slate-900">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{message}</p>
        </div>
      </div>

      <form method="dialog" className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          autoFocus
          onClick={() => {
            dialogRef.current?.close("cancel");
            onCancel?.();
          }}
          disabled={loading}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f294a]"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={() => onConfirm?.()}
          className={`rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 ${
            destructive
              ? "bg-rose-600 hover:bg-rose-700 focus-visible:outline-rose-600"
              : "bg-[#0f294a] hover:bg-[#163a66] focus-visible:outline-[#0f294a]"
          } disabled:opacity-60`}
        >
          {loading ? "Processing..." : confirmLabel}
        </button>
      </form>
    </dialog>
  );
}
