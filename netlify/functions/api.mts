import fs from 'node:fs';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { buildApplePassJson, buildGoogleWalletPayload, getWalletSigningStatus } from '../../server/walletEngine.ts';
import type { Database, MemberPass, Shop } from '../../server/types.ts';

const DB_PATH = '/tmp/walletclub-db.json';

const DEMO_PLACES = [
  { name: 'Ember Coffee Bar', category: 'Coffee & Roastery', address: '412 Queen St W, Toronto, ON', lat: 43.6487, lng: -79.3974 },
  { name: 'Lakeshore Barbers', category: 'Barbershop', address: '2910 Lake Shore Blvd W, Etobicoke, ON', lat: 43.6009, lng: -79.5063 },
  { name: 'Half&Half Supply', category: 'Bakery & Espresso', address: '892 Dundas St W, Toronto, ON', lat: 43.6508, lng: -79.4119 },
  { name: 'SHAX Vintage', category: 'Curated Apparel', address: '188 Ossington Ave, Toronto, ON', lat: 43.6476, lng: -79.4201 },
  { name: 'Corner Fuel & Go', category: 'Car Wash & Fuel', address: '1420 Bloor St W, Toronto, ON', lat: 43.6561, lng: -79.4481 },
  { name: 'Matcha Haus Studio', category: 'Matcha & Tea Bar', address: '745 King St W, Toronto, ON', lat: 43.6442, lng: -79.4046 },
  { name: 'Velvet Gelato Co.', category: 'Dessert & Gelato', address: '518 College St, Toronto, ON', lat: 43.6558, lng: -79.4105 },
];

function getInitialDb(): Database {
  const now = Date.now();
  return {
    shops: [
      {
        id: 'shop_ember',
        slug: 'ember-coffee',
        name: 'Ember Coffee Bar',
        category: 'Coffee & Roastery',
        address: '412 Queen St W, Toronto, ON',
        lat: 43.6487,
        lng: -79.3974,
        logoText: 'EMBER',
        cardBg: '#161B18',
        cardAccent: '#C89B5E',
        cardText: '#F6F3EC',
        stampIcon: 'coffee',
        stampsRequired: 8,
        rewardType: 'item',
        rewardTitle: 'Free specialty espresso or pour-over',
        walkByEnabled: true,
        walkByRadiusMeters: 100,
        walkByMessage: "You're right near Ember Coffee Bar — pop in for a fresh pour!",
        nfcStandIncluded: true,
        plan: 'club',
        createdAt: new Date(now - 86400000 * 12).toISOString(),
      },
      {
        id: 'shop_shax',
        slug: 'shax-vintage',
        name: 'SHAX Vintage',
        category: 'Curated Apparel',
        address: '188 Ossington Ave, Toronto, ON',
        lat: 43.6476,
        lng: -79.4201,
        logoText: 'SHAX',
        cardBg: '#131316',
        cardAccent: '#5A775B',
        cardText: '#F4F5F3',
        stampIcon: 'bag',
        stampsRequired: 10,
        rewardType: 'discount',
        rewardTitle: '$20 off your next vintage find',
        walkByEnabled: true,
        walkByRadiusMeters: 100,
        walkByMessage: 'New 90s rack just dropped at SHAX Vintage — 7 visits to $20 off!',
        nfcStandIncluded: true,
        plan: 'club',
        createdAt: new Date(now - 86400000 * 6).toISOString(),
      },
    ],
    members: [
      {
        id: 'mem_001',
        shopId: 'shop_ember',
        serialNumber: 'WC-1042',
        authToken: crypto.randomBytes(16).toString('hex'),
        customerName: 'Maya Lin',
        customerEmail: 'maya@example.com',
        stamps: 6,
        rewardsEarned: 1,
        rewardsRedeemed: 1,
        lastStampAt: new Date(now - 3600000 * 5).toISOString(),
        appleDeviceTokens: [],
        createdAt: new Date(now - 86400000 * 9).toISOString(),
        updatedAt: new Date(now - 3600000 * 5).toISOString(),
      },
      {
        id: 'mem_002',
        shopId: 'shop_ember',
        serialNumber: 'WC-1043',
        authToken: crypto.randomBytes(16).toString('hex'),
        customerName: 'Jordan Patel',
        customerEmail: 'jordan@example.com',
        stamps: 8,
        rewardsEarned: 1,
        rewardsRedeemed: 0,
        lastStampAt: new Date(now - 3600000 * 2).toISOString(),
        appleDeviceTokens: [],
        createdAt: new Date(now - 86400000 * 5).toISOString(),
        updatedAt: new Date(now - 3600000 * 2).toISOString(),
      },
    ],
    events: [
      {
        id: 'evt_1',
        shopId: 'shop_ember',
        memberId: 'mem_001',
        type: 'stamp',
        message: 'Maya Lin earned stamp 6 of 8',
        createdAt: new Date(now - 3600000 * 5).toISOString(),
      },
      {
        id: 'evt_2',
        shopId: 'shop_ember',
        memberId: 'mem_002',
        type: 'stamp',
        message: 'Jordan Patel reached 8 of 8 — reward unlocked!',
        createdAt: new Date(now - 3600000 * 2).toISOString(),
      },
    ],
  };
}

function readDb(): Database {
  try {
    if (fs.existsSync(DB_PATH)) {
      return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8')) as Database;
    }
  } catch {
    // ignore
  }
  const initial = getInitialDb();
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(initial));
  } catch {
    // ignore
  }
  return initial;
}

function writeDb(db: Database) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(db));
  } catch {
    // ignore
  }
}

function uid(prefix: string) {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || 'my-club'
  );
}

export default async (req: Request) => {
  const url = new URL(req.url);
  const pathname = url.pathname;
  const method = req.method.toUpperCase();
  const origin = url.origin;

  if (method === 'GET' && pathname === '/api/config') {
    return Response.json({
      trialDays: 14,
      currency: 'CAD',
      plans: {
        starter: { name: 'Starter', priceCents: 2000, interval: 'month' },
        club: { name: 'Club', priceCents: 4200, interval: 'month' },
      },
      nfcStandPriceCents: 4900,
      walletSigning: getWalletSigningStatus(),
    });
  }

  if (method === 'GET' && pathname === '/api/places/search') {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const results = !q
      ? DEMO_PLACES.slice(0, 5)
      : DEMO_PLACES.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.address.toLowerCase().includes(q)
        );
    return Response.json({ results });
  }

  if (method === 'GET' && pathname === '/api/shops') {
    const db = readDb();
    return Response.json({ shops: db.shops });
  }

  if (method === 'POST' && pathname === '/api/shops') {
    const db = readDb();
    const body = (await req.json()) as Partial<Shop>;
    const name = (body.name || '').trim();
    if (!name) return Response.json({ error: 'Shop name is required' }, { status: 400 });

    let slug = slugify(name);
    if (db.shops.some((s) => s.slug === slug)) {
      slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const shop: Shop = {
      id: uid('shop'),
      slug,
      name,
      category: body.category || 'Local Shop',
      address: body.address || '100 Main St, Toronto, ON',
      lat: typeof body.lat === 'number' ? body.lat : 43.6532,
      lng: typeof body.lng === 'number' ? body.lng : -79.3832,
      logoText: (body.logoText || name).slice(0, 18),
      cardBg: body.cardBg || '#161B18',
      cardAccent: body.cardAccent || '#5A775B',
      cardText: body.cardText || '#F6F3EC',
      stampIcon: body.stampIcon || 'coffee',
      stampsRequired: Math.min(12, Math.max(4, Number(body.stampsRequired || 8))),
      rewardType: body.rewardType || 'item',
      rewardTitle: body.rewardTitle || 'Free reward on the house',
      walkByEnabled: body.walkByEnabled !== false,
      walkByRadiusMeters: Number(body.walkByRadiusMeters || 100),
      walkByMessage: body.walkByMessage || `You're right near ${name} — tap in for a stamp!`,
      nfcStandIncluded: Boolean(body.nfcStandIncluded),
      plan: body.plan || 'club',
      createdAt: new Date().toISOString(),
    };

    db.shops.push(shop);
    db.events.unshift({
      id: uid('evt'),
      shopId: shop.id,
      type: 'join',
      message: `${shop.name} launched their digital wallet club`,
      createdAt: new Date().toISOString(),
    });
    writeDb(db);
    return Response.json({ shop }, { status: 201 });
  }

  const shopMatch = pathname.match(/^\/api\/shops\/([^/]+)$/);
  if (shopMatch && method === 'GET') {
    const db = readDb();
    const shop = db.shops.find((s) => s.slug === shopMatch[1]);
    if (!shop) return Response.json({ error: 'Shop not found' }, { status: 404 });
    const members = db.members.filter((m) => m.shopId === shop.id);
    const events = db.events
      .filter((e) => e.shopId === shop.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 30);
    return Response.json({ shop, members, events });
  }

  const membersMatch = pathname.match(/^\/api\/shops\/([^/]+)\/members$/);
  if (membersMatch && method === 'POST') {
    const db = readDb();
    const shop = db.shops.find((s) => s.slug === membersMatch[1]);
    if (!shop) return Response.json({ error: 'Shop not found' }, { status: 404 });
    const body = (await req.json()) as Record<string, string>;
    const customerName = String(body.customerName || '').trim();
    const customerEmail = String(body.customerEmail || '').trim();
    if (!customerName || !customerEmail) {
      return Response.json({ error: 'Name and email are required' }, { status: 400 });
    }
    const serialNumber = `WC-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date().toISOString();
    const member: MemberPass = {
      id: uid('mem'),
      shopId: shop.id,
      serialNumber,
      authToken: crypto.randomBytes(16).toString('hex'),
      customerName,
      customerEmail,
      stamps: 1,
      rewardsEarned: 0,
      rewardsRedeemed: 0,
      lastStampAt: now,
      appleDeviceTokens: [],
      createdAt: now,
      updatedAt: now,
    };
    db.members.push(member);
    db.events.unshift({
      id: uid('evt'),
      shopId: shop.id,
      memberId: member.id,
      type: 'join',
      message: `${customerName} joined & added wallet card (${serialNumber})`,
      createdAt: now,
    });
    writeDb(db);
    const qrDataUrl = await QRCode.toDataURL(member.serialNumber, {
      width: 240,
      margin: 1,
      color: { dark: '#111613', light: '#FFFFFF' },
    });
    return Response.json({ member, qrDataUrl }, { status: 201 });
  }

  const stampMatch = pathname.match(/^\/api\/shops\/([^/]+)\/stamp$/);
  if (stampMatch && method === 'POST') {
    const db = readDb();
    const shop = db.shops.find((s) => s.slug === stampMatch[1]);
    if (!shop) return Response.json({ error: 'Shop not found' }, { status: 404 });
    const body = (await req.json()) as Record<string, string>;
    const code = String(body.code || '').trim().toUpperCase();
    const member = db.members.find(
      (m) => m.shopId === shop.id && (m.serialNumber.toUpperCase() === code || m.id === body.memberId)
    );
    if (!member) return Response.json({ error: 'Member card not found' }, { status: 404 });

    const now = new Date().toISOString();
    member.stamps = Math.min(shop.stampsRequired, member.stamps + 1);
    if (member.stamps === shop.stampsRequired) member.rewardsEarned += 1;
    member.lastStampAt = now;
    member.updatedAt = now;
    db.events.unshift({
      id: uid('evt'),
      shopId: shop.id,
      memberId: member.id,
      type: 'stamp',
      message:
        member.stamps === shop.stampsRequired
          ? `${member.customerName} (${member.serialNumber}) hit ${member.stamps}/${shop.stampsRequired} — Reward unlocked!`
          : `${member.customerName} (${member.serialNumber}) stamped → ${member.stamps}/${shop.stampsRequired}`,
      createdAt: now,
    });
    writeDb(db);
    return Response.json({ member, pushDispatched: true });
  }

  const redeemMatch = pathname.match(/^\/api\/shops\/([^/]+)\/redeem$/);
  if (redeemMatch && method === 'POST') {
    const db = readDb();
    const shop = db.shops.find((s) => s.slug === redeemMatch[1]);
    if (!shop) return Response.json({ error: 'Shop not found' }, { status: 404 });
    const body = (await req.json()) as Record<string, string>;
    const code = String(body.code || '').trim().toUpperCase();
    const member = db.members.find(
      (m) => m.shopId === shop.id && (m.serialNumber.toUpperCase() === code || m.id === body.memberId)
    );
    if (!member) return Response.json({ error: 'Member card not found' }, { status: 404 });
    if (member.stamps < shop.stampsRequired) {
      return Response.json({ error: 'Not enough stamps to redeem yet' }, { status: 400 });
    }
    const now = new Date().toISOString();
    member.stamps = 0;
    member.rewardsRedeemed += 1;
    member.updatedAt = now;
    db.events.unshift({
      id: uid('evt'),
      shopId: shop.id,
      memberId: member.id,
      type: 'redeem',
      message: `${member.customerName} redeemed "${shop.rewardTitle}" — card reset to 0/${shop.stampsRequired}`,
      createdAt: now,
    });
    writeDb(db);
    return Response.json({ member });
  }

  const notifyMatch = pathname.match(/^\/api\/shops\/([^/]+)\/notify$/);
  if (notifyMatch && method === 'POST') {
    const db = readDb();
    const shop = db.shops.find((s) => s.slug === notifyMatch[1]);
    if (!shop) return Response.json({ error: 'Shop not found' }, { status: 404 });
    const body = (await req.json()) as Record<string, string>;
    const kind = body.kind === 'walkby' ? 'walkby_sim' : 'promo_push';
    const message = String(body.message || shop.walkByMessage).trim();
    const now = new Date().toISOString();
    const members = db.members.filter((m) => m.shopId === shop.id);
    for (const m of members) {
      m.lastPromoMessage = message;
      m.updatedAt = now;
    }
    db.events.unshift({
      id: uid('evt'),
      shopId: shop.id,
      type: kind,
      message:
        kind === 'walkby_sim'
          ? `Walk-by geofence (${shop.walkByRadiusMeters}m) triggered: "${message}"`
          : `Promo pushed to ${members.length} wallet pass${members.length === 1 ? '' : 'es'}: "${message}"`,
      createdAt: now,
    });
    writeDb(db);
    return Response.json({ deliveredTo: members.length, message });
  }

  const passMatch = pathname.match(/^\/api\/passes\/([^/]+)$/);
  if (passMatch && method === 'GET') {
    const db = readDb();
    const member = db.members.find((m) => m.id === passMatch[1]);
    if (!member) return Response.json({ error: 'Member not found' }, { status: 404 });
    const shop = db.shops.find((s) => s.id === member.shopId);
    if (!shop) return Response.json({ error: 'Shop not found' }, { status: 404 });
    const applePassJson = buildApplePassJson(shop, member, origin);
    const googleWallet = buildGoogleWalletPayload(shop, member);
    const qrDataUrl = await QRCode.toDataURL(member.serialNumber, {
      width: 240,
      margin: 1,
      color: { dark: '#111613', light: '#FFFFFF' },
    });
    return Response.json({
      shop,
      member,
      qrDataUrl,
      signing: getWalletSigningStatus(),
      applePassJson,
      googleWallet,
    });
  }

  return Response.json({ error: 'Not found' }, { status: 404 });
};

export const config = {
  path: '/api/*',
};
