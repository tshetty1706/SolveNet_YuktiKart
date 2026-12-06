import { useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import TicketDetail from "@/components/tickets/TicketDetail";
import { fieldCls, primaryBtn } from "@/components/common/ui-bits";
import { useT } from "@/lib/i18n";

export default function TrackPage() {
  const { t } = useT();
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [id, setId] = useState("");

  const submit = (e) => {
    e.preventDefault();
    const v = value.trim().toUpperCase();
    if (!/^SLV-\d{4,}$/.test(v)) return toast.error(t("track.bad"));
    setId(v);
    setOpen(true);
  };

  return (
    <div data-testid="track-page">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{t("track.title")}</h1>
      <p className="mt-1 text-base text-slate-700">{t("track.help")}</p>
      <form onSubmit={submit} className="mt-5 space-y-3">
        <input data-testid="track-id-input" value={value} onChange={(e) => setValue(e.target.value)} placeholder={t("track.ph")}
          autoCapitalize="characters" className={fieldCls} aria-label={t("track.title")} />
        <button type="submit" data-testid="track-submit-button" className={primaryBtn}><Search className="h-5 w-5" /> {t("track.submit")}</button>
      </form>
      <TicketDetail open={open} onClose={() => setOpen(false)} mode="citizen" id={id} />
    </div>
  );
}
