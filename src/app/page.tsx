import { SiteHeader } from "@/components/landing/site-header";
import { Hero } from "@/components/landing/hero";
import { FiturUtama } from "@/components/landing/fitur-utama";
import { Malam } from "@/components/landing/malam";
import { Features } from "@/components/landing/features";
import { ComparePlans } from "@/components/landing/compare-plans";
import { FatigueRules } from "@/components/landing/fatigue-rules";
import { Privacy } from "@/components/landing/privacy";
import { Faq } from "@/components/landing/faq";
import { ClosingCta, SiteFooter } from "@/components/landing/closing";

export default function Home() {
  return (
    <>
      <a
        href="#isi"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-iris focus:px-4 focus:py-2 focus:text-white"
      >
        Langsung ke isi
      </a>
      <SiteHeader />
      <main id="isi">
        <Hero />
        <FiturUtama />
        <Malam />
        <ComparePlans />
        <FatigueRules />
        <Features />
        <Privacy />
        <Faq />
        <ClosingCta />
      </main>
      <SiteFooter />
    </>
  );
}
