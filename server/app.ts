import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { readDb, writeDb, slugify, uid } from './store.ts';
import {
  buildApplePassJson,
  buildGoogleWalletPayload,
  getWalletSigningStatus,
} from './walletEngine.ts';
import type { Shop, MemberPass } from './types.ts';

const DEMO_PLACES = [
  {
    name: 'Ember Coffee Bar',
    category: 'Coffee & Roastery',
    address: '412 Queen St W, Toronto, ON',
    lat: 43.6487,
    lng: -79.3974,
  },
  {
    name: 'Lakeshore Barbers',
    category: 'Barbershop',
    address: '2910 Lake Shore Blvd W, Etobicoke, ON',
    lat: 43.6009,
    lng: -79.5063,
  },
  {
    name: 'Half&Half Supply',
    category: 'Bakery & Espresso',
    address: '892 Dundas St W, Toronto, ON',
    lat: 43.6508,
    lng: -79.4119,
  },
  {
    name: 'SHAX Vintage',
    category: 'Curated Apparel',
    address: '188 Ossington Ave, Toronto, ON',
    lat: 43.6476,
    lng: -79.4201,
  },
  {
    name: 'Corner Fuel & Go',
    category: 'Car Wash & Fuel',
    address: '1420 Bloor St W, Toronto, ON',
    lat: 43.6561,
    lng: -79.4481,
  },
  {
    name: 'Matcha Haus Studio',
    category: 'Matcha & Tea Bar',
    address: '745 King St W, Toronto, ON',
    lat: 43.6442,
    lng: -79.4046,
  },
  {
    name: 'Velvet Gelato Co.',
    category: 'Dessert & Gelato',
    address: '518 College St, Toronto, ON',
    lat: 43.6558,
    lng: -79.4105,
  },
];

export function createApiApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/config', (_req, res) => {
    res.json({
      trialDays: 14,
      currency: 'CAD',
      plans: {
        starter: { name: 'Starter', priceCents: 2000, interval: 'month' },
        club: { name: 'Club', priceCents: 4200, interval: 'month' },
      },
      nfcStandPriceCents: 4900,
      walletSigning: getWalletSigningStatus(),
    });
  });

  app.get('/api/places/search', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    if (!q) {
      return res.json({ results: DEMO_PLACES.slice(0, 5) });
    }
    const matches = DEMO_PLACES.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q)
    );
    res.json({ results: matches });
  });

  app.get('/api/shops', (_req, res) => {
    const db = readDb();
    res.json({ shops: db.shops });
  });

  app.get('/api/shops/:slug', (req, res) => {
    const db = readDb();
    const shop = db.shops.find((s) => s.slug === req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });

    const members = db.members.filter((m) => m.shopId === shop.id);
    const events = db.events
      .filter((e) => e.shopId === shop.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 30);

    res.json({ shop, members, events });
  });

  app.post('/api/shops', (req, res) => {
    const db = readDb();
    const body = req.body as Partial<Shop>;
    const name = (body.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Shop name is required' });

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
      walkByMessage:
        body.walkByMessage || `You're right near ${name} — tap in for a stamp!`,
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

    res.status(201).json({ shop });
  });

  app.patch('/api/shops/:slug', (req, res) => {
    const db = readDb();
    const shop = db.shops.find((s) => s.slug === req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });

    const allowed: (keyof Shop)[] = [
      'walkByEnabled',
      'walkByRadiusMeters',
      'walkByMessage',
      'rewardTitle',
      'cardBg',
      'cardAccent',
      'cardText',
      'plan',
    ];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        // @ts-expect-error dynamic field assignment
        shop[key] = req.body[key];
      }
    }
    writeDb(db);
    res.json({ shop });
  });

  app.post('/api/shops/:slug/members', async (req, res) => {
    const db = readDb();
    const shop = db.shops.find((s) => s.slug === req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });

    const customerName = String(req.body.customerName || '').trim();
    const customerEmail = String(req.body.customerEmail || '').trim();
    if (!customerName || !customerEmail) {
      return res.status(400).json({ error: 'Name and email are required' });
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
      customerPhone: req.body.customerPhone ? String(req.body.customerPhone) : undefined,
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

    res.status(201).json({ member, qrDataUrl });
  });

  app.post('/api/shops/:slug/stamp', (req, res) => {
    const db = readDb();
    const shop = db.shops.find((s) => s.slug === req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });

    const code = String(req.body.code || '').trim().toUpperCase();
    const member = db.members.find(
      (m) =>
        m.shopId === shop.id &&
        (m.serialNumber.toUpperCase() === code || m.id === req.body.memberId)
    );
    if (!member) return res.status(404).json({ error: 'Member card not found' });

    const now = new Date().toISOString();
    member.stamps = Math.min(shop.stampsRequired, member.stamps + 1);
    if (member.stamps === shop.stampsRequired) {
      member.rewardsEarned += 1;
    }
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

    res.json({ member, pushDispatched: true });
  });

  app.post('/api/shops/:slug/redeem', (req, res) => {
    const db = readDb();
    const shop = db.shops.find((s) => s.slug === req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });

    const code = String(req.body.code || '').trim().toUpperCase();
    const member = db.members.find(
      (m) =>
        m.shopId === shop.id &&
        (m.serialNumber.toUpperCase() === code || m.id === req.body.memberId)
    );
    if (!member) return res.status(404).json({ error: 'Member card not found' });
    if (member.stamps < shop.stampsRequired) {
      return res.status(400).json({ error: 'Not enough stamps to redeem yet' });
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

    res.json({ member });
  });

  app.post('/api/shops/:slug/notify', (req, res) => {
    const db = readDb();
    const shop = db.shops.find((s) => s.slug === req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });

    const kind = req.body.kind === 'walkby' ? 'walkby_sim' : 'promo_push';
    const message = String(req.body.message || shop.walkByMessage).trim();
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

    res.json({ deliveredTo: members.length, message });
  });

  app.get('/api/passes/:memberId', async (req, res) => {
    const db = readDb();
    const member = db.members.find((m) => m.id === req.params.memberId);
    if (!member) return res.status(404).json({ error: 'Member not found' });
    const shop = db.shops.find((s) => s.id === member.shopId);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });

    const origin = `${req.protocol}://${req.get('host')}`;
    const applePassJson = buildApplePassJson(shop, member, origin);
    const googleWallet = buildGoogleWalletPayload(shop, member);
    const qrDataUrl = await QRCode.toDataURL(member.serialNumber, {
      width: 240,
      margin: 1,
      color: { dark: '#111613', light: '#FFFFFF' },
    });

    res.json({
      shop,
      member,
      qrDataUrl,
      signing: getWalletSigningStatus(),
      applePassJson,
      googleWallet,
    });
  });

  app.post('/api/apple/v1/devices/:deviceId/registrations/:passTypeId/:serial', (req, res) => {
    const db = readDb();
    const member = db.members.find((m) => m.serialNumber === req.params.serial);
    if (!member) return res.sendStatus(404);
    const pushToken = req.body?.pushToken;
    if (pushToken && !member.appleDeviceTokens.includes(pushToken)) {
      member.appleDeviceTokens.push(pushToken);
      writeDb(db);
    }
    res.sendStatus(201);
  });

  app.get('/api/apple/v1/devices/:deviceId/registrations/:passTypeId', (_req, res) => {
    const db = readDb();
    res.json({
      lastUpdated: new Date().toISOString(),
      serialNumbers: db.members.map((m) => m.serialNumber),
    });
  });

  app.get('/api/apple/v1/passes/:passTypeId/:serial', (req, res) => {
    const db = readDb();
    const member = db.members.find((m) => m.serialNumber === req.params.serial);
    if (!member) return res.sendStatus(404);
    const shop = db.shops.find((s) => s.id === member.shopId);
    if (!shop) return res.sendStatus(404);
    const origin = `${req.protocol}://${req.get('host')}`;
    res.json(buildApplePassJson(shop, member, origin));
  });

  app.delete('/api/apple/v1/devices/:deviceId/registrations/:passTypeId/:serial', (_req, res) => {
    res.sendStatus(200);
  });

  app.post('/api/apple/v1/log', (req, res) => {
    console.log('[Apple PassKit Log]', req.body);
    res.sendStatus(200);
  });

  return app;
}
