import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Database, Shop, MemberPass, ActivityEvent } from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

const SEED_SHOPS: Shop[] = [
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
    createdAt: new Date(Date.now() - 86400000 * 12).toISOString(),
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
    createdAt: new Date(Date.now() - 86400000 * 6).toISOString(),
  },
];

const SEED_MEMBERS: MemberPass[] = [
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
    lastStampAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    appleDeviceTokens: [],
    createdAt: new Date(Date.now() - 86400000 * 9).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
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
    lastStampAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    appleDeviceTokens: [],
    createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
];

const SEED_EVENTS: ActivityEvent[] = [
  {
    id: 'evt_1',
    shopId: 'shop_ember',
    memberId: 'mem_001',
    type: 'stamp',
    message: 'Maya Lin earned stamp 6 of 8',
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    id: 'evt_2',
    shopId: 'shop_ember',
    memberId: 'mem_002',
    type: 'stamp',
    message: 'Jordan Patel reached 8 of 8 — reward unlocked!',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
];

function ensureDb(): Database {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial: Database = {
      shops: SEED_SHOPS,
      members: SEED_MEMBERS,
      events: SEED_EVENTS,
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  return JSON.parse(raw) as Database;
}

export function readDb(): Database {
  return ensureDb();
}

export function writeDb(db: Database): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  return base || 'my-club';
}

export function uid(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}
