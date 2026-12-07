import { Footer } from "@/components/common/Footer";
import { DemoBanner } from "@/components/common/DemoBanner";
import { HomeNavbar } from "@/components/home/HomeNavbar";
import { HomeHero } from "@/components/home/HomeHero";
import { HowItWorks } from "@/components/home/HowItWorks";

export default function Landing() {
  return (
    <div className="min-h-screen bg-[#F8FAF9]">
      <DemoBanner />
      <HomeNavbar />
      <HomeHero />
      <HowItWorks />
      <Footer />
    </div>
  );
}
