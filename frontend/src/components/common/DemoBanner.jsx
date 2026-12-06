import { FlaskConical } from "lucide-react";
import { useConfig } from "@/lib/useConfig";

export function DemoBanner() {
  const cfg = useConfig();
  if (!cfg?.DEMO_MODE) return null;
  return (
    <div data-testid="demo-mode-banner" role="status" className="flex min-h-[40px] items-center justify-center gap-2 bg-amber-100 px-3 py-1.5 text-center text-xs font-semibold text-amber-950">
      <FlaskConical className="h-4 w-4 shrink-0" /> Demo mode: demo data only, nothing is sent to any government system.
    </div>
  );
}
