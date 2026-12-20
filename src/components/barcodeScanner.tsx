"use client";

import { ScanBarcode, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { cn } from "./ui/core";

type Detector = { detect(src: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type DetectorCtor = new (opts?: { formats?: string[] }) => Detector;
const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"];

/** Camera barcode scanning uses the browser's BarcodeDetector (Chrome/Edge on Android, desktop Chrome). */
export function barcodeSupported() {
  return typeof window !== "undefined" && "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia;
}

/**
 * Button that opens the camera and calls `onDetected(code)` with the first barcode it reads.
 * Renders nothing where the browser can't scan (the code can still be typed).
 */
export function BarcodeScanButton({ onDetected, className, label }: { onDetected: (code: string) => void; className?: string; label?: string }) {
  const t = useTranslations("common");
  const [supported, setSupported] = useState(false);
  const [open, setOpen] = useState(false);
  // Feature detection must run after hydration (server can't know).
  useEffect(() => setSupported(barcodeSupported()), []); // eslint-disable-line react-hooks/set-state-in-effect
  if (!supported) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label ?? t("scanBarcode")}
        title={label ?? t("scanBarcode")}
        className={cn("grid size-12 shrink-0 place-items-center rounded-xl border border-line bg-white text-ink hover:bg-surface", className)}
      >
        <ScanBarcode className="size-5" aria-hidden />
      </button>
      {open ? (
        <ScannerOverlay
          onClose={() => setOpen(false)}
          onDetected={(code) => {
            setOpen(false);
            onDetected(code);
          }}
        />
      ) : null}
    </>
  );
}

function ScannerOverlay({ onClose, onDetected }: { onClose: () => void; onDetected: (code: string) => void }) {
  const t = useTranslations("common");
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const done = useRef(onDetected);
  useEffect(() => {
    done.current = onDetected;
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stopped || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const Ctor = (window as unknown as { BarcodeDetector: DetectorCtor }).BarcodeDetector;
        const detector = new Ctor({ formats: FORMATS });
        const tick = async () => {
          if (stopped || !video.current) return;
          try {
            const [hit] = await detector.detect(video.current);
            if (hit?.rawValue) return done.current(hit.rawValue.trim());
          } catch {
            /* frame not ready */
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch {
        setError(t("cameraUnavailable"));
      }
    })();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, [t]);

  return (
    <div role="dialog" aria-modal="true" aria-label={t("scanBarcode")} className="fixed inset-0 z-[60] flex flex-col bg-black">
      <div className="flex items-center justify-between p-4 text-white">
        <span className="font-semibold">{t("scanBarcode")}</span>
        <button type="button" onClick={onClose} aria-label={t("close")} className="grid size-10 place-items-center rounded-full bg-white/15">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="relative flex-1">
        <video ref={video} playsInline muted className="absolute inset-0 size-full object-cover" />
        <div className="pointer-events-none absolute inset-x-8 top-1/2 h-40 -translate-y-1/2 rounded-2xl border-2 border-brand shadow-[0_0_0_100vmax_rgba(0,0,0,0.45)]" />
      </div>
      <p className="p-5 text-center text-sm text-white/80">{error ?? t("scanHint")}</p>
    </div>
  );
}
