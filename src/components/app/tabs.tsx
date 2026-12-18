"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

type Tab = { key: string; label: string; isi: ReactNode };

/**
 * Tab sederhana: isi setiap tab dirender di server lalu disembunyikan di sini.
 * Panah kiri/kanan, Home, dan End berpindah tab sesuai pola ARIA tabs.
 */
export function Tabs({ tabs, label, extra }: { tabs: Tab[]; label: string; extra?: ReactNode }) {
  const uid = useId();
  const [aktif, setAktif] = useState(tabs[0].key);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (e: KeyboardEvent, i: number) => {
    const n = tabs.length;
    const j = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (j < 0) return;
    e.preventDefault();
    setAktif(tabs[j].key);
    refs.current[j]?.focus();
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line">
        <div role="tablist" aria-label={label} className="-mb-px flex gap-1 overflow-x-auto">
          {tabs.map((t, i) => {
            const on = t.key === aktif;
            return (
              <button
                key={t.key}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                id={`${uid}-tab-${t.key}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`${uid}-panel-${t.key}`}
                tabIndex={on ? 0 : -1}
                onClick={() => setAktif(t.key)}
                onKeyDown={(e) => onKey(e, i)}
                className={`h-12 shrink-0 border-b-2 px-4 text-[15px] font-semibold transition-colors ${
                  on ? "border-iris text-ink" : "border-transparent text-ink-2 hover:text-ink"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        {extra}
      </div>
      {tabs.map((t) => (
        <div
          key={t.key}
          id={`${uid}-panel-${t.key}`}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-${t.key}`}
          hidden={t.key !== aktif}
          tabIndex={0}
          className="pt-6"
        >
          {t.isi}
        </div>
      ))}
    </>
  );
}
