import { useEffect, useState } from 'react';
import { OnboardingWizard } from './components/OnboardingWizard';
import { MerchantDashboard } from './components/MerchantDashboard';
import { CustomerJoinPage } from './components/CustomerJoinPage';
import type { Shop } from './types';

type Route =
  | { view: 'wizard' }
  | { view: 'dashboard'; slug: string }
  | { view: 'join'; slug: string };

function parseHash(): Route {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith('dashboard/')) {
    return { view: 'dashboard', slug: hash.slice('dashboard/'.length) };
  }
  if (hash.startsWith('join/')) {
    return { view: 'join', slug: hash.slice('join/'.length) };
  }
  return { view: 'wizard' };
}

export function App() {
  const [route, setRoute] = useState<Route>(parseHash);
  const [shops, setShops] = useState<Shop[]>([]);

  useEffect(() => {
    fetch('/api/shops')
      .then((r) => r.json())
      .then((d) => setShops(d.shops || []))
      .catch(() => {});

    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (next: Route) => {
    if (next.view === 'wizard') window.location.hash = '';
    if (next.view === 'dashboard') window.location.hash = `dashboard/${next.slug}`;
    if (next.view === 'join') window.location.hash = `join/${next.slug}`;
    setRoute(next);
  };

  if (route.view === 'dashboard') {
    return (
      <MerchantDashboard
        slug={route.slug}
        onOpenJoin={(slug) => navigate({ view: 'join', slug })}
        onCreateNew={() => navigate({ view: 'wizard' })}
      />
    );
  }

  if (route.view === 'join') {
    return (
      <CustomerJoinPage
        slug={route.slug}
        onBack={() => navigate({ view: 'dashboard', slug: route.slug })}
      />
    );
  }

  return (
    <OnboardingWizard
      existingShops={shops}
      onLaunched={(shop) => {
        setShops((prev) => [shop, ...prev]);
        navigate({ view: 'dashboard', slug: shop.slug });
      }}
      onOpenExisting={(slug) => navigate({ view: 'dashboard', slug })}
    />
  );
}

export default App;
