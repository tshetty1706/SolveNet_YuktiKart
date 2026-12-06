import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ComingSoon } from "@/components/common/Placeholders";

const Row = ({ k, v, id }) => (
  <div className="flex justify-between gap-4 border-b border-slate-100 py-3 text-sm">
    <span className="text-slate-500">{k}</span>
    <span data-testid={id} className="text-right font-medium text-slate-900">{v}</span>
  </div>
);

export default function CitizenProfile() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div data-testid="citizen-profile">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Profile</h1>
      <div className="mt-4 rounded-xl border border-slate-200 bg-white px-4">
        <Row id="profile-name" k="Name" v={user.name} />
        <Row id="profile-phone" k="Phone" v={user.phone} />
        <Row id="profile-ward" k="Home ward" v={user.homeWard || "—"} />
        <Row id="profile-nearby" k="Help verify nearby issues" v={user.optedInForNearby ? "On" : "Off"} />
        <Row id="profile-verified" k="Phone verified" v={user.phoneVerified ? "Yes" : "No (OTP planned)"} />
      </div>
      <div className="mt-4">
        <ComingSoon testid="placeholder-home-locality" title="Manage home locality" phase="a later phase"
          bullets={["Change your home pin (once every 30 days)"]} />
      </div>
      <button data-testid="logout-button" onClick={() => { logout(); nav("/"); }}
        className="mt-5 inline-flex h-14 w-full items-center justify-center gap-2 rounded-lg border-2 border-slate-300 bg-white font-semibold text-slate-800 hover:bg-slate-50">
        <LogOut className="h-5 w-5" /> Log out
      </button>
    </div>
  );
}
