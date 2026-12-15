import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { loadDb, saveDb, slugify, uid } from './repository.ts';
import { searchPlaces } from './geocoder.ts';
import {
  clearSessionCookieHeader,
  createSessionToken,
  hashPassword,
  makeSessionCookieHeader,
  parseSessionFromRequest,
  verifyPassword,
} from './auth.ts';
import {
  buildApplePassJson,
  buildGoogleWalletPayload,
  getWalletSigningStatus,
} from './walletEngine.ts';
import { generatePkpassBuffer } from './passPackager.ts';
import type { MemberPass, Shop } from './types.ts';

async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

export async function handleApiRequest(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const pathname = url.pathname;
  const method = req.method.toUpperCase();
  const origin = url.origin;

  // --- CONFIG & INTEGRATIONS STATUS ---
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

  // --- AUTH ---
  if (method === 'GET' && pathname === '/api/auth/me') {
    const session = parseSessionFromRequest(req);
    return Response.json({ user: session });
  }

  if (method === 'POST' && pathname === '/api/auth/register') {
    const body = await readJson<{ name?: string; email?: string; password?: string }>(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!name || !email || password.length < 6) {
      return Response.json(
        { error: 'Name, valid email, and password (6+ chars) are required' },
        { status: 400 }
      );
    }
    const db = await loadDb();
    if (db.merchants.some((m) => m.email === email)) {
      return Response.json({ error: 'An account with this email already exists' }, { status: 409 });
    }
    const merchant = {
      id: uid('usr'),
      name,
      email,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    db.merchants.push(merchant);
    await saveDb(db);
    const token = createSessionToken(merchant.id, merchant.email, merchant.name);
    return Response.json(
      { user: { sub: merchant.id, email: merchant.email, name: merchant.name } },
      { status: 201, headers: { 'Set-Cookie': makeSessionCookieHeader(token) } }
    );
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    const body = await readJson<{ email?: string; password?: string }>(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const db = await loadDb();
    const merchant = db.merchants.find((m) => m.email === email);
    if (!merchant || !verifyPassword(password, merchant.passwordHash)) {
      return Response.json({ error: 'Invalid email or password' }, { status: 401 });
    }
    const token = createSessionToken(merchant.id, merchant.email, merchant.name);
    return Response.json(
      { user: { sub: merchant.id, email: merchant.email, name: merchant.name } },
      { headers: { 'Set-Cookie': makeSessionCookieHeader(token) } }
    );
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    return Response.json({ ok: true }, { headers: { 'Set-Cookie': clearSessionCookieHeader() } });
  }

  // --- WORLDWIDE PLACE SEARCH / GEOCODING ---
  if (method === 'GET' && pathname === '/api/places/search') {
    const q = url.searchParams.get('q') || '';
    const results = await searchPlaces(q);
    return Response.json({ results });
  }

  // --- SHOPS ---
  if (method === 'GET' && pathname === '/api/shops') {
    const db = await loadDb();
    return Response.json({ shops: db.shops });
  }

  if (method === 'POST' && pathname === '/api/shops') {
    const db = await loadDb();
    const session = parseSessionFromRequest(req);
    const body = await readJson<Partial<Shop>>(req);
    const name = (body.name || '').trim();
    if (!name) return Response.json({ error: 'Shop name is required' }, { status: 400 });

    let slug = slugify(name);
    if (db.shops.some((s) => s.slug === slug)) {
      slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const shop: Shop = {
      id: uid('shop'),
      ownerId: session?.sub,
      slug,
      name,
      category: body.category || 'Local Shop',
      address: body.address || '100 Main St, Toronto, ON',
      lat: typeof body.lat === 'number' && !Number.isNaN(body.lat) ? body.lat : 43.6532,
      lng: typeof body.lng === 'number' && !Number.isNaN(body.lng) ? body.lng : -79.3832,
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
    await saveDb(db);
    return Response.json({ shop }, { status: 201 });
  }

  const shopMatch = pathname.match(/^\/api\/shops\/([^/]+)$/);
  if (shopMatch && method === 'GET') {
    const db = await loadDb();
    const shop = db.shops.find((s) => s.slug === shopMatch[1]);
    if (!shop) return Response.json({ error: 'Shop not found' }, { status: 404 });
    const members = db.members.filter((m) => m.shopId === shop.id);
    const events = db.events
      .filter((e) => e.shopId === shop.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 30);
    return Response.json({ shop, members, events, signing: getWalletSigningStatus() });
  }

  if (shopMatch && method === 'PATCH') {
    const db = await loadDb();
    const shop = db.shops.find((s) => s.slug === shopMatch[1]);
    if (!shop) return Response.json({ error: 'Shop not found' }, { status: 404 });
    const body = await readJson<Partial<Shop>>(req);
    const allowed: (keyof Shop)[] = [
      'name',
      'logoText',
      'address',
      'lat',
      'lng',
      'walkByEnabled',
      'walkByRadiusMeters',
      'walkByMessage',
      'rewardTitle',
      'stampsRequired',
      'cardBg',
      'cardAccent',
      'cardText',
      'plan',
    ];
    for (const key of allowed) {
      if (body[key] !== undefined) {
        // @ts-expect-error dynamic field assignment
        shop[key] = body[key];
      }
    }
    await saveDb(db);
    return Response.json({ shop });
  }

  // --- MEMBERS & STAMPING ---
  const membersMatch = pathname.match(/^\/api\/shops\/([^/]+)\/members$/);
  if (membersMatch && method === 'POST') {
    const db = await loadDb();
    const shop = db.shops.find((s) => s.slug === membersMatch[1]);
    if (!shop) return Response.json({ error: 'Shop not found' }, { status: 404 });

    const body = await readJson<Record<string, string>>(req);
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
      customerPhone: body.customerPhone ? String(body.customerPhone) : undefined,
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
    await saveDb(db);

    const qrDataUrl = await QRCode.toDataURL(member.serialNumber, {
      width: 240,
      margin: 1,
      color: { dark: '#111613', light: '#FFFFFF' },
    });
    return Response.json({ member, qrDataUrl }, { status: 201 });
  }

  const stampMatch = pathname.match(/^\/api\/shops\/([^/]+)\/stamp$/);
  if (stampMatch && method === 'POST') {
    const db = await loadDb();
    const shop = db.shops.find((s) => s.slug === stampMatch[1]);
    if (!shop) return Response.json({ error: 'Shop not found' }, { status: 404 });
    const body = await readJson<Record<string, string>>(req);
    const code = String(body.code || '').trim().toUpperCase();
    const member = db.members.find(
      (m) =>
        m.shopId === shop.id &&
        (m.serialNumber.toUpperCase() === code || m.id === body.memberId)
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
    await saveDb(db);
    return Response.json({ member, pushDispatched: true });
  }

  const redeemMatch = pathname.match(/^\/api\/shops\/([^/]+)\/redeem$/);
  if (redeemMatch && method === 'POST') {
    const db = await loadDb();
    const shop = db.shops.find((s) => s.slug === redeemMatch[1]);
    if (!shop) return Response.json({ error: 'Shop not found' }, { status: 404 });
    const body = await readJson<Record<string, string>>(req);
    const code = String(body.code || '').trim().toUpperCase();
    const member = db.members.find(
      (m) =>
        m.shopId === shop.id &&
        (m.serialNumber.toUpperCase() === code || m.id === body.memberId)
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
    await saveDb(db);
    return Response.json({ member });
  }

  const notifyMatch = pathname.match(/^\/api\/shops\/([^/]+)\/notify$/);
  if (notifyMatch && method === 'POST') {
    const db = await loadDb();
    const shop = db.shops.find((s) => s.slug === notifyMatch[1]);
    if (!shop) return Response.json({ error: 'Shop not found' }, { status: 404 });
    const body = await readJson<Record<string, string>>(req);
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
    await saveDb(db);
    return Response.json({ deliveredTo: members.length, message });
  }

  // --- REAL .PKPASS DOWNLOAD ---
  const pkpassMatch = pathname.match(/^\/api\/passes\/([^/]+)\/download\.pkpass$/);
  if (pkpassMatch && method === 'GET') {
    const db = await loadDb();
    const member = db.members.find((m) => m.id === pkpassMatch[1]);
    if (!member) return Response.json({ error: 'Member not found' }, { status: 404 });
    const shop = db.shops.find((s) => s.id === member.shopId);
    if (!shop) return Response.json({ error: 'Shop not found' }, { status: 404 });

    const { buffer, signed, filename } = await generatePkpassBuffer(shop, member, origin);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.apple.pkpass',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'X-WalletClub-Signed': signed ? 'true' : 'false',
      },
    });
  }

  // --- PASS PAYLOAD & QR ---
  const passMatch = pathname.match(/^\/api\/passes\/([^/]+)$/);
  if (passMatch && method === 'GET') {
    const db = await loadDb();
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
      pkpassUrl: `/api/passes/${member.id}/download.pkpass`,
      signing: getWalletSigningStatus(),
      applePassJson,
      googleWallet,
    });
  }

  // --- APPLE PASSKIT WEB SERVICE 5-ENDPOINT SPEC ---
  const appleRegMatch = pathname.match(
    /^\/api\/apple\/v1\/devices\/([^/]+)\/registrations\/([^/]+)\/([^/]+)$/
  );
  if (appleRegMatch && method === 'POST') {
    const db = await loadDb();
    const member = db.members.find((m) => m.serialNumber === appleRegMatch[3]);
    if (!member) return new Response(null, { status: 404 });
    const body = await readJson<{ pushToken?: string }>(req);
    if (body.pushToken && !member.appleDeviceTokens.includes(body.pushToken)) {
      member.appleDeviceTokens.push(body.pushToken);
      await saveDb(db);
    }
    return new Response(null, { status: 201 });
  }
  if (appleRegMatch && method === 'DELETE') {
    return new Response(null, { status: 200 });
  }

  const appleUpdatesMatch = pathname.match(
    /^\/api\/apple\/v1\/devices\/([^/]+)\/registrations\/([^/]+)$/
  );
  if (appleUpdatesMatch && method === 'GET') {
    const db = await loadDb();
    return Response.json({
      lastUpdated: new Date().toISOString(),
      serialNumbers: db.members.map((m) => m.serialNumber),
    });
  }

  const appleLatestMatch = pathname.match(/^\/api\/apple\/v1\/passes\/([^/]+)\/([^/]+)$/);
  if (appleLatestMatch && method === 'GET') {
    const db = await loadDb();
    const member = db.members.find((m) => m.serialNumber === appleLatestMatch[2]);
    if (!member) return new Response(null, { status: 404 });
    const shop = db.shops.find((s) => s.id === member.shopId);
    if (!shop) return new Response(null, { status: 404 });
    const { buffer } = await generatePkpassBuffer(shop, member, origin);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: { 'Content-Type': 'application/vnd.apple.pkpass' },
    });
  }

  if (pathname === '/api/apple/v1/log' && method === 'POST') {
    const body = await readJson(req);
    console.log('[Apple PassKit Log]', body);
    return new Response(null, { status: 200 });
  }

  return Response.json({ error: 'Not found' }, { status: 404 });
}
