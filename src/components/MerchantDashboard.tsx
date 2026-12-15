import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Gift,
  Plus,
  QrCode,
  Radio,
  Sparkles,
  UserPlus,
  Users,
  Wand2,
} from 'lucide-react';
import { ThreeWalletCard } from './ThreeWalletCard';
import { ThreeWalkByScene } from './ThreeWalkByScene';
import type { ActivityEvent, MemberPass, Shop } from '../types';

interface MerchantDashboardProps {
  slug: string;
  onOpenJoin: (slug: string) => void;
  onCreateNew: () => void;
}

export function MerchantDashboard({
  slug,
  onOpenJoin,
  onCreateNew,
}: MerchantDashboardProps) {
  const [shop, setShop] = useState<Shop | null>(null);
  const [members, setMembers] = useState<MemberPass[]>([]);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [scanCode, setScanCode] = useState('');
  const [promoMsg, setPromoMsg] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'scanner' | 'walkby'>('scanner');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const loadShop = useCallback(async () => {
    const res = await fetch(`/api/shops/${slug}`);
    const data = await res.json();
    if (data.shop) {
      setShop(data.shop);
      setMembers(data.members || []);
      setEvents(data.events || []);
      setPromoMsg((prev) => prev || data.shop.walkByMessage);
      if (!selectedMemberId && data.members?.length > 0) {
        setSelectedMemberId(data.members[0].id);
        setScanCode(data.members[0].serialNumber);
      }
    }
  }, [slug, selectedMemberId]);

  useEffect(() => {
    loadShop();
  }, [loadShop]);

  const selectedMember = members.find((m) => m.id === selectedMemberId) || members[0] || null;

  const handleStamp = async (codeToStamp?: string) => {
    const target = codeToStamp || scanCode || selectedMember?.serialNumber;
    if (!target) return;
    const res = await fetch(`/api/shops/${slug}/stamp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: target }),
    });
    const data = await res.json();
    if (res.ok && data.member) {
      setSelectedMemberId(data.member.id);
      setScanCode(data.member.serialNumber);
      showToast(
        `+1 Stamp added to ${data.member.customerName} (${data.member.stamps}/${shop?.stampsRequired}) · Wallet updated`
      );
      loadShop();
    } else {
      showToast(data.error || 'Card not found');
    }
  };

  const handleRedeem = async (codeToRedeem?: string) => {
    const target = codeToRedeem || scanCode || selectedMember?.serialNumber;
    if (!target) return;
    const res = await fetch(`/api/shops/${slug}/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: target }),
    });
    const data = await res.json();
    if (res.ok && data.member) {
      showToast(`Reward redeemed for ${data.member.customerName}! Card reset to 0.`);
      loadShop();
    } else {
      showToast(data.error || 'Cannot redeem yet');
    }
  };

  const handleNotify = async (kind: 'promo' | 'walkby') => {
    const res = await fetch(`/api/shops/${slug}/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, message: promoMsg }),
    });
    const data = await res.json();
    if (res.ok) {
      showToast(
        kind === 'walkby'
          ? `Walk-by geofence alert simulated for ${data.deliveredTo} pass(es)!`
          : `Promo pushed to ${data.deliveredTo} wallet pass(es)!`
      );
      loadShop();
    }
  };

  if (!shop) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0D120F] text-white/70">
        Loading merchant dashboard...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#1A2620_0%,#0D120F_60%,#080B09_100%)] pb-16">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-5 bottom-5 z-50 rounded-2xl border border-[#6D926F]/50 bg-[#152019]/95 px-5 py-3 text-sm font-semibold text-white shadow-2xl backdrop-blur-xl">
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="border-b border-white/10 bg-black/25 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <span
              className="h-3 w-3 rounded-full"
              style={{ background: shop.cardAccent, boxShadow: `0 0 12px ${shop.cardAccent}` }}
            />
            <div>
              <h1 className="text-lg font-bold text-white">{shop.name}</h1>
              <p className="text-xs text-white/55">
                {shop.category} · {shop.plan.toUpperCase()} Plan · {shop.walkByRadiusMeters}m
                Walk-By Active
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => onOpenJoin(shop.slug)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#5A775B] px-4 py-2 text-xs font-bold text-white shadow-md transition hover:bg-[#4E6B51]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Customer Join Page (NFC/QR)
            </button>
            <button
              onClick={onCreateNew}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white/85 transition hover:bg-white/10"
            >
              <Wand2 className="h-3.5 w-3.5" />
              3D Onboarding Wizard
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto mt-8 max-w-6xl px-5">
        {/* KPI Row */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="glass-panel rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-white/60">
              <span>Wallet Members</span>
              <Users className="h-4 w-4 text-[#8FC092]" />
            </div>
            <div className="mt-2 text-3xl font-bold text-white">{members.length}</div>
          </div>
          <div className="glass-panel rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-white/60">
              <span>Total Stamps Issued</span>
              <Sparkles className="h-4 w-4 text-[#D4A05A]" />
            </div>
            <div className="mt-2 text-3xl font-bold text-white">
              {members.reduce((acc, m) => acc + m.stamps + m.rewardsRedeemed * shop.stampsRequired, 0)}
            </div>
          </div>
          <div className="glass-panel rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-white/60">
              <span>Walk-By Geofence</span>
              <Radio className="h-4 w-4 text-[#8FC092]" />
            </div>
            <div className="mt-2 text-3xl font-bold text-white">{shop.walkByRadiusMeters}m</div>
          </div>
        </div>

        {/* Main Workspace Grid */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left: Live 3D Card of Selected Member */}
          <div className="glass-panel rounded-3xl p-6 lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-[#8FC092] uppercase">
                Live 3D Pass Preview
              </span>
              {selectedMember && (
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-xs text-white/85">
                  {selectedMember.serialNumber}
                </span>
              )}
            </div>

            <ThreeWalletCard
              mode="single"
              height={390}
              card={{
                name: shop.name,
                logoText: shop.logoText,
                category: shop.category,
                cardBg: shop.cardBg,
                cardAccent: shop.cardAccent,
                cardText: shop.cardText,
                stamps: selectedMember ? selectedMember.stamps : 0,
                stampsRequired: shop.stampsRequired,
                rewardTitle: shop.rewardTitle,
                memberName: selectedMember ? selectedMember.customerName : 'No members yet',
                serialNumber: selectedMember ? selectedMember.serialNumber : 'WC-0000',
                address: shop.address,
                walkByRadiusMeters: shop.walkByRadiusMeters,
              }}
            />

            <p className="text-center text-xs text-white/45">
              Click <strong>+1 Stamp</strong> to watch the 3D Wallet pass update live
            </p>
          </div>

          {/* Right: Tabs for Staff Scanner & Walk-By Geofence Studio */}
          <div className="space-y-6 lg:col-span-7">
            <div className="glass-panel rounded-3xl p-6">
              <div className="flex gap-2 border-b border-white/10 pb-4">
                <button
                  onClick={() => setActiveTab('scanner')}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition ${
                    activeTab === 'scanner'
                      ? 'bg-[#5A775B] text-white'
                      : 'bg-white/5 text-white/65 hover:bg-white/10'
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5" />
                  Staff Scanner &amp; Stamping
                </button>
                <button
                  onClick={() => setActiveTab('walkby')}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition ${
                    activeTab === 'walkby'
                      ? 'bg-[#5A775B] text-white'
                      : 'bg-white/5 text-white/65 hover:bg-white/10'
                  }`}
                >
                  <Bell className="h-3.5 w-3.5" />
                  3D Walk-By &amp; Promo Push
                </button>
              </div>

              {activeTab === 'scanner' ? (
                <div className="mt-5 space-y-5">
                  <div>
                    <label className="text-xs font-semibold text-white/70">
                      Scan or Enter Customer Card ID
                    </label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <input
                        value={scanCode}
                        onChange={(e) => setScanCode(e.target.value.toUpperCase())}
                        placeholder="WC-1042"
                        className="flex-1 rounded-xl border border-white/15 bg-black/35 px-4 py-3 font-mono text-sm text-white outline-none focus:border-[#6D926F]"
                      />
                      <button
                        onClick={() => handleStamp()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#5A775B] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#4E6B51]"
                      >
                        <Plus className="h-4 w-4" />
                        +1 Stamp
                      </button>
                      <button
                        onClick={() => handleRedeem()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4A05A]/40 bg-[#D4A05A]/15 px-4 py-3 text-sm font-bold text-[#F0C68B] transition hover:bg-[#D4A05A]/25"
                      >
                        <Gift className="h-4 w-4" />
                        Redeem
                      </button>
                    </div>
                  </div>

                  {/* Members List */}
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-white/60">
                      <span>Club Members ({members.length})</span>
                      <button
                        onClick={() => onOpenJoin(shop.slug)}
                        className="text-[#8FC092] hover:underline"
                      >
                        + Test adding a customer
                      </button>
                    </div>
                    <div className="mt-2.5 space-y-2">
                      {members.map((m) => {
                        const isSel = selectedMember?.id === m.id;
                        const ready = m.stamps >= shop.stampsRequired;
                        return (
                          <div
                            key={m.id}
                            onClick={() => {
                              setSelectedMemberId(m.id);
                              setScanCode(m.serialNumber);
                            }}
                            className={`flex cursor-pointer items-center justify-between rounded-2xl border px-4 py-3 transition ${
                              isSel
                                ? 'border-[#6D926F] bg-[#5A775B]/20'
                                : 'border-white/10 bg-white/5 hover:bg-white/10'
                            }`}
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-white">{m.customerName}</span>
                                <span className="font-mono text-xs text-white/50">
                                  {m.serialNumber}
                                </span>
                              </div>
                              <div className="text-xs text-white/55">
                                {m.stamps} / {shop.stampsRequired} stamps
                                {ready && (
                                  <span className="ml-2 font-semibold text-[#D4A05A]">
                                    ★ Reward Ready
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleStamp(m.serialNumber);
                                }}
                                className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-[#5A775B]"
                              >
                                +1
                              </button>
                              {ready && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRedeem(m.serialNumber);
                                  }}
                                  className="rounded-lg bg-[#D4A05A] px-3 py-1.5 text-xs font-bold text-black hover:opacity-90"
                                >
                                  Redeem
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {members.length === 0 && (
                        <div className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm text-white/55">
                          No members yet. Click <strong>Customer Join Page</strong> above to create
                          your first wallet pass!
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  <ThreeWalkByScene
                    shopName={shop.name}
                    radiusMeters={shop.walkByRadiusMeters}
                    message={promoMsg}
                    height={270}
                  />
                  <div>
                    <label className="text-xs font-semibold text-white/70">
                      Lock Screen Notification Message
                    </label>
                    <input
                      value={promoMsg}
                      onChange={(e) => setPromoMsg(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-sm text-white outline-none focus:border-[#6D926F]"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      onClick={() => handleNotify('walkby')}
                      className="rounded-xl border border-[#6D926F]/50 bg-[#5A775B]/25 py-3 text-xs font-bold text-white transition hover:bg-[#5A775B]/40"
                    >
                      Simulate Walk-By Geofence Alert
                    </button>
                    <button
                      onClick={() => handleNotify('promo')}
                      className="rounded-xl bg-[#5A775B] py-3 text-xs font-bold text-white transition hover:bg-[#4E6B51]"
                    >
                      Broadcast Promo Push to All Passes
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Live Activity Feed */}
            <div className="glass-panel rounded-3xl p-6">
              <h3 className="text-xs font-bold tracking-wider text-white/60 uppercase">
                Live PassKit &amp; Activity Log
              </h3>
              <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-1">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between rounded-xl border border-white/8 bg-black/25 px-3.5 py-2.5 text-xs"
                  >
                    <span className="text-white/85">{ev.message}</span>
                    <span className="ml-3 shrink-0 text-[11px] text-white/40">
                      {new Date(ev.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
