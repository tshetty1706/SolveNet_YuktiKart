import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/common/ui-bits";
import { Footer } from "@/components/common/Footer";
import { DemoBanner } from "@/components/common/DemoBanner";

const LIMITS = [
  "GPS, EXIF data and image hashes can be spoofed or stripped, so they only adjust confidence. They never prove anything on their own.",
  "The AI can estimate and find duplicates, but it cannot prove what is true. A human officer decides.",
  "The priority weights are proposed starting values, not validated BMC standards.",
  "Accounts are not OTP-verified yet.",
  "Everything you see is demo data only.",
  "SolveNet has not been validated with real citizens or officers.",
  "The models can be wrong on unusual photos.",
];

const PRIVACY = [
  "Your exact home location is never shown to other citizens.",
  "Photos may contain people. Please avoid faces and number plates.",
  "Admins can hide an issue from the nearby feed.",
];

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
  return (
    <div className="min-h-screen bg-[#F8FAFC]" data-testid="about-page">
      <DemoBanner />
      <div className="mx-auto max-w-2xl px-5 py-4">
        <div className="flex items-center justify-between">
          <Link to="/" data-testid="about-logo-link"><Logo /></Link>
          <Link to="/" data-testid="about-back" className="inline-flex min-h-[48px] items-center gap-1.5 text-sm font-semibold text-[#1D4ED8]"><ArrowLeft className="h-4 w-4" /> Back</Link>
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">About SolveNet</h1>
        <p data-testid="about-disclaimer" className="mt-2 font-semibold text-slate-800">Independent prototype, not an official BMC service.</p>

        <Section id="what" title="What SolveNet is">
          <p>SolveNet sits after complaint intake for Mumbai, Thane, Kalyan and Dombivli. It turns citizen reports into checked, geo-routed, priority-ranked incidents. A human officer decides what happens next, and neighbours verify the repair before a ticket is treated as fixed.</p>
        </Section>

        <Section id="ai" title="How the AI works">
          <p>SolveNet uses two small models, trained from scratch (random initialization, no pretrained or hosted AI) during this hackathon on a single laptop GPU:</p>
          <List items={[
            "A YOLOv8n detector that finds and counts potholes.",
            "A YOLOv8n-cls router that suggests the category: garbage, other, pothole or waterlogging.",
          ]} />
          <p data-testid="about-accuracy" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-slate-900">
            On our own held-out validation photos, the detector reaches about 0.59 mAP at 50% overlap (precision 0.68, recall 0.51), and the router is about 94% correct overall, weaker on the "other" and waterlogging classes. These are not yet tested on real citizens' photos.
          </p>
        </Section>

        <Section id="limits" title="Honest limits"><List items={LIMITS} /></Section>
        <Section id="privacy" title="Privacy"><List items={PRIVACY} /></Section>
        <Section id="credits" title="Data credits"><List items={CREDITS} /></Section>
      </div>
      <Footer />
    </div>
  );
}
