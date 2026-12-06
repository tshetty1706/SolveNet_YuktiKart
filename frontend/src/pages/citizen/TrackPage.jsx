import { useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import TicketDetail from "@/components/tickets/TicketDetail";
import { fieldCls, primaryBtn } from "@/components/common/ui-bits";

export default function TrackPage() {
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [id, setId] = useState("");

  const submit = (e) => {
    e.preventDefault();
    const v = value.trim().toUpperCase();
    if (!/^SLV-\d{4,}$/.test(v)) return toast.error("Tracking IDs look like SLV-10001. Please check and try again.");
    setId(v);
    setOpen(true);
  };

  return (
    <div data-testid="track-page">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Track my issue</h1>
      <p className="mt-1 text-sm text-slate-600">Enter the tracking ID you received when you reported the issue.</p>
      <form onSubmit={submit} className="mt-5 space-y-3">
        <input data-testid="track-id-input" value={value} onChange={(e) => setValue(e.target.value)} placeholder="SLV-10001"
          autoCapitalize="characters" className={fieldCls} aria-label="Tracking ID" />
        <button type="submit" data-testid="track-submit-button" className={primaryBtn}><Search className="h-5 w-5" /> Track</button>
      </form>
      <TicketDetail open={open} onClose={() => setOpen(false)} mode="citizen" id={id} />
    </div>
  );
}
