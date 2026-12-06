import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, RefreshCw } from "lucide-react";
import { compressToJpeg, fileToCompressedBlob } from "@/lib/image";
import { primaryBtn } from "@/components/common/ui-bits";

export default function CameraCapture({ onCapture, allowGallery = false }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [error, setError] = useState(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setReady(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera is not available here. Open SolveNet over HTTPS on a phone with a camera.");
      return undefined;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      })
      .catch((e) => {
        setError(e?.name === "NotAllowedError" ? "Camera permission was denied. Allow camera access in your browser settings, then try again." : "No camera could be started on this device.");
      });
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [attempt]);

  const snap = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    setBusy(true);
    const blob = await compressToJpeg(v, v.videoWidth, v.videoHeight);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setBusy(false);
    if (blob) onCapture(blob, "in_app_camera");
  };

  const pickFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    const blob = await fileToCompressedBlob(f);
    setBusy(false);
    if (blob) onCapture(blob, "demo_gallery");
  };

  return (
    <div data-testid="camera-capture">
      {error ? (
        <div data-testid="camera-error" className="rounded-xl border-2 border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-semibold">{error}</p>
          <button type="button" data-testid="camera-retry-button" onClick={() => setAttempt((a) => a + 1)}
            className="mt-3 inline-flex h-12 items-center gap-2 rounded-lg border-2 border-red-700 px-4 font-semibold text-red-800">
            <RefreshCw className="h-4 w-4" /> Try camera again
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-black">
          <video ref={videoRef} data-testid="camera-video" playsInline muted autoPlay onLoadedData={() => setReady(true)} className="aspect-[3/4] w-full object-cover" />
        </div>
      )}
      {!error && (
        <button type="button" data-testid="camera-capture-button" onClick={snap} disabled={!ready || busy} className={`${primaryBtn} mt-3`}>
          <Camera className="h-5 w-5" /> {busy ? "Processing…" : "Take photo"}
        </button>
      )}
      {allowGallery && (
        <label className="mt-3 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-slate-300 bg-white font-semibold text-slate-800">
          <ImagePlus className="h-4 w-4" /> Choose from gallery
          <input data-testid="gallery-input" type="file" accept="image/*" className="hidden" onChange={pickFile} />
        </label>
      )}
    </div>
  );
}
