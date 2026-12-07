import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/lib/i18n";

const Row = ({ k, v, id }) => (
  <div className="flex justify-between gap-4 border-b border-slate-100 py-3 text-base">
    <span className="text-slate-600">{k}</span>
    <span data-testid={id} className="text-right font-medium text-slate-900">{v}</span>
  </div>
);

export default function CitizenProfile() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const { t } = useT();
  return (
    <div data-testid="citizen-profile">
      <h1 className="text-3xl font-extrabold tracking-tight text-[#0F172A]">{t("prof.title")}</h1>
      <p className="mt-1 text-base text-[#475569]">{t("prof.help")}</p>
      <div className="mt-4 flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" data-testid="profile-header">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[#07833F] text-2xl font-bold text-white">{(user.name || "?").trim().charAt(0).toUpperCase()}</span>
        <span className="min-w-0"><span className="block truncate text-xl font-bold text-[#0F172A]">{user.name}</span><span className="block text-sm text-[#475569]">{user.phone}</span></span>
      </div>
      <div className="mt-3 rounded-2xl border border-slate-200 bg-white px-4 shadow-sm">
        <Row id="profile-name" k={t("prof.name")} v={user.name} />
        <Row id="profile-phone" k={t("prof.phone")} v={user.phone} />
        <Row id="profile-ward" k={t("prof.ward")} v={user.homeWard || "—"} />
        <Row id="profile-nearby" k={t("prof.nearby")} v={user.optedInForNearby ? t("prof.on") : t("prof.off")} />
        <Row id="profile-verified" k={t("prof.verified")} v={user.phoneVerified ? t("prof.verifiedYes") : t("prof.verifiedNo")} />
      </div>
      <div className="mt-4">
        <div data-testid="placeholder-home-locality" className="rounded-2xl border-2 border-dashed border-[#07833F]/40 bg-[#E7F7EA]/50 p-4">
          <h2 className="text-lg font-bold text-slate-900">{t("prof.locality")}</h2>
          <p className="mt-1 text-base text-slate-700">{t("prof.localityHint")}</p>
        </div>
      </div>
      <button data-testid="logout-button" onClick={() => { logout(); nav("/"); }}
        className="mt-5 inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#07833F] bg-white font-semibold text-[#07833F] hover:bg-[#E7F7EA]">
        <LogOut className="h-5 w-5" /> {t("prof.logout")}
      </button>
    </div>
  );
}
