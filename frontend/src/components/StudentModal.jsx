import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";

const EMPTY_FORM = {
  student_id: "",
  student_name: "",
  department: "",
  branch: "",
  semester: "",
  section: "",
  attendance: "",
  internal_marks: "",
  assignment_marks: "",
  quiz_marks: "",
  previous_marks: "",
  actual_final_marks: "",
  academic_session: "2026-27",
};

export default function StudentModal({ open, initialStudent, onClose, onSave }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const isEdit = Boolean(initialStudent);

  useEffect(() => {
    if (open) {
      if (initialStudent) {
        const rec = initialStudent.latest_academic_record || {};
        setForm({
          student_id: initialStudent.student_id || "",
          student_name: initialStudent.student_name || "",
          department: initialStudent.department || "",
          branch: initialStudent.branch || "",
          semester: initialStudent.semester ?? "",
          section: initialStudent.section || "",
          attendance: rec.attendance ?? "",
          internal_marks: rec.internal_marks ?? "",
          assignment_marks: rec.assignment_marks ?? "",
          quiz_marks: rec.quiz_marks ?? "",
          previous_marks: rec.previous_marks ?? "",
          actual_final_marks: rec.actual_final_marks ?? "",
          academic_session: rec.academic_session || "2026-27",
        });
      } else {
        setForm(EMPTY_FORM);
      }
      setErrors({});
    }
  }, [open, initialStudent]);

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

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const validateClient = () => {
    const errs = {};
    if (!form.student_id.trim()) errs.student_id = "Student ID is required.";
    if (!form.student_name.trim()) errs.student_name = "Student name is required.";
    if (!form.department.trim()) errs.department = "Department is required.";
    if (!form.branch.trim()) errs.branch = "Branch is required.";
    const sem = Number(form.semester);
    if (!Number.isInteger(sem) || sem < 1 || sem > 10) {
      errs.semester = "Semester must be an integer between 1 and 10.";
    }
    if (!form.section.trim()) errs.section = "Section is required.";

    const scoreFields = [
      ["attendance", "Attendance"],
      ["internal_marks", "Internal marks"],
      ["assignment_marks", "Assignment marks"],
      ["quiz_marks", "Quiz marks"],
      ["previous_marks", "Previous marks"],
    ];
    for (const [key, label] of scoreFields) {
      const val = Number(form[key]);
      if (form[key] === "" || Number.isNaN(val) || val < 0 || val > 100) {
        errs[key] = `${label} must be between 0 and 100.`;
      }
    }
    if (form.actual_final_marks !== "" && form.actual_final_marks !== null) {
      const fin = Number(form.actual_final_marks);
      if (Number.isNaN(fin) || fin < 0 || fin > 100) {
        errs.actual_final_marks = "Actual final marks must be between 0 and 100.";
      }
    }
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        semester: Number(form.semester),
        attendance: Number(form.attendance),
        internal_marks: Number(form.internal_marks),
        assignment_marks: Number(form.assignment_marks),
        quiz_marks: Number(form.quiz_marks),
        previous_marks: Number(form.previous_marks),
        actual_final_marks:
          form.actual_final_marks === "" ? null : Number(form.actual_final_marks),
      };
      await onSave(payload);
    } catch (err) {
      if (err?.response?.data?.details) {
        setErrors(err.response.data.details);
      } else {
        setErrors({ _form: err.userMessage || "Failed to save student record." });
      }
    } finally {
      setSaving(false);
    }
  };

  const fieldInput = (name, label, type = "text", props = {}) => (
    <div>
      <label htmlFor={`modal-${name}`} className="block text-xs font-semibold text-slate-700 mb-1">
        {label} {props.required && <span className="text-rose-600">*</span>}
      </label>
      <input
        id={`modal-${name}`}
        name={name}
        type={type}
        value={form[name]}
        onChange={handleChange}
        aria-invalid={Boolean(errors[name])}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f294a] focus:outline-none focus:ring-2 focus:ring-[#0f294a]/20"
        {...props}
      />
      {errors[name] && <p className="mt-1 text-xs text-rose-600">{errors[name]}</p>}
    </div>
  );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => onClose?.()}
      className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl overflow-y-auto"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
        <h1 id={titleId} className="text-lg font-bold text-[#0f294a]">
          {isEdit ? `Edit Student — ${initialStudent.student_id}` : "Add New Student Record"}
        </h1>
        <button
          type="button"
          onClick={() => {
            dialogRef.current?.close();
            onClose?.();
          }}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
        {errors._form && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            {errors._form}
          </div>
        )}

        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Student Information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {fieldInput("student_id", "Student ID", "text", {
              required: true,
              placeholder: "e.g., CS2401",
              autoFocus: true,
            })}
            {fieldInput("student_name", "Full Name", "text", {
              required: true,
              placeholder: "e.g., Aarav Sharma",
            })}
            {fieldInput("department", "Department", "text", {
              required: true,
              placeholder: "e.g., Computer Science",
            })}
            {fieldInput("branch", "Branch", "text", {
              required: true,
              placeholder: "e.g., CSE",
            })}
            {fieldInput("semester", "Semester (1–10)", "number", {
              required: true,
              min: 1,
              max: 10,
              step: 1,
            })}
            {fieldInput("section", "Section", "text", {
              required: true,
              placeholder: "e.g., A",
            })}
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Academic Metrics (0–100 Scale)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {fieldInput("attendance", "Attendance % (X1)", "number", {
              required: true,
              min: 0,
              max: 100,
              step: "0.1",
            })}
            {fieldInput("internal_marks", "Internal Marks (X2)", "number", {
              required: true,
              min: 0,
              max: 100,
              step: "0.1",
            })}
            {fieldInput("assignment_marks", "Assignment Marks (X3)", "number", {
              required: true,
              min: 0,
              max: 100,
              step: "0.1",
            })}
            {fieldInput("quiz_marks", "Quiz Marks (X4)", "number", {
              required: true,
              min: 0,
              max: 100,
              step: "0.1",
            })}
            {fieldInput("previous_marks", "Previous Marks (X5)", "number", {
              required: true,
              min: 0,
              max: 100,
              step: "0.1",
            })}
            {fieldInput("actual_final_marks", "Actual Final Marks (Optional)", "number", {
              required: false,
              min: 0,
              max: 100,
              step: "0.1",
              placeholder: "Completed exams only",
            })}
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={() => {
              dialogRef.current?.close();
              onClose?.();
            }}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#0f294a] px-5 py-2 text-sm font-semibold text-white hover:bg-[#163a66] disabled:opacity-60"
          >
            {saving ? "Saving..." : isEdit ? "Update Student" : "Save & Predict"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
