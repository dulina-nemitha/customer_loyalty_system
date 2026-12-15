import crypto from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';
import JSZip from 'jszip';
import forge from 'node-forge';
import { buildApplePassJson } from './walletEngine.ts';
import type { MemberPass, Shop } from './types.ts';

function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean;
  const num = parseInt(full, 16) || 0x161b18;
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, 255];
}

// CRC32 table for valid PNG chunk checksums
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/**
 * Generates a valid RGBA PNG badge icon in pure Node.js (zero native dependencies)
 * tinted in the merchant's brand colors.
 */
function createBrandIconPng(size: number, bgHex: string, accentHex: string): Buffer {
  const [br, bg, bb] = hexToRgba(bgHex);
  const [ar, ag, ab] = hexToRgba(accentHex);

  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const outerR = size * 0.44;
  const innerR = size * 0.24;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter type None
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;
      const dist = Math.hypot(x - cx, y - cy);
      if (dist <= innerR) {
        raw[px] = ar;
        raw[px + 1] = ag;
        raw[px + 2] = ab;
        raw[px + 3] = 255;
      } else if (dist <= outerR) {
        raw[px] = br;
        raw[px + 1] = bg;
        raw[px + 2] = bb;
        raw[px + 3] = 255;
      } else {
        raw[px] = br;
        raw[px + 1] = bg;
        raw[px + 2] = bb;
        raw[px + 3] = 255;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function loadAppleSigningMaterials(): {
  p12Buffer: Buffer;
  p12Password: string;
  wwdrPem: string;
} | null {
  try {
    let p12Buffer: Buffer | null = null;
    if (process.env.APPLE_PASS_CERT_P12_BASE64) {
      p12Buffer = Buffer.from(process.env.APPLE_PASS_CERT_P12_BASE64, 'base64');
    } else if (process.env.APPLE_PASS_CERT_P12 && fs.existsSync(process.env.APPLE_PASS_CERT_P12)) {
      p12Buffer = fs.readFileSync(process.env.APPLE_PASS_CERT_P12);
    }

    let wwdrPem: string | null = null;
    if (process.env.APPLE_WWDR_CERT_PEM) {
      wwdrPem = process.env.APPLE_WWDR_CERT_PEM.replace(/\\n/g, '\n');
    } else if (process.env.APPLE_WWDR_CERT && fs.existsSync(process.env.APPLE_WWDR_CERT)) {
      wwdrPem = fs.readFileSync(process.env.APPLE_WWDR_CERT, 'utf-8');
    }

    if (!p12Buffer || !wwdrPem) return null;
    return {
      p12Buffer,
      p12Password: process.env.APPLE_PASS_CERT_PASSWORD || '',
      wwdrPem,
    };
  } catch {
    return null;
  }
}

function signManifestPkcs7(
  manifestBuf: Buffer,
  p12Buffer: Buffer,
  password: string,
  wwdrPem: string
): Buffer {
  const p12Der = forge.util.createBuffer(p12Buffer.toString('binary'));
  const p12Asn1 = forge.asn1.fromDer(p12Der);
  const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password);

  const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] || [];
  const keyBags =
    p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[
      forge.pki.oids.pkcs8ShroudedKeyBag
    ] || [];

  const signerCert = certBags[0]?.cert;
  const signerKey = keyBags[0]?.key;
  if (!signerCert || !signerKey) {
    throw new Error('Could not extract certificate or private key from APPLE_PASS_CERT_P12');
  }

  const wwdrCert = forge.pki.certificateFromPem(wwdrPem);

  const p7 = forge.pkcs7.createSignedData();
  p7.content = forge.util.createBuffer(manifestBuf.toString('binary'));
  p7.addCertificate(signerCert);
  p7.addCertificate(wwdrCert);
  p7.addSigner({
    key: signerKey as forge.pki.rsa.PrivateKey,
    certificate: signerCert,
    digestAlgorithm: forge.pki.oids.sha256,
    authenticatedAttributes: [
      { type: forge.pki.oids.contentType, value: forge.pki.oids.data },
      { type: forge.pki.oids.messageDigest },
      { type: forge.pki.oids.signingTime, value: new Date() as unknown as string },
    ],
  });
  p7.sign({ detached: true });

  const der = forge.asn1.toDer(p7.toAsn1()).getBytes();
  return Buffer.from(der, 'binary');
}

export async function generatePkpassBuffer(
  shop: Shop,
  member: MemberPass,
  origin: string
): Promise<{ buffer: Buffer; signed: boolean; filename: string }> {
  const passJson = buildApplePassJson(shop, member, origin);
  const files: Record<string, Buffer> = {
    'pass.json': Buffer.from(JSON.stringify(passJson, null, 2), 'utf-8'),
    'icon.png': createBrandIconPng(29, shop.cardBg, shop.cardAccent),
    'icon@2x.png': createBrandIconPng(58, shop.cardBg, shop.cardAccent),
    'logo.png': createBrandIconPng(50, shop.cardBg, shop.cardAccent),
    'logo@2x.png': createBrandIconPng(100, shop.cardBg, shop.cardAccent),
  };

  const manifest: Record<string, string> = {};
  for (const [name, buf] of Object.entries(files)) {
    manifest[name] = crypto.createHash('sha1').update(buf).digest('hex');
  }
  const manifestBuf = Buffer.from(JSON.stringify(manifest, null, 2), 'utf-8');

  const zip = new JSZip();
  for (const [name, buf] of Object.entries(files)) {
    zip.file(name, buf);
  }
  zip.file('manifest.json', manifestBuf);

  let signed = false;
  const mats = loadAppleSigningMaterials();
  if (mats) {
    const sigBuf = signManifestPkcs7(manifestBuf, mats.p12Buffer, mats.p12Password, mats.wwdrPem);
    zip.file('signature', sigBuf);
    signed = true;
  }

  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  return {
    buffer,
    signed,
    filename: `${shop.slug}-${member.serialNumber.toLowerCase()}.pkpass`,
  };
}
