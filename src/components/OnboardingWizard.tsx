import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  LogOut,
  MapPin,
  Radio,
  Search,
  Send,
  Smartphone,
  Sparkles,
  Store,
  User,
} from 'lucide-react';
import { ThreeWalletCard } from './ThreeWalletCard';
import { ThreeWalkByScene } from './ThreeWalkByScene';
import { ThreeNfcStandScene } from './ThreeNfcStandScene';
import { AuthModal } from './AuthModal';
import type { PlaceSuggestion, PlanTier, RewardType, Shop } from '../types';

interface OnboardingWizardProps {
  onLaunched: (shop: Shop) => void;
  onOpenExisting: (slug: string) => void;
  existingShops: Shop[];
}

const COLOR_PRESETS = [
  { name: 'Obsidian Sage', bg: '#141916', accent: '#6D926F', text: '#F5F6F4' },
  { name: 'Espresso Gold', bg: '#1B1510', accent: '#D4A05A', text: '#FAF5EE' },
  { name: 'Midnight Steel', bg: '#101821', accent: '#5FA8D3', text: '#F0F6FA' },
  { name: 'Velvet Rose', bg: '#1E141A', accent: '#D8829D', text: '#FBF3F6' },
  { name: 'Forest Moss', bg: '#0F1F18', accent: '#4CC38A', text: '#F1FAF5' },
];

export function OnboardingWizard({
  onLaunched,
  onOpenExisting,
  existingShops,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<number>(0);
  const [audience, setAudience] = useState<'owner' | 'referral'>('owner');

  // Shop draft state
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [manualMode, setManualMode] = useState(false);

  const [name, setName] = useState('Ember Coffee Bar');
  const [logoText, setLogoText] = useState('EMBER');
  const [category, setCategory] = useState('Coffee & Roastery');
  const [address, setAddress] = useState('412 Queen St W, Toronto, ON');
  const [lat, setLat] = useState(43.6487);
  const [lng, setLng] = useState(-79.3974);

  const [cardBg, setCardBg] = useState('#141916');
  const [cardAccent, setCardAccent] = useState('#6D926F');
  const [cardText, setCardText] = useState('#F5F6F4');
  const [stampsRequired, setStampsRequired] = useState(8);
  const [rewardType, setRewardType] = useState<RewardType>('item');
  const [rewardTitle, setRewardTitle] = useState('Free specialty coffee on the house');

  const [walkByEnabled, setWalkByEnabled] = useState(true);
  const [walkByRadiusMeters, setWalkByRadiusMeters] = useState(100);
  const [walkByMessage, setWalkByMessage] = useState(
    "You're right near Ember Coffee Bar — pop in for a stamp!"
  );
  const [nfcStandIncluded, setNfcStandIncluded] = useState(true);
  const [plan, setPlan] = useState<PlanTier>('club');
  const [launching, setLaunching] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [user, setUser] = useState<{ sub: string; email: string; name: string } | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => setUser(d.user || null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (step !== 2) return;
    const ctrl = new AbortController();
    fetch(`/api/places/search?q=${encodeURIComponent(query)}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => setSuggestions(d.results || []))
      .catch(() => {});
    return () => ctrl.abort();
  }, [query, step]);

  const selectPlace = (p: PlaceSuggestion) => {
    setName(p.name);
    setLogoText(p.name.split(' ')[0].toUpperCase().slice(0, 14));
    setCategory(p.category);
    setAddress(p.address);
    setLat(p.lat);
    setLng(p.lng);
    setWalkByMessage(`You're right near ${p.name} — tap in for a stamp!`);
    setStep(3);
  };

  const handleLaunch = async () => {
    setLaunching(true);
    try {
      const res = await fetch('/api/shops', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          logoText,
          category,
          address,
          lat,
          lng,
          cardBg,
          cardAccent,
          cardText,
          stampsRequired,
          rewardType,
          rewardTitle,
          walkByEnabled,
          walkByRadiusMeters,
          walkByMessage,
          nfcStandIncluded,
          plan,
        }),
      });
      const data = await res.json();
      if (data.shop) {
        onLaunched(data.shop);
      }
    } finally {
      setLaunching(false);
    }
  };

  const previewCard = {
    name,
    logoText,
    category,
    cardBg,
    cardAccent,
    cardText,
    stamps: Math.min(stampsRequired - 2, Math.max(2, Math.round(stampsRequired * 0.6))),
    stampsRequired,
    rewardTitle,
    memberName: 'Alex Mercer',
    serialNumber: 'WC-0001',
    address,
    walkByRadiusMeters,
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[radial-gradient(ellipse_at_top,#1B2921_0%,#0D120F_58%,#080B09_100%)]">
      {/* Ambient glowing orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-[#5A775B]/20 blur-[120px]" />
        <div className="absolute right-1/4 bottom-0 h-96 w-96 rounded-full bg-[#C89B5E]/15 blur-[130px]" />
      </div>

      {/* Minimal Top Bar */}
      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onSuccess={(u) => {
            setUser(u);
            setShowAuth(false);
          }}
        />
      )}
      <header className="relative z-20 mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <button
          onClick={() => setStep(0)}
          className="flex items-center gap-2.5 text-left transition hover:opacity-85"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-[#6D926F] shadow-[0_0_12px_#6D926F]" />
          <span className="text-base font-bold tracking-tight text-white">WalletClub</span>
          <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] font-medium text-white/60">
            3D Studio
          </span>
        </button>

        <div className="flex items-center gap-3">
          {step > 0 && (
            <div className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70 sm:flex">
              <span>Step {step} of 5</span>
              <span className="text-white/30">·</span>
              <span className="text-[#8FC092]">Takes 3 minutes</span>
            </div>
          )}
          {existingShops.length > 0 && (
            <button
              onClick={() => onOpenExisting(existingShops[0].slug)}
              className="rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-semibold text-white/90 transition hover:bg-white/15"
            >
              Demo Dashboard ({existingShops[0].name})
            </button>
          )}
          {user ? (
            <button
              onClick={async () => {
                await fetch('/api/auth/logout', { method: 'POST' });
                setUser(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 hover:bg-white/10"
              title="Sign out"
            >
              <User className="h-3.5 w-3.5 text-[#8FC092]" />
              <span>{user.name.split(' ')[0]}</span>
              <LogOut className="h-3 w-3 opacity-60" />
            </button>
          ) : (
            <button
              onClick={() => setShowAuth(true)}
              className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-white/80 transition hover:bg-white/12 hover:text-white"
            >
              Sign in
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex min-h-[calc(100vh-76px)] max-w-6xl items-center px-5 pb-8">
        {/* STEP 0: GATE */}
        {step === 0 && (
          <div className="grid w-full items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#6D926F]/30 bg-[#6D926F]/10 px-3 py-1 text-xs font-semibold text-[#98C89B]">
                <Sparkles className="h-3.5 w-3.5" />
                Apple Wallet & Google Wallet Passes
              </div>
              <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl leading-[1.08]">
                Who are you building a loyalty card for?
              </h1>
              <p className="mt-4 text-base text-white/65 leading-relaxed">
                Launch a 3D digital stamp card that lives in your customers&apos; phone wallet and
                pings their Lock Screen when they walk nearby.
              </p>

              <div className="mt-8 space-y-3">
                <button
                  onClick={() => {
                    setAudience('owner');
                    setStep(1);
                  }}
                  className="group flex w-full items-center justify-between rounded-2xl border border-white/12 bg-white/8 p-4 text-left backdrop-blur-xl transition hover:border-[#6D926F]/60 hover:bg-white/12"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#5A775B] text-white shadow-lg">
                      <Store className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-base font-bold text-white">My business</div>
                      <div className="text-xs text-white/60">
                        Design my card, geofence alerts &amp; NFC stand
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-white/50 transition group-hover:translate-x-1 group-hover:text-white" />
                </button>

                <button
                  onClick={() => {
                    setAudience('referral');
                    setStep(1);
                  }}
                  className="group flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4 text-left backdrop-blur-xl transition hover:border-white/30 hover:bg-white/10"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white">
                      <Send className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-base font-bold text-white">A business I know</div>
                      <div className="text-xs text-white/60">
                        Build a live 3D mockup to send to a shop owner
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-white/50 transition group-hover:translate-x-1 group-hover:text-white" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="relative">
                <ThreeWalletCard mode="stack" height={410} />
                <div className="pointer-events-none text-center text-xs text-white/45">
                  Move cursor or drag to tilt the 3D wallet stack
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 1: HERO */}
        {step === 1 && (
          <div className="glass-panel mx-auto grid w-full max-w-5xl items-center gap-6 rounded-3xl p-6 sm:p-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <ThreeWalletCard mode="single" card={previewCard} height={375} />
              <p className="text-center text-xs text-white/45">
                Interactive 3D Pass · Drag to spin 360°
              </p>
            </div>
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/80">
                {audience === 'referral' ? 'Mockup Mode · Shareable' : '14-day free trial'}
              </span>
              <h1 className="mt-4 text-4xl font-bold tracking-tight text-white sm:text-5xl leading-[1.08]">
                Build your digital wallet card{' '}
                <span className="relative inline-block">
                  free.
                  <svg
                    viewBox="0 0 120 14"
                    className="absolute -bottom-2 left-0 w-full text-[#C84B3C]"
                    fill="none"
                  >
                    <path
                      d="M2 7C34 2 84 2 118 6"
                      stroke="currentColor"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    <path
                      d="M8 12C42 8 88 8 112 11"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>

              <div className="mt-6 flex items-center gap-2.5 text-sm font-medium text-white/80">
                <Smartphone className="h-4 w-4 text-[#8FC092]" />
                <span>Licensed format for Apple Wallet &amp; Google Wallet</span>
              </div>

              <p className="mt-3 text-base text-white/65 leading-relaxed">
                A stamp card your customers add to their phone in one tap. No app, no paper—with
                automatic <strong className="text-white">walk-by Lock Screen alerts</strong> when
                they pass your store.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#5A775B] px-7 py-3.5 text-base font-bold text-white shadow-lg shadow-[#5A775B]/30 transition hover:bg-[#4E6B51]"
                >
                  Build my card
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setStep(0)}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-3 text-sm font-medium text-white/65 transition hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: FIND YOUR SHOP */}
        {step === 2 && (
          <div className="glass-panel mx-auto w-full max-w-2xl rounded-3xl p-6 sm:p-10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold tracking-widest text-[#8FC092] uppercase">
                Step 2 of 5
              </span>
              <button
                onClick={() => setManualMode((v) => !v)}
                className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/80 transition hover:bg-white/10"
              >
                {manualMode ? 'Search directory instead' : "Don't see it? Enter manually"}
              </button>
            </div>

            <h2 className="mt-3 text-3xl font-bold text-white">Find your shop</h2>
            <p className="mt-1.5 text-sm text-white/60">
              {manualMode
                ? 'Enter your shop details and GPS address for walk-by geofencing.'
                : 'Type the name. We pull your address & GPS coordinates for walk-by notifications.'}
            </p>

            {!manualMode ? (
              <div className="mt-6">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-white/45" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Start typing your shop's name (e.g. Ember, Barbers, Matcha...)"
                    className="w-full rounded-2xl border border-white/15 bg-black/30 py-4 pr-4 pl-12 text-base text-white placeholder-white/40 outline-none focus:border-[#6D926F]"
                  />
                </div>

                <div className="mt-4 space-y-2">
                  {suggestions.map((place) => (
                    <button
                      key={place.name}
                      onClick={() => selectPlace(place)}
                      className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-left transition hover:border-[#6D926F]/60 hover:bg-white/10"
                    >
                      <div>
                        <div className="font-semibold text-white">{place.name}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-white/55">
                          <MapPin className="h-3.5 w-3.5 text-[#8FC092]" />
                          <span>{place.address}</span>
                          <span className="text-white/25">·</span>
                          <span>{place.category}</span>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-white/45" />
                    </button>
                  ))}
                  {suggestions.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-white/15 p-5 text-center text-sm text-white/60">
                      No exact match for &ldquo;{query}&rdquo; —{' '}
                      <button
                        onClick={() => {
                          setName(query || 'My Local Shop');
                          setLogoText((query || 'SHOP').split(' ')[0].toUpperCase().slice(0, 14));
                          setManualMode(true);
                        }}
                        className="font-semibold text-[#8FC092] underline"
                      >
                        create it manually
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <div>
                  <label className="text-xs font-semibold text-white/70">Shop name</label>
                  <input
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setLogoText(e.target.value.split(' ')[0].toUpperCase().slice(0, 14));
                      setWalkByMessage(
                        `You're right near ${e.target.value || 'our shop'} — pop in for a stamp!`
                      );
                    }}
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-[#6D926F]"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-white/70">Category</label>
                    <input
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-[#6D926F]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-white/70">Street Address</label>
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-[#6D926F]"
                    />
                  </div>
                </div>
                <button
                  onClick={() => setStep(3)}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#5A775B] py-3.5 text-base font-bold text-white transition hover:bg-[#4E6B51]"
                >
                  This is my shop
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
              <button
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 text-sm text-white/60 hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: LIVE 3D CARD DESIGNER */}
        {step === 3 && (
          <div className="glass-panel mx-auto grid w-full max-w-5xl items-center gap-8 rounded-3xl p-6 sm:p-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <ThreeWalletCard mode="single" card={previewCard} height={440} />
              <p className="text-center text-xs text-white/50">
                Drag to spin front &amp; back · Updates live as you edit
              </p>
            </div>

            <div className="space-y-5 lg:col-span-6">
              <div>
                <span className="text-xs font-bold tracking-widest text-[#8FC092] uppercase">
                  Step 3 of 5 · 3D Card Studio
                </span>
                <h2 className="mt-1 text-3xl font-bold text-white">Design your wallet card</h2>
              </div>

              <div>
                <label className="text-xs font-semibold text-white/70">Card Title / Brand</label>
                <input
                  value={logoText}
                  onChange={(e) => setLogoText(e.target.value)}
                  maxLength={18}
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-white outline-none focus:border-[#6D926F]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-white/70">Theme Palette</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((preset) => {
                    const active = cardBg === preset.bg && cardAccent === preset.accent;
                    return (
                      <button
                        key={preset.name}
                        onClick={() => {
                          setCardBg(preset.bg);
                          setCardAccent(preset.accent);
                          setCardText(preset.text);
                        }}
                        className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                          active
                            ? 'border-white bg-white/15 text-white'
                            : 'border-white/15 bg-white/5 text-white/70 hover:bg-white/10'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/30"
                          style={{ background: preset.accent }}
                        />
                        {preset.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-white/70">
                    Stamps needed ({stampsRequired})
                  </label>
                  <input
                    type="range"
                    min={4}
                    max={12}
                    value={stampsRequired}
                    onChange={(e) => setStampsRequired(Number(e.target.value))}
                    className="mt-3 w-full accent-[#6D926F]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-white/70">Reward Type</label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {(['item', 'discount'] as RewardType[]).map((rt) => (
                      <button
                        key={rt}
                        onClick={() => {
                          setRewardType(rt);
                          setRewardTitle(
                            rt === 'item'
                              ? 'Free item on the house'
                              : '$15 off your next visit'
                          );
                        }}
                        className={`rounded-xl border py-2 text-xs font-semibold capitalize transition ${
                          rewardType === rt
                            ? 'border-[#6D926F] bg-[#5A775B]/30 text-white'
                            : 'border-white/10 bg-white/5 text-white/65'
                        }`}
                      >
                        {rt === 'item' ? 'Free Item' : '$ Discount'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-white/70">Reward Description</label>
                <input
                  value={rewardTitle}
                  onChange={(e) => setRewardTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-white outline-none focus:border-[#6D926F]"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 text-sm text-white/60 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#5A775B] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#4E6B51]"
                >
                  Configure Walk-By &amp; NFC
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: 3D WALK-BY GEOFENCE + 3D NFC STAND */}
        {step === 4 && (
          <div className="glass-panel mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-10">
            <span className="text-xs font-bold tracking-widest text-[#8FC092] uppercase">
              Step 4 of 5 · Proximity &amp; Counter Hardware
            </span>
            <h2 className="mt-1 text-3xl font-bold text-white">
              Ping customers when they walk nearby
            </h2>
            <p className="mt-1.5 text-sm text-white/65">
              We embed your shop&apos;s GPS coordinates ({lat.toFixed(4)}, {lng.toFixed(4)}) into
              every Apple &amp; Google Wallet pass. Watch the live 3D geofence simulation below.
            </p>

            <div className="mt-6 grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <ThreeWalkByScene
                  shopName={name}
                  radiusMeters={walkByRadiusMeters}
                  message={walkByMessage}
                  height={310}
                />

                <div className="grid gap-4 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-white/80">
                      <span>Geofence Radius</span>
                      <span className="text-[#8FC092]">{walkByRadiusMeters}m</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={250}
                      step={25}
                      value={walkByRadiusMeters}
                      onChange={(e) => setWalkByRadiusMeters(Number(e.target.value))}
                      className="mt-2.5 w-full accent-[#6D926F]"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-white/80">Walk-By Alerts</div>
                      <div className="text-[11px] text-white/50">Lock screen nearby banner</div>
                    </div>
                    <button
                      onClick={() => setWalkByEnabled((v) => !v)}
                      className={`h-7 w-12 rounded-full p-1 transition ${
                        walkByEnabled ? 'bg-[#5A775B]' : 'bg-white/15'
                      }`}
                    >
                      <div
                        className={`h-5 w-5 rounded-full bg-white transition ${
                          walkByEnabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-white/75">
                      Lock Screen Message (`relevantText`)
                    </label>
                    <input
                      value={walkByMessage}
                      onChange={(e) => setWalkByMessage(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#6D926F]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-black/25 p-5 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4A05A]">
                      <Radio className="h-3.5 w-3.5" />
                      Counter NFC Tap Stand
                    </span>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white">
                      $49 CAD · Free ship
                    </span>
                  </div>
                  <ThreeNfcStandScene accentHex={cardAccent} height={240} />
                  <p className="text-xs text-white/60 leading-relaxed">
                    Customers tap their phone on your counter stand to join in 1 tap—no app store,
                    no typing URLs.
                  </p>
                </div>

                <button
                  onClick={() => setNfcStandIncluded((v) => !v)}
                  className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold transition ${
                    nfcStandIncluded
                      ? 'border-[#6D926F] bg-[#5A775B]/30 text-white'
                      : 'border-white/15 bg-white/5 text-white/70'
                  }`}
                >
                  {nfcStandIncluded && <Check className="h-4 w-4 text-[#8FC092]" />}
                  {nfcStandIncluded ? 'NFC Stand Added' : 'Add NFC Tap Stand'}
                </button>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-5">
              <button
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 text-sm text-white/60 hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                onClick={() => setStep(5)}
                className="inline-flex items-center gap-2 rounded-full bg-[#5A775B] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#4E6B51]"
              >
                Review &amp; Launch
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: PLAN & LAUNCH */}
        {step === 5 && (
          <div className="glass-panel mx-auto grid w-full max-w-5xl items-center gap-8 rounded-3xl p-6 sm:p-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <ThreeWalletCard mode="single" card={previewCard} height={400} autoSpin />
            </div>

            <div className="space-y-5 lg:col-span-7">
              <div>
                <span className="text-xs font-bold tracking-widest text-[#8FC092] uppercase">
                  Step 5 of 5 · 14-Day Free Trial
                </span>
                <h2 className="mt-1 text-3xl font-bold text-white">Launch {name}&apos;s Club</h2>
                <p className="mt-1 text-sm text-white/60">
                  Instant live customer join page, staff QR scanner, and Apple/Google Wallet pass
                  engine.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  onClick={() => setPlan('starter')}
                  className={`rounded-2xl border p-4 text-left transition ${
                    plan === 'starter'
                      ? 'border-[#6D926F] bg-[#5A775B]/20'
                      : 'border-white/12 bg-white/5 hover:bg-white/8'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">Starter</span>
                    <span className="text-lg font-bold text-white">$20/mo</span>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-xs text-white/70">
                    <li>• Apple &amp; Google Wallet stamp card</li>
                    <li>• Unlimited customers &amp; stamps</li>
                    <li>• Web-based staff QR scanner</li>
                  </ul>
                </button>

                <button
                  onClick={() => setPlan('club')}
                  className={`rounded-2xl border p-4 text-left transition ${
                    plan === 'club'
                      ? 'border-[#6D926F] bg-[#5A775B]/25 shadow-lg shadow-[#5A775B]/20'
                      : 'border-white/12 bg-white/5 hover:bg-white/8'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">Club</span>
                    <span className="text-lg font-bold text-[#98C89B]">$42/mo</span>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-xs text-white/75">
                    <li>• Everything in Starter</li>
                    <li>• Walk-by geofence Lock Screen alerts</li>
                    <li>• Promo pushes &amp; comeback nudges</li>
                  </ul>
                </button>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/25 p-4 text-xs text-white/70">
                <div className="flex justify-between">
                  <span>14-day free trial ({plan === 'club' ? 'Club' : 'Starter'})</span>
                  <span className="font-semibold text-white">$0.00 today</span>
                </div>
                {nfcStandIncluded && (
                  <div className="mt-1.5 flex justify-between">
                    <span>NFC Counter Tap Stand (free shipping)</span>
                    <span className="font-semibold text-white">$49 CAD</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-1.5 text-sm text-white/60 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  disabled={launching}
                  onClick={handleLaunch}
                  className="inline-flex items-center gap-2 rounded-full bg-[#5A775B] px-7 py-3.5 text-base font-bold text-white shadow-xl shadow-[#5A775B]/30 transition hover:bg-[#4E6B51] disabled:opacity-50"
                >
                  {launching ? 'Creating club...' : 'Launch my club'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
