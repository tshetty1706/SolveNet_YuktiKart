import { Link, useNavigate } from "react-router-dom";
import { Info, LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { useT } from "@/lib/i18n";

export default function WorkerProfile() {
  const { user, logout } = useAuth();
  const { t } = useT();
  const nav = useNavigate();
  const Row = ({ k, children }) => <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-3 last:border-0"><span className="text-sm font-semibold text-[#475569]">{k}</span><span className="text-right text-base font-semibold text-[#0F172A]">{children}</span></div>;
  return (
    <div data-testid="worker-profile-page" className="space-y-4">
      <h1 className="text-2xl font-extrabold text-[#0F172A]">{t("wk.profile")}</h1>
      <div className="rounded-2xl border border-slate-200 bg-white px-4 shadow-sm">
        <Row k={t("wk.pName")}><span data-testid="worker-name">{user.name}</span></Row>
        <Row k={t("wk.pWard")}><span data-testid="worker-ward">{user.ward || user.workerWard || "–"}</span></Row>
        <Row k={t("wk.pLang")}><LanguageSwitcher /></Row>
      </div>
      <Link to="/about" data-testid="menu-about-link" className="flex h-12 items-center gap-2 px-1 text-sm font-semibold text-[#07833F]"><Info className="h-4 w-4" /> {t("nav.about")}</Link>
      <button type="button" data-testid="logout-button" onClick={() => { logout(); nav("/"); }}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-red-500 bg-white font-bold text-red-700 hover:bg-red-50"><LogOut className="h-5 w-5" /> {t("wk.logout")}</button>
    </div>
  );
}
