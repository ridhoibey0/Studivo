"use client";

import { useActionState, useState } from "react";
import { Field, SubmitButton } from "@/components/app/field";
import { IconUser } from "@/components/app/icons";
import { Alert, CardTitle } from "@/components/ui";
import { daftar, masuk, masukDemo } from "./actions";

type Tab = "masuk" | "daftar";

export function DemoCard({ highlight }: { highlight: boolean }) {
  const [state, action, pending] = useActionState(masukDemo, undefined);
  return (
    <form action={action} className={`card p-5 sm:p-6 ${highlight ? "border-iris ring-4 ring-iris/10" : ""}`}>
      <CardTitle icon={<IconUser />} tone="amber" title="Coba akun demo" sub="Tanpa daftar" />
      <p className="mt-3 text-sm leading-relaxed text-ink-2">
        Berisi data contoh 7 hari milik Rani, mahasiswa rekaan. Check-in hari ini sengaja dikosongkan supaya kamu bisa
        mencobanya sendiri.
      </p>
      {state?.error && (
        <Alert tone="red" role="alert" className="mt-3">
          {state.error}
        </Alert>
      )}
      <SubmitButton pending={pending} pendingText="Menyiapkan data contoh…" variant={highlight ? "glow" : "outline"} className="mt-4 w-full">
        Masuk ke akun demo
      </SubmitButton>
    </form>
  );
}

export function AuthForms({ initialTab, next }: { initialTab: Tab; next?: string }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [masukState, masukAction, masukPending] = useActionState(masuk, undefined);
  const [daftarState, daftarAction, daftarPending] = useActionState(daftar, undefined);

  return (
    <div className="card p-5 sm:p-6">
      <div role="tablist" aria-label="Pilih masuk atau daftar" className="grid grid-cols-2 rounded-xl bg-mist p-1">
        {(["masuk", "daftar"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            onClick={() => setTab(t)}
            className={`min-h-10 rounded-lg text-sm font-semibold transition-colors ${
              tab === t ? "bg-white text-ink shadow-sm" : "text-ink-2 hover:text-ink"
            }`}
          >
            {t === "masuk" ? "Masuk" : "Daftar"}
          </button>
        ))}
      </div>

      {tab === "masuk" ? (
        <form id="panel-masuk" role="tabpanel" aria-labelledby="tab-masuk" action={masukAction} className="mt-5 space-y-4" noValidate>
          {next && <input type="hidden" name="next" value={next} />}
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            defaultValue={masukState?.values?.email}
            error={masukState?.fieldErrors?.email}
          />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            error={masukState?.fieldErrors?.password}
          />
          {masukState?.error && (
            <Alert tone="red" role="alert">
              {masukState.error}
            </Alert>
          )}
          <SubmitButton pending={masukPending} pendingText="Sedang masuk…" className="w-full">
            Masuk
          </SubmitButton>
        </form>
      ) : (
        <form id="panel-daftar" role="tabpanel" aria-labelledby="tab-daftar" action={daftarAction} className="mt-5 space-y-4" noValidate>
          <Field
            label="Nama panggilan"
            name="nama"
            autoComplete="nickname"
            required
            defaultValue={daftarState?.values?.nama}
            error={daftarState?.fieldErrors?.nama}
          />
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            defaultValue={daftarState?.values?.email}
            error={daftarState?.fieldErrors?.email}
          />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            hint="Minimal 8 karakter. Studivo hanya menyimpan hash-nya."
            error={daftarState?.fieldErrors?.password}
          />
          {daftarState?.error && (
            <Alert tone="red" role="alert">
              {daftarState.error}
            </Alert>
          )}
          <SubmitButton pending={daftarPending} pendingText="Membuat akun…" className="w-full">
            Buat akun
          </SubmitButton>
        </form>
      )}
    </div>
  );
}
