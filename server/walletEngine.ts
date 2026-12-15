import crypto from 'node:crypto';
import type { Shop, MemberPass } from './types.ts';

/**
 * Generates an Apple Wallet PassKit `pass.json` payload complete with:
 * - storeCard layout & dynamic stamp fields
 * - GPS geofencing (`locations` + `maxDistance`) for Walk-By lock-screen alerts
 * - `changeMessage` hooks for live APNs push notifications on stamp/promo updates
 * - `webServiceURL` + `authenticationToken` for Apple PassKit Web Service sync
 */
export function buildApplePassJson(shop: Shop, member: MemberPass, origin: string) {
  const passTypeIdentifier = process.env.APPLE_PASS_TYPE_ID || 'pass.com.walletclub.loyalty';
  const teamIdentifier = process.env.APPLE_TEAM_ID || 'TEAMID0000';
  const remaining = Math.max(0, shop.stampsRequired - member.stamps);

  const locations = shop.walkByEnabled
    ? [
        {
          latitude: shop.lat,
          longitude: shop.lng,
          relevantText:
            remaining === 0
              ? `Your reward at ${shop.name} is ready to redeem!`
              : shop.walkByMessage ||
                `You're near ${shop.name} — ${remaining} ${remaining === 1 ? 'visit' : 'visits'} to your reward!`,
        },
      ]
    : [];

  return {
    formatVersion: 1,
    passTypeIdentifier,
    serialNumber: member.serialNumber,
    teamIdentifier,
    organizationName: shop.name,
    description: `${shop.name} Rewards Club`,
    logoText: shop.logoText || shop.name,
    foregroundColor: hexToRgbString(shop.cardText),
    backgroundColor: hexToRgbString(shop.cardBg),
    labelColor: hexToRgbString(shop.cardAccent),
    webServiceURL: `${origin}/api/apple`,
    authenticationToken: member.authToken,
    maxDistance: shop.walkByRadiusMeters || 100,
    locations,
    barcode: {
      message: member.serialNumber,
      format: 'PKBarcodeFormatQR',
      messageEncoding: 'iso-8859-1',
      altText: member.serialNumber,
    },
    barcodes: [
      {
        message: member.serialNumber,
        format: 'PKBarcodeFormatQR',
        messageEncoding: 'iso-8859-1',
        altText: member.serialNumber,
      },
    ],
    storeCard: {
      headerFields: [
        {
          key: 'stamps',
          label: 'STAMPS',
          value: `${member.stamps} of ${shop.stampsRequired}`,
          changeMessage: `You now have %@ stamps at ${shop.name}!`,
        },
      ],
      primaryFields: [
        {
          key: 'reward',
          label: `REWARD AT ${shop.stampsRequired}`,
          value: shop.rewardTitle,
        },
      ],
      secondaryFields: [
        {
          key: 'status',
          label: 'STATUS',
          value:
            remaining === 0
              ? 'Reward Unlocked!'
              : `${remaining} ${remaining === 1 ? 'stamp' : 'stamps'} to go`,
        },
        {
          key: 'member',
          label: 'MEMBER',
          value: member.customerName,
        },
      ],
      auxiliaryFields: member.lastPromoMessage
        ? [
            {
              key: 'promo',
              label: 'LATEST OFFER',
              value: member.lastPromoMessage,
              changeMessage: `${shop.name}: %@`,
            },
          ]
        : [],
      backFields: [
        {
          key: 'address',
          label: 'LOCATION',
          value: shop.address,
        },
        {
          key: 'walkby',
          label: 'WALK-BY ALERTS',
          value: shop.walkByEnabled
            ? `Enabled (${shop.walkByRadiusMeters}m radius around ${shop.name})`
            : 'Disabled',
        },
        {
          key: 'serial',
          label: 'CARD ID',
          value: member.serialNumber,
        },
      ],
    },
  };
}

/**
 * Generates a Google Wallet LoyaltyClass + LoyaltyObject payload with
 * geofenced `locations`, `messages`, and real RS256 JWT signing when configured.
 */
export function buildGoogleWalletPayload(shop: Shop, member: MemberPass) {
  const issuerId = process.env.GOOGLE_WALLET_ISSUER_ID || '3388000000000000000';
  const classId = `${issuerId}.${shop.slug.replace(/[^a-zA-Z0-9_.-]/g, '_')}`;
  const objectId = `${issuerId}.${member.serialNumber.replace(/[^a-zA-Z0-9_.-]/g, '_')}`;

  const loyaltyClass = {
    id: classId,
    issuerName: shop.name,
    programName: `${shop.name} Club`,
    reviewStatus: 'UNDER_REVIEW',
    hexBackgroundColor: shop.cardBg,
    locations: shop.walkByEnabled ? [{ latitude: shop.lat, longitude: shop.lng }] : [],
  };

  const loyaltyObject = {
    id: objectId,
    classId,
    state: 'ACTIVE',
    accountId: member.serialNumber,
    accountName: member.customerName,
    loyaltyPoints: {
      label: 'STAMPS',
      balance: {
        string: `${member.stamps} / ${shop.stampsRequired}`,
      },
    },
    barcode: {
      type: 'QR_CODE',
      value: member.serialNumber,
      alternateText: member.serialNumber,
    },
    textModulesData: [
      {
        id: 'reward',
        header: `Reward at ${shop.stampsRequired} stamps`,
        body: shop.rewardTitle,
      },
    ],
    messages: member.lastPromoMessage
      ? [
          {
            id: `msg_${Date.now()}`,
            header: shop.name,
            body: member.lastPromoMessage,
            messageType: 'TEXT_AND_NOTIFY',
          },
        ]
      : [],
  };

  const privateKeyRaw = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  const serviceEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const signingConfigured = Boolean(
    process.env.GOOGLE_WALLET_ISSUER_ID && serviceEmail && privateKeyRaw
  );

  let saveUrl: string | null = null;
  if (signingConfigured && privateKeyRaw && serviceEmail) {
    const jwt = signGoogleWalletJwt(
      serviceEmail,
      privateKeyRaw.replace(/\\n/g, '\n'),
      loyaltyClass,
      loyaltyObject
    );
    saveUrl = `https://pay.google.com/gp/v/save/${jwt}`;
  }

  return {
    signingConfigured,
    saveUrl,
    loyaltyClass,
    loyaltyObject,
  };
}

export function getWalletSigningStatus() {
  return {
    appleConfigured: Boolean(
      process.env.APPLE_PASS_TYPE_ID &&
        process.env.APPLE_TEAM_ID &&
        (process.env.APPLE_PASS_CERT_P12_BASE64 || process.env.APPLE_PASS_CERT_P12) &&
        (process.env.APPLE_WWDR_CERT_PEM || process.env.APPLE_WWDR_CERT)
    ),
    googleConfigured: Boolean(
      process.env.GOOGLE_WALLET_ISSUER_ID &&
        process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
        process.env.GOOGLE_SERVICE_ACCOUNT_KEY
    ),
    googlePlacesConfigured: Boolean(process.env.GOOGLE_PLACES_API_KEY),
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
  };
}

function hexToRgbString(hex: string): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean;
  const num = parseInt(full, 16) || 0x161b18;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgb(${r}, ${g}, ${b})`;
}

function signGoogleWalletJwt(
  serviceAccountEmail: string,
  privateKeyPem: string,
  loyaltyClass: object,
  loyaltyObject: object
): string {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      iss: serviceAccountEmail,
      aud: 'google',
      typ: 'savetowallet',
      iat: Math.floor(Date.now() / 1000),
      origins: [],
      payload: { loyaltyClasses: [loyaltyClass], loyaltyObjects: [loyaltyObject] },
    })
  ).toString('base64url');
  const unsigned = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(privateKeyPem).toString('base64url');
  return `${unsigned}.${signature}`;
}
