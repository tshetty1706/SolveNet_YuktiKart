import { Link } from "react-router-dom";
import { useT } from "@/lib/i18n";

export const Footer = () => {
  const { t } = useT();
  return (
    <footer data-testid="site-footer" className="mx-auto max-w-5xl px-5 pb-8 pt-2 text-center text-sm text-slate-600">
      <Link to="/about" data-testid="footer-about-link" className="inline-flex min-h-[48px] items-center px-3 font-semibold text-[#1D4ED8] underline underline-offset-4">{t("footer.about")}</Link>
      <p data-testid="footer-demo-line">{t("footer.demo")}</p>
      <p data-testid="footer-disclaimer">{t("footer.disclaimer")}</p>
    </footer>
  );
};
