import { useEffect, useState } from 'react';
import { Check, Copy, Printer, Radio, X } from 'lucide-react';
import QRCode from 'qrcode';
import type { Shop } from '../types';

interface CounterPosterModalProps {
  shop: Shop;
  onClose: () => void;
}

export function CounterPosterModal({ shop, onClose }: CounterPosterModalProps) {
  const joinUrl = `${window.location.origin}/#join/${shop.slug}`;
  const [qrUrl, setQrUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    QRCode.toDataURL(joinUrl, {
      width: 340,
      margin: 2,
      color: { dark: '#111613', light: '#FFFFFF' },
    }).then(setQrUrl);
  }, [joinUrl]);

  const copyLink = async () => {
    await navigator.clipboard.writeText(joinUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="glass-panel w-full max-w-lg rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-white">Counter QR Poster &amp; NFC Tag URL</span>
          <button
            onClick={onClose}
            className="rounded-full bg-white/10 p-1.5 text-white/70 hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Printable Table Tent Preview */}
        <div
          className="mt-5 rounded-2xl border border-white/15 p-6 text-center shadow-2xl"
          style={{ background: shop.cardBg, color: shop.cardText }}
        >
          <div
            className="mx-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
            style={{ background: `${shop.cardAccent}28`, color: shop.cardAccent }}
          >
            <Radio className="h-3 w-3" />
            Tap or Scan to Join
          </div>
          <h3 className="mt-3 text-2xl font-bold">{shop.name}</h3>
          <p className="mt-1 text-xs opacity-75">
            Collect {shop.stampsRequired} stamps → {shop.rewardTitle}
          </p>

          {qrUrl && (
            <img
              src={qrUrl}
              alt="Shop Join QR"
              className="mx-auto mt-5 h-44 w-44 rounded-2xl bg-white p-2 shadow-lg"
            />
          )}

          <p className="mt-4 text-[11px] opacity-60">
            Adds straight to Apple Wallet or Google Wallet · No app needed
          </p>
        </div>

        {/* NFC Tag URL box */}
        <div className="mt-5">
          <label className="text-xs font-semibold text-white/70">
            URL to write onto your NTAG215 NFC Tap Stand
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              readOnly
              value={joinUrl}
              className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 font-mono text-xs text-white/90 outline-none"
            />
            <button
              onClick={copyLink}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#8FC092]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-full bg-[#5A775B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#4E6B51]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Counter Poster
          </button>
        </div>
      </div>
    </div>
  );
}
