import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Code2, MapPin, Smartphone, Sparkles } from 'lucide-react';
import { ThreeWalletCard } from './ThreeWalletCard';
import type { MemberPass, Shop } from '../types';

interface CustomerJoinPageProps {
  slug: string;
  onBack: () => void;
}

export function CustomerJoinPage({ slug, onBack }: CustomerJoinPageProps) {
  const [shop, setShop] = useState<Shop | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [member, setMember] = useState<MemberPass | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [passPayload, setPassPayload] = useState<{
    applePassJson: unknown;
    googleWallet: unknown;
  } | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch(`/api/shops/${slug}`)
      .then((r) => r.json())
      .then((d) => setShop(d.shop || null));
  }, [slug]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerEmail.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/shops/${slug}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerName, customerEmail }),
      });
      const data = await res.json();
      if (data.member) {
        setMember(data.member);
        setQrDataUrl(data.qrDataUrl);
        const passRes = await fetch(`/api/passes/${data.member.id}`);
        const passData = await passRes.json();
        setPassPayload({
          applePassJson: passData.applePassJson,
          googleWallet: passData.googleWallet,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!shop) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0D120F] text-white/70">
        Loading club...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#1B2921_0%,#0D120F_60%,#080B09_100%)] px-4 py-8">
      <div className="mx-auto max-w-5xl">
        <button
          onClick={onBack}
          className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold text-white/75 hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Merchant Dashboard
        </button>

        <div className="glass-panel grid items-center gap-8 rounded-3xl p-6 sm:p-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <ThreeWalletCard
              mode="single"
              height={430}
              card={{
                name: shop.name,
                logoText: shop.logoText,
                category: shop.category,
                cardBg: shop.cardBg,
                cardAccent: shop.cardAccent,
                cardText: shop.cardText,
                stamps: member ? member.stamps : 1,
                stampsRequired: shop.stampsRequired,
                rewardTitle: shop.rewardTitle,
                memberName: member ? member.customerName : customerName || 'Your Name',
                serialNumber: member ? member.serialNumber : 'WC-NEW',
                address: shop.address,
                walkByRadiusMeters: shop.walkByRadiusMeters,
              }}
            />
          </div>

          <div className="lg:col-span-6">
            {!member ? (
              <form onSubmit={handleJoin} className="space-y-4">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#5A775B]/20 px-3 py-1 text-xs font-semibold text-[#98C89B]">
                  <Sparkles className="h-3.5 w-3.5" />
                  1 Free Welcome Stamp Included
                </div>
                <h1 className="text-3xl font-bold text-white sm:text-4xl">
                  Join {shop.name}&apos;s Club
                </h1>
                <p className="text-sm text-white/65">
                  Collect {shop.stampsRequired} stamps to unlock:{' '}
                  <strong className="text-white">{shop.rewardTitle}</strong>.
                </p>

                <div className="pt-2">
                  <label className="text-xs font-semibold text-white/70">Your Name</label>
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Jordan Lee"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-[#6D926F]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-white/70">Email</label>
                  <input
                    required
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="jordan@example.com"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-[#6D926F]"
                  />
                </div>

                <button
                  disabled={submitting}
                  type="submit"
                  className="mt-2 w-full rounded-full bg-[#5A775B] py-3.5 text-base font-bold text-white shadow-lg shadow-[#5A775B]/30 transition hover:bg-[#4E6B51]"
                >
                  {submitting ? 'Generating pass...' : 'Add Card to My Wallet'}
                </button>

                <div className="flex items-center gap-2 text-xs text-white/45">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{shop.address}</span>
                </div>
              </form>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center gap-2.5 text-[#8FC092]">
                  <CheckCircle2 className="h-6 w-6" />
                  <span className="text-sm font-bold">Wallet Pass Ready!</span>
                </div>
                <h2 className="text-3xl font-bold text-white">Welcome, {member.customerName}</h2>
                <p className="text-sm text-white/65">
                  Card ID <span className="font-mono font-bold text-white">{member.serialNumber}</span>{' '}
                  · 1 of {shop.stampsRequired} welcome stamp added.
                </p>

                {qrDataUrl && (
                  <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-black/30 p-4">
                    <img
                      src={qrDataUrl}
                      alt="Member QR"
                      className="h-24 w-24 rounded-xl bg-white p-1.5"
                    />
                    <div className="text-xs text-white/70 leading-relaxed">
                      Show this QR at checkout (or test it right now in the{' '}
                      <strong className="text-white">Staff Scanner</strong> on the Merchant
                      Dashboard using code{' '}
                      <span className="font-mono text-[#98C89B]">{member.serialNumber}</span>).
                    </div>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    onClick={() => setShowJson(true)}
                    className="flex items-center justify-center gap-2 rounded-xl bg-black px-4 py-3 text-sm font-bold text-white border border-white/20 transition hover:bg-white/10"
                  >
                    <Smartphone className="h-4 w-4" />
                    Add to Apple Wallet
                  </button>
                  <button
                    onClick={() => setShowJson(true)}
                    className="flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-black transition hover:bg-white/90"
                  >
                    <Smartphone className="h-4 w-4" />
                    Add to Google Wallet
                  </button>
                </div>

                <button
                  onClick={() => setShowJson((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8FC092] hover:underline"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  {showJson ? 'Hide' : 'Inspect'} generated Apple PassKit &amp; Google Wallet JSON
                </button>

                {showJson && passPayload && (
                  <pre className="max-h-60 overflow-auto rounded-2xl border border-white/10 bg-black/60 p-4 text-[11px] text-emerald-200">
                    {JSON.stringify(passPayload.applePassJson, null, 2)}
                  </pre>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
