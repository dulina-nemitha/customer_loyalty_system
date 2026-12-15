import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';
import type { Database } from './types.ts';

const LOCAL_DATA_DIR = path.resolve(process.cwd(), 'data');
const LOCAL_DB_PATH = path.join(LOCAL_DATA_DIR, 'db.json');
const BLOB_STORE_NAME = 'wallet-club-db';
const BLOB_KEY = 'state-v1';

function createSeedDb(): Database {
  const now = Date.now();
  return {
    merchants: [],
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

function isNetlifyRuntime(): boolean {
  return Boolean(process.env.NETLIFY || process.env.NETLIFY_BLOBS_CONTEXT);
}

export async function loadDb(): Promise<Database> {
  if (isNetlifyRuntime()) {
    try {
      const store = getStore({ name: BLOB_STORE_NAME, consistency: 'strong' });
      const data = (await store.get(BLOB_KEY, { type: 'json' })) as Database | null;
      if (data && Array.isArray(data.shops)) {
        if (!Array.isArray(data.merchants)) data.merchants = [];
        return data;
      }
      const seeded = createSeedDb();
      await store.setJSON(BLOB_KEY, seeded);
      return seeded;
    } catch (err) {
      console.warn('[Repository] Netlify Blobs unavailable, falling back to /tmp:', err);
    }
  }

  // Local / fallback file storage
  const targetPath = isNetlifyRuntime() ? '/tmp/walletclub-db.json' : LOCAL_DB_PATH;
  try {
    if (fs.existsSync(targetPath)) {
      const parsed = JSON.parse(fs.readFileSync(targetPath, 'utf-8')) as Database;
      if (!Array.isArray(parsed.merchants)) parsed.merchants = [];
      return parsed;
    }
  } catch {
    // ignore corrupt file
  }

  const seeded = createSeedDb();
  await saveDb(seeded);
  return seeded;
}

export async function saveDb(db: Database): Promise<void> {
  if (isNetlifyRuntime()) {
    try {
      const store = getStore({ name: BLOB_STORE_NAME, consistency: 'strong' });
      await store.setJSON(BLOB_KEY, db);
      return;
    } catch (err) {
      console.warn('[Repository] Netlify Blobs save failed, falling back to /tmp:', err);
    }
  }

  const targetPath = isNetlifyRuntime() ? '/tmp/walletclub-db.json' : LOCAL_DB_PATH;
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(targetPath, JSON.stringify(db, null, 2));
}

export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || 'my-club'
  );
}

export function uid(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}
