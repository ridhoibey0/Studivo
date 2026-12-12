import type { ReactNode } from "react";

/** Judul bagian landing: H2 tebal dan satu paragraf pendek. Tanpa label kecil di atas judul. */
export function SectionHead({
  id,
  title,
  children,
  center = false,
}: {
  id: string;
  title: ReactNode;
  children?: ReactNode;
  center?: boolean;
}) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <h2 id={id} className="text-3xl font-extrabold tracking-tight text-ink text-balance sm:text-4xl">
        {title}
      </h2>
      {children && <p className="mt-3 text-base leading-relaxed text-ink-2 sm:text-[17px]">{children}</p>}
    </div>
  );
}

export const WRAP = "mx-auto max-w-6xl px-4 sm:px-6";
