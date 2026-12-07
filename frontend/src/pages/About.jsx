import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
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
  <section data-testid={`about-${id}`} className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <h2 className="text-xl font-bold text-[#0F172A]">{title}</h2>
    <div className="mt-2 space-y-2 text-base leading-relaxed text-[#475569]">{children}</div>
  </section>
);

const List = ({ items, ordered = false }) => {
  const Tag = ordered ? "ol" : "ul";
  return <Tag className={`${ordered ? "list-decimal" : "list-disc"} space-y-1.5 pl-5 marker:font-bold marker:text-[#07833F]`}>{items.map((i) => <li key={i}>{i}</li>)}</Tag>;
};

export default function About() {
  const { t } = useT();
  const nums = (p, n) => Array.from({ length: n }, (_, i) => t(`${p}.${i + 1}`));
  return (
    <div className="min-h-screen bg-[#F8FAF9]" data-testid="about-page">
      <DemoBanner />
      <div className="bg-gradient-to-br from-[#F3FAF6] via-[#F5FAFD] to-[#EBF5FC]">
      <div className="mx-auto max-w-2xl px-5 pb-8 pt-4">
        <div className="flex items-center justify-between gap-2">
          <Link to="/" data-testid="about-logo-link"><BrandLogo /></Link>
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <Link to="/" data-testid="about-back" className="inline-flex min-h-[48px] items-center gap-1.5 px-2 text-base font-semibold text-[#07833F]"><ArrowLeft className="h-4 w-4" /> {t("nav.back")}</Link>
          </div>
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl">{t("about.title")}</h1>

        <Section id="what" title={t("about.s1.h")}><p>{t("about.s1.p")}</p></Section>
        <Section id="how" title={t("about.s2.h")}><List ordered items={nums("about.s2", 4)} /></Section>
        <Section id="who" title={t("about.s3.h")}><List items={nums("about.s3", 3)} /></Section>
        <Section id="privacy" title={t("about.s4.h")}><List items={nums("about.s4", 3)} /></Section>
        <Section id="know" title={t("about.s5.h")}><List items={nums("about.s5", 3)} /></Section>
        <details data-testid="about-credits" className="mt-5 rounded-2xl border border-[#07833F]/40 bg-[#E7F7EA]/60 p-4">
          <summary data-testid="about-credits-toggle" className="min-h-[32px] cursor-pointer text-lg font-bold text-[#0F172A]">{t("about.credits.h")}</summary>
          <div className="mt-3 text-base leading-relaxed text-[#475569]"><List items={CREDITS} /></div>
        </details>
      </div>
      </div>
      <Footer />
    </div>
  );
}
