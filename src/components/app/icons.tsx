// Ikon garis, digambar sendiri. 24×24, stroke 2, mengikuti currentColor.

type P = { className?: string };
const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const IconCheckin = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M3 12h4l2.5-6 4 12 2.5-6H21" />
  </svg>
);
export const IconRencana = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <rect x="4" y="5" width="16" height="15" rx="2" />
    <path d="M8 3v4M16 3v4M4 10h16M8 14h3M8 17h6" />
  </svg>
);
/** Kalender minggu: kotak hari, beda dari IconRencana yang bergaris (daftar sesi). */
export const IconKalender = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M8 3v4M16 3v4M3 10h18M7.5 14h.01M12 14h.01M16.5 14h.01M7.5 17.5h.01M12 17.5h.01" />
  </svg>
);
export const IconChevronKiri = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="m15 6-6 6 6 6" />
  </svg>
);
export const IconChevronKanan = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="m9 6 6 6-6 6" />
  </svg>
);
export const IconKirim = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M4 12 20 4l-6 16-2.5-6.5z" />
  </svg>
);
export const IconTutup = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
/** Percakapan baru: pensil di atas kertas. */
export const IconPercakapanBaru = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" />
    <path d="M17.5 3.5a2.1 2.1 0 0 1 3 3L13 14l-4 1 1-4z" />
  </svg>
);
export const IconTimer = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 2M10 2h4M12 2v3" />
  </svg>
);
export const IconDashboard = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M4 20V12M10 20V6M16 20v-9M21 20H3" />
  </svg>
);
export const IconTentang = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8v.01" />
  </svg>
);
export const IconKeluar = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" />
  </svg>
);
export const IconTrash = ({ className = "size-4" }: P) => (
  <svg {...base} className={className}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
  </svg>
);
export const IconMinus = ({ className = "size-4" }: P) => (
  <svg {...base} className={className}>
    <path d="M5 12h14" />
  </svg>
);
export const IconPlus = ({ className = "size-4" }: P) => (
  <svg {...base} className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const IconUndo = ({ className = "size-4" }: P) => (
  <svg {...base} className={className}>
    <path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);
export const IconPlay = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M7 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 7 5.5Z" />
  </svg>
);
export const IconPause = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M8 5v14M16 5v14" />
  </svg>
);
export const IconCheck = ({ className = "size-4" }: P) => (
  <svg {...base} className={className}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
export const IconSkip = ({ className = "size-4" }: P) => (
  <svg {...base} className={className}>
    <path d="m5 6 8 6-8 6V6ZM18 6v12" />
  </svg>
);
export const IconGear = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
  </svg>
);
export const IconMoon = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
  </svg>
);
export const IconBed = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M3 18V6M3 13h18v5M21 13a3 3 0 0 0-3-3h-7v3" />
    <circle cx="7" cy="10.5" r="1.5" />
  </svg>
);
export const IconAlert = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0ZM12 9v4M12 17v.01" />
  </svg>
);
export const IconZap = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
  </svg>
);
export const IconTarget = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1" />
  </svg>
);
export const IconCoffee = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9ZM17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 2v3M12 2v3" />
  </svg>
);
export const IconSparkles = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8L12 3ZM19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8L19 15Z" />
  </svg>
);
export const IconTrend = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="m3 17 6-6 4 4 8-8M15 7h6v6" />
  </svg>
);
export const IconBrain = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M12 5.5A2.5 2.5 0 0 0 7 5.5v.3A3 3 0 0 0 4.5 9a3 3 0 0 0 .6 1.8A3 3 0 0 0 4 13.2a3 3 0 0 0 2.2 2.9A3 3 0 0 0 9 20a3 3 0 0 0 3-3V5.5ZM12 5.5a2.5 2.5 0 0 1 5 0v.3A3 3 0 0 1 19.5 9a3 3 0 0 1-.6 1.8 3 3 0 0 1 1.1 2.4 3 3 0 0 1-2.2 2.9A3 3 0 0 1 15 20a3 3 0 0 1-3-3" />
  </svg>
);
export const IconShield = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);
export const IconList = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M10 6h10M10 12h10M10 18h10M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />
  </svg>
);
export const IconArrowRight = ({ className = "size-4" }: P) => (
  <svg {...base} className={className}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
export const IconUser = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);
export const IconStop = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9 9h6v6H9z" />
  </svg>
);
export const IconEye = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
/** Umpan balik: balon percakapan. */
export const IconChat = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M4 5h16v11H9l-5 4V5Z" />
    <path d="M8 9.5h8M8 12.5h5" />
  </svg>
);
/** Dahulukan: bendera. */
export const IconFlag = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
  </svg>
);
/** Riwayat: jam dengan panah putar balik. */
export const IconRiwayat = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5" />
    <path d="M3.5 4v4.5H8M12 8v4l3 2" />
  </svg>
);
/** Tugas yang dibawa dari malam sebelumnya: panah masuk ke daftar. */
export const IconBawa = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M4 7h10M4 12h7M4 17h7M15 13l4 4-4 4M19 17h-6" />
  </svg>
);
/** Jam dinding untuk jam berhenti. */
export const IconJam = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.5 2" />
  </svg>
);
/** Logo Studivo: topi wisuda, sesuai wireframe. */
export const IconTopi = ({ className = "size-6" }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden className={className}>
    <path d="M12 4 1.5 9 12 14l8.5-4.05V16h1.5V9.2L12 4Z" fill="currentColor" />
    <path d="M6 12.3V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-3.7l-6 2.9-6-2.9Z" fill="currentColor" opacity=".75" />
  </svg>
);export const IconSun = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
export const IconLampu = ({ className = "size-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3Z" />
  </svg>
);
