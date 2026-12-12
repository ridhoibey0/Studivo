import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Studivo · Rencana belajar sesuai kondisimu",
  description:
    "Studivo menyusun rencana belajar malam dari tenggat tugas dan kondisimu hari itu: jam tidur, stres, dan tes reaksi satu menit.",
};

export const viewport: Viewport = {
  themeColor: "#f5f7fb",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" data-scroll-behavior="smooth" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
