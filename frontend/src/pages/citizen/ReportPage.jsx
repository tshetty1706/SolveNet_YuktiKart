import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { AlertTriangle, Check, Copy, Loader2, MapPin, RefreshCw, ShieldAlert } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useConfig } from "@/lib/useConfig";
import { CATEGORY_LABELS } from "@/lib/civic";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import CameraCapture from "@/components/report/CameraCapture";
import HomePinPicker from "@/components/maps/HomePinPicker";
import { AiWhy, MockAiBadge } from "@/components/common/Badges";
import { fieldCls, outlineBtn, primaryBtn } from "@/components/common/ui-bits";

const CATS = ["ROAD_DAMAGE", "SOLID_WASTE", "DRAINAGE", "WATER_LEAKAGE", "OTHER"];
const PRESETS = [
  { key: "home", label: "My home pin" },
  { key: "school", label: "Kalyan East – near Holy Cross School", lat: 19.24063, lng: 73.15036 },
  { key: "thane", label: "Thane – near Civil Hospital", lat: 19.1902, lng: 72.9701 },
  { key: "outside", label: "Outside covered wards (Pune)", lat: 18.5204, lng: 73.8567 },
];

const useGps = (enabled) => {
  const [gps, setGps] = useState({ status: "locating" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    setGps({ status: "locating" });
    if (!navigator.geolocation) return setGps({ status: "unavailable" });
    navigator.geolocation.getCurrentPosition(
      (p) => setGps({ status: "ok", lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => setGps({ status: e.code === 1 ? "denied" : "unavailable" }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }, [enabled, tick]);
  return [gps, () => setTick((t) => t + 1)];
};

function Done({ result }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.trackingId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.info(`Tracking ID: ${result.trackingId}`);
    }
  };
  return (
    <div data-testid="report-success" className="sn-rise">
      <div className="rounded-2xl bg-emerald-50 p-5 ring-2 ring-emerald-300">
        <p className="inline-flex items-center gap-2 font-semibold text-emerald-900"><Check className="h-5 w-5" /> Issue registered</p>
        <p className="mt-3 font-mono text-xs uppercase tracking-[0.18em] text-slate-500">Tracking ID</p>
        <div className="mt-1 flex items-center gap-3">
          <span data-testid="tracking-id" className="font-mono text-3xl font-extrabold text-slate-900">{result.trackingId}</span>
          <button data-testid="copy-tracking-id" onClick={copy} className="inline-flex h-11 items-center gap-1 rounded-lg border-2 border-slate-300 bg-white px-3 text-sm font-semibold">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <dl className="mt-4 space-y-1 text-sm text-slate-700">
          <div className="flex justify-between"><dt>Ticket</dt><dd data-testid="result-ticket-id" className="font-mono font-semibold">{result.ticketId}</dd></div>
          <div className="flex justify-between"><dt>Category</dt><dd data-testid="result-category">{result.categoryLabel}</dd></div>
          <div className="flex justify-between"><dt>Ward</dt><dd data-testid="result-ward">{result.ward || "Outside covered wards"}</dd></div>
          <div className="flex justify-between"><dt>Status</dt><dd data-testid="result-status" className="font-semibold">{result.citizenStatus}</dd></div>
        </dl>
        <p data-testid="result-message" className="mt-4 text-sm font-medium text-slate-800">{result.message}</p>
        <p className="mt-1 text-xs text-slate-600">Ready for Authority Review. Nothing has been submitted to any government system.</p>
      </div>
      {result.lowQuality && (
        <div data-testid="result-low-quality" className="mt-3 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0" /> Your photo looked blurry. We accepted it, but a clearer photo helps the reviewer.
        </div>
      )}
      <div className="mt-4 space-y-3">
        <Link to="/citizen" data-testid="report-back-home" className={primaryBtn}>Back to home</Link>
        <Link to="/citizen/notifications" data-testid="report-view-notifications" className={outlineBtn}>View notifications</Link>
      </div>
    </div>
  );
}

export default function ReportPage() {
  const { user } = useAuth();
  const cfg = useConfig();
  const [photo, setPhoto] = useState(null);
  const [analysis, setAnalysis] = useState({ loading: false });
  const [category, setCategory] = useState(null);
  const [text, setText] = useState("");
  const [simulate, setSimulate] = useState(false);
  const [preset, setPreset] = useState("school");
  const [simAcc, setSimAcc] = useState(10);
  const [pin, setPin] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const capturedAt = useRef(null);
  const [gps, retryGps] = useGps(!!photo && !simulate);

  const analyze = useCallback(async (blob) => {
    setAnalysis({ loading: true });
    try {
      const fd = new FormData();
      fd.append("photo", blob, "report.jpg");
      const r = (await api.post("/reports/analyze", fd)).data;
      setAnalysis({ loading: false, data: r });
      setCategory((c) => c || r.suggestion.category);
    } catch (e) {
      setAnalysis({ loading: false, error: errMsg(e, "Photo analysis failed. You can still choose a category yourself.") });
    }
  }, []);

  const onCapture = (blob) => {
    capturedAt.current = new Date().toISOString();
    setPhoto({ blob, url: URL.createObjectURL(blob) });
    setCategory(null);
    analyze(blob);
  };
  const retake = () => {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
    setAnalysis({ loading: false });
    setPin(null);
  };

  let loc = null;
  if (simulate) {
    const p = PRESETS.find((x) => x.key === preset);
    const base = p.key === "home" ? user.homePin : p;
    if (base) loc = { lat: base.lat, lng: base.lng, accuracy: simAcc, source: "simulated" };
  } else if (gps.status === "ok") loc = { lat: gps.lat, lng: gps.lng, accuracy: gps.accuracy, source: "gps" };
  else if (pin) loc = { lat: pin.lat, lng: pin.lng, accuracy: null, source: "pin" };

  const needPin = !simulate && (gps.status === "denied" || gps.status === "unavailable");
  const weakGps = loc?.accuracy != null && loc.accuracy > (cfg?.GPS_MAX_ACCURACY_M ?? 50);
  const scanning = analysis.loading || (!simulate && gps.status === "locating");
  const otherOk = category !== "OTHER" || text.trim().length >= 3;
  const canSubmit = photo && loc && category && otherOk && !busy && !analysis.loading;

  const submit = async () => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("photo", photo.blob, "report.jpg");
      fd.append("lat", loc.lat);
      fd.append("lng", loc.lng);
      if (loc.accuracy != null) fd.append("accuracy", loc.accuracy);
      fd.append("locationSource", loc.source);
      fd.append("category", category);
      fd.append("text", text);
      fd.append("capturedAt", capturedAt.current);
      setResult((await api.post("/reports", fd)).data);
    } catch (e) {
      toast.error(errMsg(e, "Could not send your report."));
    } finally {
      setBusy(false);
    }
  };

  if (result) return <Done result={result} />;

  return (
    <div data-testid="report-page">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Report an issue</h1>
      <p data-testid="privacy-notice" className="mt-2 flex gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
        <ShieldAlert className="h-4 w-4 shrink-0" /> Avoid capturing faces and number plates.
      </p>

      {!photo ? (
        <div className="mt-4"><CameraCapture onCapture={onCapture} allowGallery={!!cfg?.ALLOW_GALLERY_UPLOAD} /></div>
      ) : (
        <div className="mt-4 space-y-5">
          <div>
            <img data-testid="photo-preview" src={photo.url} alt="Captured issue" className="w-full rounded-xl object-cover" />
            <button data-testid="retake-button" onClick={retake} className="mt-2 inline-flex h-12 items-center gap-2 rounded-lg border-2 border-slate-300 bg-white px-4 font-semibold">
              <RefreshCw className="h-4 w-4" /> Retake photo
            </button>
          </div>

          {scanning && (
            <div data-testid="analyzing-skeleton" className="space-y-2">
              <p className="inline-flex items-center gap-2 text-sm font-medium text-slate-700"><Loader2 className="h-4 w-4 animate-spin" /> Analyzing photo and scanning location…</p>
              <Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-2/3" />
            </div>
          )}

          {analysis.data?.lowQuality && (
            <div data-testid="low-quality-warning" className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>This photo looks blurry. Please retake it for a clearer report. You can still send it.</span>
            </div>
          )}
          {analysis.error && <p data-testid="analysis-error" className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">{analysis.error}</p>}

          <section>
            <h2 className="mb-2 text-lg font-semibold text-slate-900">Category</h2>
            <div className="flex flex-wrap gap-2" data-testid="category-chips">
              {CATS.map((c) => (
                <button key={c} type="button" data-testid={`report-category-${c}`} onClick={() => { if (c !== category) setText(""); setCategory(c); }}
                  className={`min-h-[48px] rounded-full border-2 px-4 text-sm font-semibold transition-colors ${category === c ? "border-[#0D2C54] bg-[#0D2C54] text-white" : "border-slate-300 bg-white text-slate-800"}`}>
                  {CATEGORY_LABELS[c]}
                  {analysis.data?.suggestion.category === c && <span className="ml-1 text-xs opacity-80">· suggested</span>}
                </button>
              ))}
            </div>
            {analysis.data && (
              <div className="mt-3" data-testid="ai-suggestion">
                <AiWhy mock={analysis.data.suggestion.mock} text={`Suggested ${CATEGORY_LABELS[analysis.data.suggestion.category]} (${analysis.data.suggestion.label}, confidence ${analysis.data.suggestion.confidence}). ${analysis.data.suggestion.reason} You can change it.`} />
              </div>
            )}
            {category === "OTHER" && (
              <textarea data-testid="report-other-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={3}
                placeholder="Describe the issue (required for 'Other')" className={`${fieldCls} mt-3 h-auto py-3`} />
            )}
          </section>

          {category !== "OTHER" && (
            <textarea data-testid="report-description" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={2}
              placeholder="Optional description" className={`${fieldCls} h-auto py-3`} />
          )}

          <section data-testid="location-section">
            <h2 className="mb-2 text-lg font-semibold text-slate-900">Location</h2>
            {!simulate && gps.status === "locating" && <p className="text-sm text-slate-600">Getting your GPS position…</p>}
            {loc && (
              <p data-testid="location-summary" className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-3 text-sm font-medium text-slate-800">
                <MapPin className="h-4 w-4" />
                {loc.source === "gps" && `GPS fix, accuracy about ${Math.round(loc.accuracy)} m`}
                {loc.source === "simulated" && `Simulated location, accuracy ${loc.accuracy} m`}
                {loc.source === "pin" && "Pin placed on the map"}
              </p>
            )}
            {weakGps && (
              <p data-testid="gps-weak-warning" className="mt-2 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0" /> GPS signal is weak (about {Math.round(loc.accuracy)} m). Move to open sky for a better fix. You can still send; the report will be marked low location confidence.
              </p>
            )}
            {needPin && (
              <div data-testid="pin-fallback" className="mt-2">
                <p className="mb-2 text-sm text-slate-700">
                  {gps.status === "denied" ? "Location permission was denied." : "GPS is not available."} Tap the map to drop a pin on the issue.
                </p>
                <HomePinPicker value={pin} onChange={setPin} center={user.homePin ? [user.homePin.lat, user.homePin.lng] : undefined} />
                <button type="button" data-testid="gps-retry-button" onClick={retryGps} className="mt-2 h-12 rounded-lg border-2 border-slate-300 bg-white px-4 text-sm font-semibold">Try GPS again</button>
              </div>
            )}

            {cfg?.DEMO_MODE && (
              <div data-testid="simulate-panel" className="mt-3 rounded-xl border-2 border-dashed border-violet-300 bg-violet-50 p-3">
                <label className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-violet-900">Simulate location (demo)</span>
                  <Switch data-testid="simulate-location-switch" checked={simulate} onCheckedChange={setSimulate} />
                </label>
                {simulate && (
                  <div className="mt-3 space-y-2">
                    <select data-testid="simulate-preset-select" value={preset} onChange={(e) => setPreset(e.target.value)} className={`${fieldCls} h-12`}>
                      {PRESETS.filter((p) => p.key !== "home" || user.homePin).map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
                    </select>
                    <select data-testid="simulate-accuracy-select" value={simAcc} onChange={(e) => setSimAcc(Number(e.target.value))} className={`${fieldCls} h-12`}>
                      <option value={10}>Good GPS accuracy (10 m)</option>
                      <option value={80}>Weak GPS accuracy (80 m)</option>
                    </select>
                  </div>
                )}
              </div>
            )}
          </section>

          <button data-testid="report-submit-button" onClick={submit} disabled={!canSubmit} className={primaryBtn}>
            {busy && <Loader2 className="h-5 w-5 animate-spin" />} Submit report
          </button>
          {!canSubmit && !busy && (
            <p data-testid="submit-hint" className="text-center text-xs text-slate-500">
              {!loc ? "Waiting for a location." : !category ? "Choose a category." : !otherOk ? "Describe the issue for 'Other'." : "Preparing…"}
            </p>
          )}
          {analysis.data?.suggestion.mock && (
            <p className="text-center text-xs text-slate-500">AI suggestions are marked <MockAiBadge /> while real models are unavailable.</p>
          )}
        </div>
      )}
    </div>
  );
}
