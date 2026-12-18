import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LEVEL_STYLE, tandaLelah, type FatigueLevel } from "@/lib/fatigue";
import { IconTopi } from "@/components/app/icons";

/* ---------- Tombol ---------- */

export type BtnVariant = "primary" | "secondary" | "soft" | "ghost" | "danger" | "light" | "ghostDark";
export type BtnSize = "sm" | "md" | "lg";

/** Kelas tombol bersama, untuk <button> dan <Link>. */
export function btn(variant: BtnVariant = "primary", size: BtnSize = "md", extra = "") {
  const base =
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";
  const sizes = { sm: "h-11 px-4 text-sm", md: "h-11 px-5 text-[15px]", lg: "h-12 px-6 text-base" };
  const variants = {
    primary: "bg-iris text-white hover:bg-iris-2 active:bg-iris-2",
    secondary: "border border-line bg-white text-ink hover:border-slate-300 hover:bg-mist",
    soft: "bg-sky text-iris hover:bg-iris/15",
    ghost: "text-iris hover:bg-iris/5",
    danger: "bg-tinggi text-white hover:bg-red-700",
    light: "bg-white text-ink hover:bg-white/90",
    ghostDark: "border border-white/30 text-white hover:bg-white/10",
  };
  return `${base} ${sizes[size]} ${variants[variant]} ${extra}`;
}

type PillProps = ComponentProps<typeof Link> & {
  variant?: "glow" | "outline" | "light" | "ghostDark" | BtnVariant;
  size?: "sm" | "lg" | BtnSize;
};

/** Tombol berupa tautan. */
export function Pill({ variant = "primary", size = "md", className = "", ...props }: PillProps) {
  const v: BtnVariant = variant === "glow" ? "primary" : variant === "outline" ? "secondary" : variant;
  return <Link className={btn(v, size as BtnSize, className)} {...props} />;
}

/* ---------- Warna & chip ---------- */

export type Tone = "violet" | "blue" | "green" | "amber" | "red" | "orange" | "teal" | "slate";

export const TONE: Record<Tone, { chip: string; text: string; bar: string; soft: string; border: string }> = {
  violet: { chip: "bg-violet-50 text-violet-600", text: "text-violet-600", bar: "bg-violet-500", soft: "bg-violet-50", border: "border-violet-200" },
  blue: { chip: "bg-sky text-iris", text: "text-iris", bar: "bg-iris", soft: "bg-sky", border: "border-iris/30" },
  green: { chip: "bg-green-50 text-green-600", text: "text-green-700", bar: "bg-green-500", soft: "bg-green-50", border: "border-green-200" },
  amber: { chip: "bg-amber-50 text-amber-600", text: "text-amber-700", bar: "bg-amber-400", soft: "bg-amber-50", border: "border-amber-200" },
  red: { chip: "bg-red-50 text-red-600", text: "text-red-600", bar: "bg-red-500", soft: "bg-red-50", border: "border-red-200" },
  orange: { chip: "bg-orange-50 text-orange-600", text: "text-orange-700", bar: "bg-orange-500", soft: "bg-orange-50", border: "border-orange-200" },
  teal: { chip: "bg-teal-50 text-teal-600", text: "text-teal-600", bar: "bg-teal-500", soft: "bg-teal-50", border: "border-teal-200" },
  slate: { chip: "bg-slate-100 text-slate-600", text: "text-slate-600", bar: "bg-slate-400", soft: "bg-slate-50", border: "border-slate-200" },
};

export const LEVEL_TONE: Record<FatigueLevel, Tone> = { rendah: "green", sedang: "amber", tinggi: "orange" };

export function IconChip({ tone = "violet", size = "md", children }: { tone?: Tone; size?: "sm" | "md" | "lg"; children: ReactNode }) {
  const s = { sm: "size-9 rounded-lg", md: "size-11 rounded-xl", lg: "size-12 rounded-xl" }[size];
  // Chip memakai palet terbatas: ungu ikut biru, oranye ikut kuning. Warna grafik tetap memakai TONE asli.
  const t: Tone = tone === "violet" ? "blue" : tone === "orange" ? "amber" : tone;
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center ${s} ${TONE[t].chip}`}>
      {children}
    </span>
  );
}

/** Judul kartu: chip ikon + judul + subjudul. */
export function CardTitle({
  icon,
  tone = "violet",
  title,
  sub,
  id,
  right,
}: {
  icon?: ReactNode;
  tone?: Tone;
  title: ReactNode;
  sub?: ReactNode;
  id?: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3.5">
      {icon && <IconChip tone={tone}>{icon}</IconChip>}
      <div className="min-w-0 flex-1">
        <h2 id={id} className="text-[17px] font-bold leading-snug text-ink">
          {title}
        </h2>
        {sub && <p className="mt-0.5 text-[13px] leading-snug text-ink-2">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function ProgressBar({
  value,
  max = 100,
  tone = "blue",
  label,
  className = "h-2.5",
}: {
  value: number;
  max?: number;
  tone?: Tone;
  label: string;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={`overflow-hidden rounded-full bg-mist ${className}`}
    >
      <div className={`h-full rounded-full transition-[width] duration-500 ${TONE[tone].bar}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Kotak peringatan/catatan berwarna dengan awalan tebal. */
export function Alert({
  tone = "amber",
  title,
  children,
  icon,
  role,
  className = "",
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
  role?: "alert" | "status";
  className?: string;
}) {
  const t = TONE[tone];
  const ink = { red: "text-red-800", amber: "text-amber-900", green: "text-green-800", blue: "text-iris-2", violet: "text-violet-800", orange: "text-orange-800", teal: "text-teal-800", slate: "text-slate-700" }[tone];
  return (
    <div role={role} className={`flex gap-2.5 rounded-xl border px-4 py-3 text-[14px] leading-relaxed ${t.soft} ${t.border} ${ink} ${className}`}>
      {icon && <span className={`mt-0.5 shrink-0 ${t.text}`}>{icon}</span>}
      <p>
        {title && <b className="font-semibold">{title} </b>}
        {children}
      </p>
    </div>
  );
}

/* ---------- Lama, disesuaikan ---------- */


export function LevelBadge({ level, points, short }: { level: FatigueLevel; points?: number; short?: boolean }) {
  const s = LEVEL_STYLE[level];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${s.bg} ${s.text}`}>
      <span aria-hidden className={`size-1.5 rounded-full ${s.dot}`} />
      {short ? s.label : s.judul}
      {points !== undefined && <span className="font-medium opacity-80">· {tandaLelah(points)}</span>}
    </span>
  );
}

export function SampleTag({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ${className}`}>
      Data contoh
    </span>
  );
}

export function Logo({ onDark = false, tagline = false }: { onDark?: boolean; tagline?: boolean }) {
  return (
    // Tanda topi wisuda mengikuti wireframe dari pemilik produk.
    <span className="inline-flex items-center gap-2">
      <IconTopi className={`size-7 shrink-0 ${onDark ? "text-white" : "text-ink"}`} />
      <span className="leading-tight">
        <span className={`block text-[19px] font-extrabold tracking-tight ${onDark ? "text-white" : "text-ink"}`}>Studivo</span>
        {tagline && <span className={`block text-xs ${onDark ? "text-slate-300" : "text-ink-2"}`}>Rencana belajar malam</span>}
      </span>
    </span>
  );
}

/** Inisial untuk avatar: dua huruf pertama dari nama. */
export function initials(nama: string) {
  const parts = nama.replace(/\(.*?\)/g, "").trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "S";
}
