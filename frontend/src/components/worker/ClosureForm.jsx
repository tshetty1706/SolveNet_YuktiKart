import { useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { useConfig } from "@/lib/useConfig";
import { useGps } from "@/lib/useGps";
import { usePlaceName } from "@/lib/usePlaceName";
import { distanceM, offsetM } from "@/lib/geo";
import { Switch } from "@/components/ui/switch";
import CameraCapture from "@/components/report/CameraCapture";
import { LocationCheckCard } from "@/components/report/LocationCheckCard";
import { fieldCls, primaryBtn } from "@/components/common/ui-bits";

const PRESETS = [{ key: "at", label: "At the issue site", dx: 6, dy: 5 }, { key: "far", label: "Far from the site", dx: 400, dy: 300 }];

function useClosureLocation(t, simulate, preset, tick) {
  const gps = useGps(!simulate, tick);
  if (simulate) {
    const p = PRESETS.find((x) => x.key === preset);
    return { gps, loc: { ...offsetM(t.lat, t.lng, p.dx, p.dy), accuracy: 10, source: "simulated" } };
  }
  return { gps, loc: gps.status === "ok" ? { lat: gps.lat, lng: gps.lng, accuracy: gps.accuracy, source: "gps" } : null };
}

function blockReason(cfg, gps, loc, dist) {
  if (!loc) return gps.status === "locating" ? "Getting your location…" : "Location is needed for closure. Please allow location access and try again.";
  if (loc.accuracy > (cfg?.GPS_MAX_ACCURACY_M ?? 50)) return "GPS signal too weak, move to open sky.";
  if (dist > (cfg?.GEOFENCE_M ?? 50)) return "You must be at the issue site to submit closure.";
  return null;
}

function Result({ r, onRetake }) {
  const pass = r.result === "PASS";
  return (
    <div data-testid="closure-result" className={`rounded-2xl p-4 ${pass ? "bg-emerald-50 ring-2 ring-emerald-300" : "bg-rose-50 ring-2 ring-rose-300"}`}>
      <p className={`flex items-center gap-2 font-bold ${pass ? "text-emerald-900" : "text-rose-900"}`}>
        {pass ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />} {pass ? "Closure sent for admin approval" : "Closure not accepted yet"}
      </p>
      <p data-testid="closure-result-reason" className="mt-1 text-sm text-slate-800">{r.reason}</p>
      {!pass && <button type="button" data-testid="closure-retake-button" onClick={onRetake} className={`${primaryBtn} mt-3`}><RefreshCw className="h-5 w-5" /> Retake closure photo</button>}
    </div>
  );
}

export function ClosureForm({ ticket: t, onDone }) {
  const cfg = useConfig();
  const [shot, setShot] = useState(null);
  const [notes, setNotes] = useState("");
  const [simulate, setSimulate] = useState(false);
  const [preset, setPreset] = useState("at");
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const capturedAt = useRef(null);
  const { gps, loc } = useClosureLocation(t, simulate, preset, tick);
  const place = usePlaceName(loc, tick);
  const dist = loc ? distanceM(loc, t) : null;
  const blocked = blockReason(cfg, gps, loc, dist);

  const onCapture = (blob, source) => {
    capturedAt.current = new Date().toISOString();
    setShot({ blob, source, url: URL.createObjectURL(blob) });
  };
  const retake = () => { setShot(null); setResult(null); };
  const submit = async () => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("photo", shot.blob, "closure.jpg");
      fd.append("lat", loc.lat); fd.append("lng", loc.lng); fd.append("accuracy", loc.accuracy);
      fd.append("locationSource", loc.source); fd.append("notes", notes);
      fd.append("captureSource", shot.source); fd.append("capturedAt", capturedAt.current);
      const r = (await api.post(`/tickets/${t.id}/closure`, fd)).data;
      setResult(r);
      if (r.result === "PASS") { toast.success("Closure sent for admin approval."); onDone?.(); }
    } catch (e) {
      toast.error(errMsg(e, "We could not send the closure. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  if (result) return <Result r={result} onRetake={retake} />;
  return (
    <div data-testid="closure-form" className="space-y-4">
      {shot ? (
        <div>
          <img src={shot.url} alt="Closure" data-testid="closure-preview" className="aspect-[4/3] w-full rounded-2xl object-cover" />
          <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-emerald-800"><Check className="h-4 w-4" /> Photo ready
            <button type="button" data-testid="closure-retake-link" onClick={retake} className="underline">Retake</button></p>
        </div>
      ) : <CameraCapture onCapture={onCapture} allowGallery={!!cfg?.ALLOW_GALLERY_UPLOAD} />}
      <LocationCheckCard id="closure" loc={loc} place={place} status={gps.status} onRecheck={() => setTick((k) => k + 1)}
        weakText={loc ? `GPS signal too weak, move to open sky (accuracy about ${Math.round(loc.accuracy)} m).` : undefined} />
      {dist != null && <p data-testid="closure-distance" className="text-sm text-slate-700">You are about {Math.round(dist)} m from the issue pin (must be within {cfg?.GEOFENCE_M ?? 50} m).</p>}
      {cfg?.DEMO_MODE && (
        <div data-testid="closure-simulate-panel" className="rounded-xl border-2 border-dashed border-violet-300 bg-violet-50 p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-violet-900">Simulate location (demo)</span>
            <Switch data-testid="closure-simulate-switch" checked={simulate} onCheckedChange={setSimulate} />
          </div>
          {simulate && (
            <select data-testid="closure-simulate-preset" value={preset} onChange={(e) => setPreset(e.target.value)} className={`${fieldCls} mt-2 h-12`}>
              {PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
          )}
        </div>
      )}
      <textarea data-testid="closure-notes-input" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={500}
        placeholder="Notes (optional), e.g. what was repaired" className={`${fieldCls} h-auto py-3`} />
      {blocked && <p data-testid="closure-blocked-reason" className="flex gap-2 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900"><AlertTriangle className="h-4 w-4 shrink-0" /> {blocked}</p>}
      <button type="button" data-testid="closure-submit-button" onClick={submit} disabled={!shot || !!blocked || busy} className={primaryBtn}>
        {busy && <Loader2 className="h-5 w-5 animate-spin" />} {busy ? "Checking photo…" : "Submit closure"}
      </button>
    </div>
  );
}
