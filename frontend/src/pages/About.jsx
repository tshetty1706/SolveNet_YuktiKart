import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/common/ui-bits";
import { Footer } from "@/components/common/Footer";
import { DemoBanner } from "@/components/common/DemoBanner";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { useT } from "@/lib/i18n";

// Dataset names stay in English on purpose (proper names and licences).
const CREDITS = [
  "Annotated Potholes dataset (Chitholian)",
  "RDD2020 India subset (Arya et al., Data in Brief, 2021)",
  "Water-filled and dry potholes dataset (Dib, Sirlantzis and Howells, 2023)",
  "Kaggle Garbage Classification v2 (sumn2u)",
  "Roboflow \"waterlogging\" v2 (CC BY 4.0)",
  "COCO 2017 images and annotations (CC BY 4.0, images under their Flickr licenses)",
  "Hugging Face Street-garbage (Shynuaa, MIT)",
  "Hugging Face trash_detection (Akhila-9849, CC BY 4.0)",
  "Hugging Face pothole-detection (taroii, license not stated)",
];

const Section = ({ id, title, children }) => (
  <section data-testid={`about-${id}`} className="mt-8">
    <h2 className="text-xl font-bold text-slate-900">{title}</h2>
    <div className="mt-2 space-y-2 text-base leading-relaxed text-slate-700">{children}</div>
  </section>
);

const List = ({ items }) => <ul className="list-disc space-y-1.5 pl-5">{items.map((i) => <li key={i}>{i}</li>)}</ul>;

export default function About() {
  const { t } = useT();
  const nums = (p, n) => Array.from({ length: n }, (_, i) => t(`${p}.${i + 1}`));
  return (
    <div className="min-h-screen bg-[#F8FAFC]" data-testid="about-page">
      <DemoBanner />
      <div className="mx-auto max-w-2xl px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <Link to="/" data-testid="about-logo-link"><Logo /></Link>
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <Link to="/" data-testid="about-back" className="inline-flex min-h-[48px] items-center gap-1.5 px-2 text-base font-semibold text-[#1D4ED8]"><ArrowLeft className="h-4 w-4" /> {t("nav.back")}</Link>
          </div>
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{t("about.title")}</h1>
        <p className="mt-1 text-base text-slate-700">{t("about.help")}</p>
        <p data-testid="about-disclaimer" className="mt-2 font-semibold text-slate-900">{t("about.disclaimer")}</p>

        <Section id="what" title={t("about.what.h")}><p>{t("about.what.p")}</p></Section>
        <Section id="ai" title={t("about.ai.h")}>
          <p>{t("about.ai.p1")}</p>
          <List items={[t("about.ai.l1"), t("about.ai.l2")]} />
          <p data-testid="about-accuracy" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-slate-900">{t("about.ai.acc")}</p>
        </Section>
        <Section id="limits" title={t("about.limits.h")}><List items={nums("about.limits", 7)} /></Section>
        <Section id="privacy" title={t("about.privacy.h")}><List items={nums("about.privacy", 3)} /></Section>
        <Section id="credits" title={t("about.credits.h")}><List items={CREDITS} /></Section>
      </div>
      <Footer />
    </div>
  );
}
