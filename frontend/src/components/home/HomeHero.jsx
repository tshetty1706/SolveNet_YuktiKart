import { Link } from "react-router-dom";
import { Camera, Leaf, Search, ShieldCheck, Users } from "lucide-react";
import { homeFor, useAuth } from "@/context/AuthContext";
import { setAfterLogin } from "@/lib/postLogin";
import { useT } from "@/lib/i18n";

const TRUST = [
  { icon: ShieldCheck, k: "home.trust1" },
  { icon: Users, k: "home.trust2" },
  { icon: Leaf, k: "home.trust3" },
];

const btn = "inline-flex h-14 items-center justify-center gap-2 rounded-xl border-2 border-[#07833F] px-6 text-base font-bold transition-colors";
const FADE = "[-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,black_25%,black_100%)] [mask-image:linear-gradient(to_bottom,transparent_0%,black_25%,black_100%)] lg:[-webkit-mask-image:linear-gradient(to_right,transparent_0%,black_22%,black_100%)] lg:[mask-image:linear-gradient(to_right,transparent_0%,black_22%,black_100%)]";

export function HomeHero() {
  const { t } = useT();
  const { user } = useAuth();
  const dest = (path) => (user ? (user.role === "citizen" ? path : homeFor(user.role)) : "/login");
  const onGo = (path) => () => { if (!user) setAfterLogin(path); };
  const [pre, post] = t("home.title2").split("{brand}");
  return (
    <section data-testid="home-hero" className="relative overflow-hidden bg-gradient-to-br from-[#F3FAF6] via-[#F5FAFD] to-[#EBF5FC]">
      <div className="mx-auto max-w-7xl px-5 pb-0 pt-8 lg:py-12">
        <div className="relative z-10 max-w-xl">
          <span data-testid="home-hero-pill" className="inline-flex items-center gap-2 rounded-full bg-[#E7F7EA] px-4 py-2 text-sm font-semibold text-[#07833F]">
            <Leaf className="h-4 w-4" /> {t("home.pill")}
          </span>
          <h1 data-testid="home-hero-title" className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-[#0F172A] lg:text-5xl">
            {t("home.title1")}<br />{pre}<span className="text-[#07833F]">SolveNet</span>{post}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-[#475569]">{t("home.sub")}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link to={dest("/citizen/report")} onClick={onGo("/citizen/report")} data-testid="home-report-button" className={`${btn} bg-[#07833F] text-white hover:bg-[#066932] hover:border-[#066932]`}>
              <Camera className="h-5 w-5" /> {t("home.report")}
            </Link>
            <Link to={dest("/citizen/track")} onClick={onGo("/citizen/track")} data-testid="home-track-button" className={`${btn} bg-white text-[#07833F] hover:bg-[#E7F7EA]`}>
              <Search className="h-5 w-5" /> {t("home.track")}
            </Link>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
            {TRUST.map(({ icon: Icon, k }) => (
              <li key={k} data-testid={`home-${k.replace("home.", "")}`} className="flex items-center gap-2 text-sm font-semibold text-[#475569]">
                <Icon className="h-5 w-5 text-[#07833F]" /> {t(k)}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="relative mt-6 lg:mt-0 lg:absolute lg:inset-y-0 lg:right-0 lg:w-[55%]">
        <img src="/images/Hero.jpg" alt={t("home.imgAlt")} data-testid="home-hero-image" width="1600" height="818"
          className={`h-auto w-full object-cover lg:h-full lg:object-[38%_center] ${FADE}`} />
      </div>
    </section>
  );
}
