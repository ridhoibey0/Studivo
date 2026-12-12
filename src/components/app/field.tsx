"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import { btn } from "@/components/ui";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};

/** Input dengan label di atas, pesan galat di bawah, dan atribut aksesibilitas lengkap. */
export function Field({ label, error, hint, type = "text", className = "", ...props }: FieldProps) {
  const id = useId();
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  const describedBy = [error && `${id}-err`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={id}
          type={isPassword && show ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`h-11 w-full rounded-xl border bg-white px-3.5 text-[15px] outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 focus:border-iris focus:ring-4 focus:ring-iris/15 ${
            error ? "border-tinggi" : "border-line"
          } ${isPassword ? "pr-20" : ""}`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            className="absolute inset-y-1 right-1 rounded-lg px-3 text-[13px] font-semibold text-ink-2 hover:bg-mist hover:text-ink"
            aria-pressed={show}
          >
            {show ? "Sembunyi" : "Lihat"}
          </button>
        )}
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-ink-2">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="mt-1.5 text-[13px] font-medium text-tinggi">
          {error}
        </p>
      )}
    </div>
  );
}

/** Tombol kirim. */
export function SubmitButton({
  children,
  pending,
  pendingText,
  className = "",
  variant = "glow",
  disabled,
}: {
  children: React.ReactNode;
  pending?: boolean;
  pendingText?: string;
  className?: string;
  variant?: "glow" | "outline" | "danger";
  disabled?: boolean;
}) {
  const v = { glow: "primary", outline: "secondary", danger: "danger" } as const;
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending || undefined}
      className={btn(v[variant], "lg", className)}
    >
      {pending && <Spinner />}
      {pending ? (pendingText ?? children) : children}
    </button>
  );
}

export function Spinner({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`animate-spin ${className}`} aria-hidden>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
