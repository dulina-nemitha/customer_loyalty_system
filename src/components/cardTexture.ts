import * as THREE from 'three';

export interface CardDesignProps {
  name: string;
  logoText: string;
  category?: string;
  cardBg: string;
  cardAccent: string;
  cardText: string;
  stamps: number;
  stampsRequired: number;
  rewardTitle: string;
  memberName?: string;
  serialNumber?: string;
  address?: string;
  walkByRadiusMeters?: number;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createCardFrontTexture(props: CardDesignProps): THREE.CanvasTexture {
  const W = 720;
  const H = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, props.cardBg);
  grad.addColorStop(1, shadeColor(props.cardBg, -18));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient glow top-right in accent color
  const radial = ctx.createRadialGradient(W * 0.85, H * 0.12, 20, W * 0.85, H * 0.12, 420);
  radial.addColorStop(0, withAlpha(props.cardAccent, 0.28));
  radial.addColorStop(1, withAlpha(props.cardAccent, 0));
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, W, H);

  // Subtle top accent bar
  ctx.fillStyle = props.cardAccent;
  ctx.fillRect(0, 0, W, 10);

  // Header: Brand pill + Stamps counter
  ctx.fillStyle = withAlpha(props.cardText, 0.12);
  roundRect(ctx, 48, 52, 68, 68, 18);
  ctx.fill();

  ctx.fillStyle = props.cardAccent;
  ctx.font = '700 32px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((props.logoText || props.name || 'W').slice(0, 2).toUpperCase(), 82, 88);

  ctx.textAlign = 'left';
  ctx.fillStyle = props.cardText;
  ctx.font = '700 30px Urbanist, Inter, sans-serif';
  ctx.fillText((props.logoText || props.name || 'Your Business').slice(0, 18), 134, 76);

  ctx.fillStyle = withAlpha(props.cardText, 0.58);
  ctx.font = '500 20px Inter, sans-serif';
  ctx.fillText(props.category || 'Rewards Club', 134, 108);

  // Top-right STAMPS count
  ctx.textAlign = 'right';
  ctx.fillStyle = withAlpha(props.cardAccent, 0.95);
  ctx.font = '700 18px Inter, sans-serif';
  ctx.fillText('STAMPS', W - 48, 68);

  ctx.fillStyle = props.cardText;
  ctx.font = '700 34px Inter, sans-serif';
  ctx.fillText(`${props.stamps} of ${props.stampsRequired}`, W - 48, 104);

  // Divider line
  ctx.strokeStyle = withAlpha(props.cardText, 0.12);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, 152);
  ctx.lineTo(W - 48, 152);
  ctx.stroke();

  // Stamp Strip Area
  const stripY = 182;
  const stripH = 264;
  ctx.fillStyle = withAlpha('#000000', 0.24);
  roundRect(ctx, 44, stripY, W - 88, stripH, 28);
  ctx.fill();
  ctx.strokeStyle = withAlpha(props.cardText, 0.08);
  ctx.lineWidth = 2;
  ctx.stroke();

  const total = Math.max(4, Math.min(12, props.stampsRequired));
  const cols = total <= 5 ? total : Math.ceil(total / 2);
  const rows = total <= 5 ? 1 : 2;
  const padX = 88;
  const availW = W - padX * 2;
  const cellW = availW / cols;
  const cellH = (stripH - 48) / rows;
  const radius = Math.min(38, cellW * 0.34, cellH * 0.36);

  for (let i = 0; i < total; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const cx = padX + cellW * c + cellW / 2;
    const cy = stripY + 24 + cellH * r + cellH / 2;
    const filled = i < props.stamps;

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    if (filled) {
      ctx.fillStyle = props.cardAccent;
      ctx.fill();
      // Subtle glow
      ctx.strokeStyle = withAlpha('#FFFFFF', 0.35);
      ctx.lineWidth = 3;
      ctx.stroke();

      // Checkmark
      ctx.strokeStyle = '#0E1310';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - radius * 0.34, cy + 2);
      ctx.lineTo(cx - radius * 0.08, cy + radius * 0.28);
      ctx.lineTo(cx + radius * 0.36, cy - radius * 0.24);
      ctx.stroke();
    } else {
      ctx.fillStyle = withAlpha(props.cardText, 0.06);
      ctx.fill();
      ctx.strokeStyle = withAlpha(props.cardText, 0.24);
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = withAlpha(props.cardText, 0.32);
      ctx.font = '600 20px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), cx, cy + 1);
    }
  }

  // Reward Info Section
  const infoY = 486;
  ctx.textAlign = 'left';
  ctx.fillStyle = props.cardAccent;
  ctx.font = '700 18px Inter, sans-serif';
  ctx.fillText(`REWARD AT ${props.stampsRequired}`, 48, infoY);

  ctx.fillStyle = props.cardText;
  ctx.font = '700 30px Urbanist, Inter, sans-serif';
  const rewardLine =
    props.rewardTitle.length > 34 ? `${props.rewardTitle.slice(0, 33)}…` : props.rewardTitle;
  ctx.fillText(rewardLine || 'Free reward on the house', 48, infoY + 42);

  const remaining = Math.max(0, props.stampsRequired - props.stamps);
  ctx.fillStyle = withAlpha(props.cardText, 0.62);
  ctx.font = '500 22px Inter, sans-serif';
  ctx.fillText(
    remaining === 0
      ? '★ Reward unlocked — show at counter!'
      : `${remaining} ${remaining === 1 ? 'stamp' : 'stamps'} to go`,
    48,
    infoY + 80
  );

  // Member & Serial row
  ctx.fillStyle = withAlpha(props.cardAccent, 0.9);
  ctx.font = '700 16px Inter, sans-serif';
  ctx.fillText('MEMBER', 48, 628);
  ctx.textAlign = 'right';
  ctx.fillText('CARD ID', W - 48, 628);

  ctx.textAlign = 'left';
  ctx.fillStyle = props.cardText;
  ctx.font = '600 24px Inter, sans-serif';
  ctx.fillText(props.memberName || 'Club Member', 48, 662);

  ctx.textAlign = 'right';
  ctx.fillText(props.serialNumber || 'WC-0001', W - 48, 662);

  // White QR Code Container (authentic Apple Wallet bottom barcode block)
  const qrBoxW = 240;
  const qrBoxH = 240;
  const qrX = (W - qrBoxW) / 2;
  const qrY = 720;
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, qrX, qrY, qrBoxW, qrBoxH, 24);
  ctx.fill();

  drawStylizedQr(ctx, qrX + 26, qrY + 26, qrBoxW - 52, props.serialNumber || 'WC-0001');

  ctx.fillStyle = '#222824';
  ctx.font = '600 18px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(props.serialNumber || 'WC-0001', W / 2, qrY + qrBoxH + 34);

  // Subtle wallet footer
  ctx.fillStyle = withAlpha(props.cardText, 0.35);
  ctx.font = '500 17px Inter, sans-serif';
  ctx.fillText('Apple Wallet · Google Wallet', W / 2, H - 28);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

export function createCardBackTexture(props: CardDesignProps): THREE.CanvasTexture {
  const W = 720;
  const H = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = shadeColor(props.cardBg, -12);
  ctx.fillRect(0, 0, W, H);

  // Top magnetic/accent stripe
  ctx.fillStyle = withAlpha(props.cardAccent, 0.2);
  ctx.fillRect(0, 80, W, 84);

  ctx.fillStyle = props.cardText;
  ctx.font = '700 32px Urbanist, Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(props.name || 'Your Business', 56, 134);

  const rows: [string, string][] = [
    ['LOCATION', props.address || '412 Queen St W, Toronto, ON'],
    ['WALK-BY ALERTS', `Active · ${props.walkByRadiusMeters || 100}m geofence radius`],
    ['REWARD RULE', `${props.stampsRequired} stamps → ${props.rewardTitle}`],
    ['CARD SERIAL', props.serialNumber || 'WC-0001'],
    ['POWERED BY', 'WalletClub PassKit Engine'],
  ];

  let y = 240;
  for (const [label, value] of rows) {
    ctx.fillStyle = props.cardAccent;
    ctx.font = '700 17px Inter, sans-serif';
    ctx.fillText(label, 56, y);

    ctx.fillStyle = withAlpha(props.cardText, 0.88);
    ctx.font = '500 24px Inter, sans-serif';
    ctx.fillText(value.slice(0, 42), 56, y + 36);

    ctx.strokeStyle = withAlpha(props.cardText, 0.1);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(56, y + 66);
    ctx.lineTo(W - 56, y + 66);
    ctx.stroke();

    y += 120;
  }

  ctx.fillStyle = withAlpha(props.cardText, 0.4);
  ctx.font = '500 18px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Drag card to rotate · Live PassKit Sync', W / 2, H - 52);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function drawStylizedQr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  seedStr: string
) {
  const n = 15;
  const cell = size / n;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }

  const isFinder = (r: number, c: number) =>
    (r < 5 && c < 5) || (r < 5 && c >= n - 5) || (r >= n - 5 && c < 5);

  ctx.fillStyle = '#111613';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (isFinder(r, c)) {
        const lr = r < 5 ? r : r - (n - 5);
        const lc = c < 5 ? c : c - (n - 5);
        const border = lr === 0 || lr === 4 || lc === 0 || lc === 4;
        const center = lr === 2 && lc === 2;
        if (border || center) {
          ctx.fillRect(x + c * cell, y + r * cell, cell - 0.5, cell - 0.5);
        }
      } else {
        const bit = ((hash ^ (r * 73 + c * 137 + r * c * 19)) >>> 0) % 3;
        if (bit !== 0) {
          ctx.fillRect(x + c * cell, y + r * cell, cell - 0.5, cell - 0.5);
        }
      }
    }
  }
}

function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function shadeColor(hex: string, percent: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean;
  const num = parseInt(full, 16);
  const amt = Math.round(2.55 * percent);
  const r = Math.min(255, Math.max(0, (num >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amt));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amt));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
