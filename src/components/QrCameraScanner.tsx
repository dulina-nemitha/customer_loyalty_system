import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';

interface QrCameraScannerProps {
  onDetected: (code: string) => void;
  onClose: () => void;
}

export function QrCameraScanner({ onDetected, onClose }: QrCameraScannerProps) {
  const regionId = useRef(`qr-reader-${Math.random().toString(36).slice(2, 8)}`).current;
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);

  useEffect(() => {
    let scanner: Html5Qrcode | null = null;
    let active = true;

    const start = async () => {
      try {
        scanner = new Html5Qrcode(regionId);
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            if (!active) return;
            active = false;
            onDetected(decodedText.trim().toUpperCase());
            scanner?.stop().catch(() => {});
          },
          () => {}
        );
        if (active) setStarting(false);
      } catch (err) {
        if (active) {
          setStarting(false);
          setError(
            err instanceof Error
              ? err.message
              : 'Camera access was denied or no camera was detected.'
          );
        }
      }
    };

    start();

    return () => {
      active = false;
      if (scanner && scanner.isScanning) {
        scanner.stop().catch(() => {});
      }
    };
  }, [regionId, onDetected]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="glass-panel w-full max-w-md rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white">
            <Camera className="h-4 w-4 text-[#8FC092]" />
            <span className="text-sm font-bold">Scan Customer Wallet Pass</span>
          </div>
          <button
            onClick={onClose}
            className="rounded-full bg-white/10 p-1.5 text-white/70 hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 overflow-hidden rounded-2xl border border-white/15 bg-black">
          <div id={regionId} className="min-h-[280px] w-full" />
        </div>

        {starting && !error && (
          <p className="mt-3 text-center text-xs text-white/60">Starting camera...</p>
        )}

        {error && (
          <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            {error} — You can still enter the customer&apos;s <span className="font-mono">WC-XXXX</span>{' '}
            code manually.
          </div>
        )}
      </div>
    </div>
  );
}
