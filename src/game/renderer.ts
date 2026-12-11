import {
  FLOOR_Y,
  MAX_SOAK,
  PALETTE,
  STAGE_H,
  STAGE_W,
  TOP_HUD_DESKTOP,
  TOP_HUD_MOBILE,
  WALL_W,
} from './constants';
import type {
  EnemyEntity,
  GamePhase,
  PickupEntity,
  PlatformRect,
  PlayerEntity,
  SpeechPop,
  SplashParticle,
  WaterShot,
} from './types';

export interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
}

export interface RenderState {
  phase: GamePhase;
  viewW: number;
  viewH: number;
  dpr: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  elapsedTime: number;
  shakeTrauma: number;
  flashAlpha: number;
  flashColor: string;
  clouds: Cloud[];
  platforms: PlatformRect[];
  player: PlayerEntity;
  enemies: EnemyEntity[];
  shots: WaterShot[];
  pickups: PickupEntity[];
  particles: SplashParticle[];
  speeches: SpeechPop[];
  faceSticker: HTMLCanvasElement;
  shrugSticker: HTMLCanvasElement;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeOutBack = (t: number) => {
  const x = clamp(t, 0, 1);
  return 1 + 2.75 * Math.pow(x - 1, 3) + 1.75 * Math.pow(x - 1, 2);
};

export function bakeFaceSticker(
  target: HTMLCanvasElement,
  size: number,
  photo: HTMLImageElement | null,
  crop: { cx: number; cy: number; radiusX: number; counterRotateRad: number },
  rimColor: string,
  rimWidth: number
): void {
  target.width = size;
  target.height = size;
  const c = target.getContext('2d');
  if (!c) return;
  const h = size / 2;
  const photoR = h - rimWidth - 4.5;

  c.clearRect(0, 0, size, size);
  c.beginPath();
  c.arc(h, h, h - 1, 0, Math.PI * 2);
  c.fillStyle = PALETTE.ink;
  c.fill();
  c.beginPath();
  c.arc(h, h, h - 4.5, 0, Math.PI * 2);
  c.fillStyle = rimColor;
  c.fill();

  c.save();
  c.beginPath();
  c.arc(h, h, photoR, 0, Math.PI * 2);
  c.clip();
  if (photo && photo.naturalWidth > 0) {
    const iw = photo.naturalWidth;
    const ih = photo.naturalHeight;
    const sc = (photoR * 1.07) / (iw * crop.radiusX);
    c.fillStyle = '#5F7E36';
    c.fillRect(0, 0, size, size);
    c.translate(h, h);
    c.rotate(crop.counterRotateRad);
    c.scale(sc, sc);
    c.filter = 'contrast(1.08) saturate(1.12) brightness(1.04)';
    c.drawImage(photo, -iw * crop.cx, -ih * crop.cy);
    c.filter = 'none';
  } else {
    c.fillStyle = PALETTE.gold;
    c.fillRect(0, 0, size, size);
    c.fillStyle = '#C98A5B';
    c.beginPath();
    c.arc(h, h + 6, photoR * 0.72, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = PALETTE.ink;
    c.fillRect(h - 34, h - 14, 28, 17);
    c.fillRect(h + 6, h - 14, 28, 17);
  }
  c.restore();

  c.beginPath();
  c.arc(h, h, photoR, 0, Math.PI * 2);
  c.lineWidth = 2.6;
  c.strokeStyle = PALETTE.ink;
  c.stroke();
}

export function renderGameFrame(c: CanvasRenderingContext2D, st: RenderState): void {
  c.save();
  c.scale(st.dpr, st.dpr);

  const outer = c.createLinearGradient(0, 0, 0, st.viewH);
  outer.addColorStop(0, PALETTE.skyTop);
  outer.addColorStop(0.62, PALETTE.skyMid);
  outer.addColorStop(1, '#588130');
  c.fillStyle = outer;
  c.fillRect(0, 0, st.viewW, st.viewH);

  const topHud = st.viewW < 640 ? TOP_HUD_MOBILE : TOP_HUD_DESKTOP;
  c.fillStyle = '#E5DEC7';
  c.fillRect(0, 0, st.viewW, topHud);
  c.fillStyle = PALETTE.ink;
  c.fillRect(0, topHud - 3, st.viewW, 3);

  const mag = st.shakeTrauma > 0.002 ? st.shakeTrauma * st.shakeTrauma * 10 : 0;
  c.translate(
    st.offsetX + (mag ? (Math.random() * 2 - 1) * mag : 0),
    st.offsetY + (mag ? (Math.random() * 2 - 1) * mag : 0)
  );
  c.scale(st.scale, st.scale);

  c.save();
  c.beginPath();
  c.rect(0, 0, STAGE_W, STAGE_H);
  c.clip();

  drawBackdrop(c, st.clouds);
  drawPlatforms(c, st.platforms);
  drawSideWalls(c);
  for (const item of st.pickups) drawPickup(c, item, st.elapsedTime);
  for (const e of st.enemies) drawEnemy(c, e, st.player, st.phase, st.elapsedTime);
  drawPlayer(c, st.player, st.faceSticker, st.shrugSticker, st.elapsedTime);
  for (const s of st.shots) if (s.active) drawShot(c, s);
  drawParticles(c, st.particles);
  for (const sp of st.speeches) drawSpeech(c, sp);

  if (st.flashAlpha > 0.004) {
    c.fillStyle = st.flashColor;
    c.globalAlpha = st.flashAlpha;
    c.fillRect(0, 0, STAGE_W, STAGE_H);
    c.globalAlpha = 1;
  }
  c.restore();

  c.strokeStyle = PALETTE.ink;
  c.lineWidth = 4;
  c.strokeRect(0, 0, STAGE_W, STAGE_H);
  c.restore();
}

function drawBackdrop(c: CanvasRenderingContext2D, clouds: Cloud[]): void {
  const sky = c.createLinearGradient(0, 0, 0, STAGE_H);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.58, PALETTE.skyMid);
  sky.addColorStop(0.88, PALETTE.skyHorizon);
  sky.addColorStop(1, '#DCE8BC');
  c.fillStyle = sky;
  c.fillRect(0, 0, STAGE_W, STAGE_H);

  const sun = c.createRadialGradient(820, 86, 12, 820, 86, 175);
  sun.addColorStop(0, 'rgba(255,250,210,0.92)');
  sun.addColorStop(0.3, 'rgba(255,245,190,0.34)');
  sun.addColorStop(1, 'rgba(255,245,190,0)');
  c.fillStyle = sun;
  c.fillRect(620, 0, 340, 280);

  c.fillStyle = 'rgba(255,253,245,0.85)';
  for (const cl of clouds) {
    c.save();
    c.translate(cl.x, cl.y);
    c.scale(cl.scale, cl.scale);
    c.beginPath();
    c.arc(0, 0, 26, 0, Math.PI * 2);
    c.arc(24, -8, 30, 0, Math.PI * 2);
    c.arc(54, -2, 24, 0, Math.PI * 2);
    c.arc(26, 10, 22, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  c.fillStyle = 'rgba(225,218,196,0.72)';
  c.fillRect(WALL_W, 330, STAGE_W - WALL_W * 2, 210);
  c.fillStyle = 'rgba(195,216,224,0.55)';
  for (let ax = 82; ax < STAGE_W - 100; ax += 118) {
    c.beginPath();
    c.roundRect(ax, 384, 70, 156, [35, 35, 0, 0]);
    c.fill();
  }
  c.fillStyle = 'rgba(118,166,70,0.45)';
  for (let hx = 40; hx < STAGE_W; hx += 64) {
    c.beginPath();
    c.arc(hx, FLOOR_Y - 12, 42 + ((hx * 7) % 14), 0, Math.PI * 2);
    c.fill();
  }
}

function drawPlatforms(c: CanvasRenderingContext2D, platforms: PlatformRect[]): void {
  for (const { x, y, w, h, oneWay } of platforms) {
    if (oneWay) {
      c.fillStyle = 'rgba(26,40,16,0.16)';
      c.beginPath();
      c.roundRect(x + 4, y + 7, w, h, 8);
      c.fill();
    }
    c.save();
    c.beginPath();
    c.roundRect(x, y, w, h, oneWay ? 7 : 0);
    c.clip();
    for (let bx = x, idx = 0; bx < x + w + 38; bx += 38, idx++) {
      c.fillStyle = idx % 2 === 0 ? PALETTE.curbYellow : PALETTE.curbBlack;
      c.fillRect(bx, y + 9, 39, h - 9);
      c.fillStyle = idx % 2 === 0 ? PALETTE.curbYellowShade : '#141714';
      c.fillRect(bx, y + h - 4, 39, 4);
    }
    c.fillStyle = PALETTE.grassTop;
    c.fillRect(x, y, w, 10);
    c.fillStyle = PALETTE.grassHighlight;
    c.fillRect(x, y, w, 3.5);
    c.fillStyle = PALETTE.grassDark;
    c.fillRect(x, y + 9, w, 2.5);
    c.restore();
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(x, y, w, h, oneWay ? 7 : 0);
    c.stroke();
  }
}

function drawSideWalls(c: CanvasRenderingContext2D): void {
  for (const x of [0, STAGE_W - WALL_W]) {
    c.fillStyle = PALETTE.wallBrick;
    c.fillRect(x, 0, WALL_W, FLOOR_Y + 4);
    c.fillStyle = PALETTE.wallBrickShade;
    for (let y = 0; y < FLOOR_Y; y += 36) c.fillRect(x, y, WALL_W, 3);
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 3;
    c.strokeRect(x, -2, WALL_W, FLOOR_Y + 6);
  }
}

function drawPlayer(
  c: CanvasRenderingContext2D,
  p: PlayerEntity,
  faceSticker: HTMLCanvasElement,
  shrugSticker: HTMLCanvasElement,
  t: number
): void {
  const cx = p.x + p.w * 0.5;
  const by = p.y + p.h;
  const moving = Math.abs(p.vx) > 25 && p.onGround;
  const stride = moving ? Math.sin(p.walkPhase) : 0;

  c.save();
  if (p.invulnTimer > 0 && Math.floor(t * 18) % 2 === 0) c.globalAlpha = 0.52;
  if (p.onGround) {
    c.beginPath();
    c.ellipse(cx, by + 1, 20, 5.5, 0, 0, Math.PI * 2);
    c.fillStyle = 'rgba(20,32,10,0.3)';
    c.fill();
  }

  c.translate(cx, by);
  c.scale(p.squashX, p.squashY);

  c.save();
  c.scale(p.facing, 1);
  const shoe = (sx: number, sy: number, rot: number) => {
    c.save();
    c.translate(sx, sy);
    c.rotate(rot);
    c.fillStyle = PALETTE.cream;
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 2.6;
    c.beginPath();
    c.roundRect(-8, -6, 17, 10, 4);
    c.fill();
    c.stroke();
    c.fillStyle = PALETTE.sneakerBlue;
    c.fillRect(-5, -3, 7, 4);
    c.restore();
  };
  if (p.kickAnimTimer > 0) {
    shoe(-7, -4, 0.15);
    shoe(16, -13, -0.45);
  } else if (!p.onGround) {
    shoe(-7, -7, 0.25);
    shoe(8, -11, -0.25);
  } else {
    shoe(-6 - stride * 8, -4 - Math.max(0, -stride) * 4, stride * 0.2);
    shoe(6 + stride * 8, -4 - Math.max(0, stride) * 4, -stride * 0.2);
  }

  c.fillStyle = '#24272A';
  c.strokeStyle = PALETTE.ink;
  c.lineWidth = 2.8;
  c.beginPath();
  c.roundRect(-14, -33, 28, 26, 9);
  c.fill();
  c.stroke();

  c.strokeStyle = PALETTE.orange;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-4, -31);
  c.lineTo(2 + stride * 2, -16);
  c.lineTo(6, -31);
  c.stroke();
  c.fillStyle = PALETTE.cream;
  c.fillRect(-1 + stride * 2, -17, 7, 5);

  if (p.shrugTimer <= 0) {
    c.save();
    c.translate(6 - p.fireRecoil * 6, -22);
    c.fillStyle = p.powerBoost > 0 ? '#0EA5E9' : PALETTE.waterCore;
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 2.4;
    c.beginPath();
    c.roundRect(-4, -12, 18, 10, 5);
    c.fill();
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.62)';
    c.fillRect(-1, -10, 10, 2.5);
    c.fillStyle = PALETTE.gold;
    c.beginPath();
    c.roundRect(-7, -4, 30, 11, 4);
    c.fill();
    c.stroke();
    c.fillStyle = PALETTE.orange;
    c.beginPath();
    c.roundRect(21, -5.5, 8, 14, 3);
    c.fill();
    c.stroke();
    c.restore();
  }
  c.restore();

  const useShrug = p.shrugTimer > 0;
  const headR = useShrug ? 25 : 21.5;
  c.save();
  c.translate(0, -44 + (moving ? Math.abs(stride) * -2.2 : 0));
  c.rotate(clamp(p.vx / 2600, -0.14, 0.14));
  if (p.facing === -1 && !useShrug) c.scale(-1, 1);
  c.drawImage(useShrug ? shrugSticker : faceSticker, -headR, -headR, headR * 2, headR * 2);
  if (p.hitFlash > 0.1) {
    c.beginPath();
    c.arc(0, 0, headR * 0.94, 0, Math.PI * 2);
    c.fillStyle = PALETTE.crimson;
    c.globalAlpha = p.hitFlash * 0.55;
    c.fill();
  }
  c.restore();
  c.restore();
}

function drawEnemy(
  c: CanvasRenderingContext2D,
  e: EnemyEntity,
  player: PlayerEntity,
  phase: GamePhase,
  t: number
): void {
  const cx = e.x + e.w * 0.5;
  const cy = e.y + e.h * 0.5;
  const nearKick =
    e.state === 'bubbled' &&
    phase === 'PLAYING' &&
    Math.hypot(player.x + player.w * 0.5 - cx, player.y + player.h * 0.5 - cy) < 82;

  c.save();
  if (e.onGround) {
    c.beginPath();
    c.ellipse(cx, e.y + e.h + 1, e.kind === 'boss' ? 38 : 20, 5.5, 0, 0, Math.PI * 2);
    c.fillStyle = 'rgba(20,32,10,0.26)';
    c.fill();
  }

  const shake =
    (e.state === 'bubbled' && e.thawTimer < 1.25 ? Math.sin(t * 46) * 3 : 0) +
    (e.windupTimer > 0 ? Math.sin(t * 42) * 2.8 : 0);
  c.translate(cx + shake, cy);
  if (e.state === 'rolling') c.rotate(e.rollSpin);
  c.scale(e.squashX, e.squashY);

  const flash = e.hitFlash > 0.28;
  c.save();
  if (e.state !== 'free') c.scale(0.72, 0.72);
  c.strokeStyle = PALETTE.ink;
  c.lineWidth = 2.6;

  if (e.kind === 'alarm') {
    c.fillStyle = flash ? PALETTE.cream : PALETTE.gold;
    for (const d of [-1, 1]) {
      c.beginPath();
      c.arc(d * 12, -13, 6.5, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    c.beginPath();
    c.arc(0, 1, 19, 0, Math.PI * 2);
    c.fillStyle = flash ? PALETTE.cream : PALETTE.crimson;
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(0, 1, 12.5, 0, Math.PI * 2);
    c.fillStyle = PALETTE.cream;
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(0, 1);
    c.lineTo(Math.cos(e.wobblePhase) * 8, 1 + Math.sin(e.wobblePhase) * 8);
    c.moveTo(0, 1);
    c.lineTo(Math.cos(e.wobblePhase * 0.25) * 6, 1 + Math.sin(e.wobblePhase * 0.25) * 6);
    c.stroke();
  } else if (e.kind === 'quiz') {
    c.fillStyle = flash ? PALETTE.gold : PALETTE.cream;
    c.beginPath();
    c.roundRect(-16, -20, 32, 40, 5);
    c.fill();
    c.stroke();
    c.font = '800 18px "Bricolage Grotesque", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = PALETTE.crimson;
    c.fillText('F?', 0, -2);
  } else if (e.kind === 'sneaker') {
    c.scale(e.facing, 1);
    c.beginPath();
    c.moveTo(-20, 7);
    c.lineTo(-17, -12);
    c.lineTo(-3, -12);
    c.lineTo(5, -2);
    c.quadraticCurveTo(22, -2, 21, 9);
    c.lineTo(-20, 9);
    c.closePath();
    c.fillStyle = flash ? PALETTE.gold : e.windupTimer > 0 ? '#FED7AA' : PALETTE.cream;
    c.fill();
    c.stroke();
    c.fillStyle = PALETTE.orange;
    c.fillRect(-13, -5, 12, 8);
    c.strokeRect(-13, -5, 12, 8);
    c.fillStyle = PALETTE.ink;
    c.beginPath();
    c.roundRect(-21, 7, 43, 6, 3);
    c.fill();
  } else {
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-38, 24);
    c.quadraticCurveTo(-34, -37, 0, -37);
    c.quadraticCurveTo(34, -37, 38, 24);
    c.closePath();
    c.fillStyle = flash ? PALETTE.cream : PALETTE.gold;
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(0, 29, 10, 0, Math.PI * 2);
    c.fillStyle = PALETTE.orange;
    c.fill();
    c.stroke();
    c.fillStyle = PALETTE.ink;
    c.beginPath();
    c.arc(-12, -2, 5.5, 0, Math.PI * 2);
    c.arc(12, -2, 5.5, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(-16, -34);
    c.lineTo(-19, -50);
    c.lineTo(0, -41);
    c.lineTo(19, -50);
    c.lineTo(16, -34);
    c.closePath();
    c.fillStyle = PALETTE.orange;
    c.fill();
    c.lineWidth = 3;
    c.stroke();
  }
  c.restore();

  if (e.kind !== 'boss' && (e.soak > 0 || e.state !== 'free')) {
    const ratio = e.state !== 'free' ? 1 : e.soak / MAX_SOAK;
    const bR = 14 + ratio * 15;
    const grad = c.createRadialGradient(-bR * 0.35, -bR * 0.35, 3, 0, 0, bR);
    grad.addColorStop(0, 'rgba(255,255,255,0.74)');
    grad.addColorStop(0.55, `rgba(56,189,248,${e.state === 'rolling' ? 0.78 : 0.32 + ratio * 0.34})`);
    grad.addColorStop(1, 'rgba(2,132,199,0.86)');
    c.beginPath();
    c.arc(0, 0, bR, 0, Math.PI * 2);
    c.fillStyle = grad;
    c.fill();
    c.lineWidth = e.state === 'free' ? 2.4 : 3.2;
    c.strokeStyle = nearKick ? PALETTE.gold : PALETTE.ink;
    c.stroke();
    c.beginPath();
    c.arc(-bR * 0.32, -bR * 0.32, bR * 0.24, Math.PI * 0.9, Math.PI * 1.65);
    c.strokeStyle = 'rgba(255,255,255,0.92)';
    c.lineWidth = 3.5;
    c.lineCap = 'round';
    c.stroke();
    if (e.state === 'rolling') {
      c.beginPath();
      c.arc(0, 0, bR * 0.62, 0, Math.PI * 0.8);
      c.stroke();
    }
  }
  c.restore();

  if (nearKick) {
    c.save();
    c.font = '800 12px "Bricolage Grotesque", sans-serif';
    c.textAlign = 'center';
    c.lineWidth = 3.5;
    c.strokeStyle = PALETTE.ink;
    const by = cy - 36 + Math.sin(t * 14) * 3;
    c.strokeText('KICK!', cx, by);
    c.fillStyle = PALETTE.gold;
    c.fillText('KICK!', cx, by);
    c.restore();
  }

  if (e.windupTimer > 0) {
    c.fillStyle = 'rgba(240,90,40,0.65)';
    c.beginPath();
    c.arc(cx + e.facing * 24, cy, 6 + (0.62 - e.windupTimer) * 10, 0, Math.PI * 2);
    c.fill();
  }

  if (e.kind === 'boss') {
    const bx = cx - 48;
    const by = e.y - 22;
    c.fillStyle = PALETTE.ink;
    c.beginPath();
    c.roundRect(bx - 2, by - 2, 100, 13, 4);
    c.fill();
    c.fillStyle = '#3B3931';
    c.fillRect(bx, by, 96, 9);
    c.fillStyle = PALETTE.orange;
    c.fillRect(bx, by, 96 * clamp(e.hp / e.maxHp, 0, 1), 9);
  }
}

function drawShot(c: CanvasRenderingContext2D, s: WaterShot): void {
  c.save();
  c.translate(s.x, s.y);
  if (s.fromPlayer) {
    const st = 1.28 + Math.sin(s.wobble) * 0.14;
    c.rotate(Math.atan2(s.vy, s.vx));
    c.scale(st, 1 / Math.sqrt(st));
    c.beginPath();
    c.arc(0, 0, s.radius, 0, Math.PI * 2);
    c.fillStyle = s.power > 1 ? '#0EA5E9' : PALETTE.waterCore;
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = PALETTE.ink;
    c.stroke();
    c.beginPath();
    c.arc(-3, -3, s.radius * 0.42, 0, Math.PI * 2);
    c.fillStyle = PALETTE.waterLight;
    c.fill();
  } else {
    c.beginPath();
    c.arc(0, 0, s.radius, 0, Math.PI * 2);
    c.fillStyle = PALETTE.orange;
    c.fill();
    c.lineWidth = 2.5;
    c.strokeStyle = PALETTE.ink;
    c.stroke();
    c.beginPath();
    c.arc(0, 0, s.radius * 0.45, 0, Math.PI * 2);
    c.fillStyle = '#FEF08A';
    c.fill();
  }
  c.restore();
}

function drawPickup(c: CanvasRenderingContext2D, item: PickupEntity, t: number): void {
  if (item.age > item.maxAge - 2 && Math.floor(t * 12) % 2 === 0) return;
  c.save();
  c.translate(item.x, item.y + (item.onGround ? Math.sin(t * 5.2 + item.bobPhase) * 3.5 : 0));
  c.strokeStyle = PALETTE.ink;
  c.lineWidth = 2.6;
  c.font = '800 12px "Bricolage Grotesque", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';

  if (item.kind === 'speed' || item.kind === 'power' || item.kind === 'range') {
    c.fillStyle = item.kind === 'speed' ? PALETTE.crimson : item.kind === 'power' ? PALETTE.waterCore : PALETTE.gold;
    c.beginPath();
    c.roundRect(-12, -8, 24, 22, 8);
    c.fill();
    c.stroke();
    c.fillStyle = PALETTE.cream;
    c.fillRect(-5, -15, 10, 8);
    c.strokeRect(-5, -15, 10, 8);
    c.fillStyle = item.kind === 'range' ? PALETTE.ink : PALETTE.cream;
    c.fillText(item.kind === 'speed' ? 'S' : item.kind === 'power' ? 'P' : 'R', 0, 3.5);
  } else if (item.kind === 'chai') {
    c.fillStyle = '#DCFCE7';
    c.beginPath();
    c.arc(0, 0, 15, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = PALETTE.emerald;
    c.fillText('+1', 0, 0.5);
  } else {
    c.fillStyle = PALETTE.gold;
    c.beginPath();
    c.arc(0, 0, 13, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = PALETTE.ink;
    c.fillRect(-7, -3, 6, 4.5);
    c.fillRect(1, -3, 6, 4.5);
  }
  c.restore();
}

function drawParticles(c: CanvasRenderingContext2D, particles: SplashParticle[]): void {
  for (const pt of particles) {
    if (!pt.active) continue;
    const t = pt.life / pt.maxLife;
    c.save();
    c.globalAlpha = 1 - t * t;
    c.translate(pt.x, pt.y);
    c.rotate(pt.rotation);
    const sc = pt.shape === 'bubble' ? 0.75 + t * 0.45 : 1 - t * 0.45;
    c.scale(sc, sc);
    if (pt.shape === 'star') {
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? pt.size : pt.size * 0.42;
        const a = (i / 8) * Math.PI * 2;
        if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath();
      c.fillStyle = pt.color;
      c.fill();
      c.lineWidth = 1.6;
      c.strokeStyle = pt.stroke;
      c.stroke();
    } else if (pt.shape === 'bubble') {
      c.beginPath();
      c.arc(0, 0, pt.size, 0, Math.PI * 2);
      c.fillStyle = 'rgba(224,247,255,0.55)';
      c.fill();
      c.lineWidth = 1.8;
      c.strokeStyle = PALETTE.waterDeep;
      c.stroke();
    } else {
      c.beginPath();
      c.arc(0, 0, pt.size, 0, Math.PI * 2);
      c.fillStyle = pt.color;
      c.fill();
    }
    c.restore();
  }
}

function drawSpeech(c: CanvasRenderingContext2D, s: SpeechPop): void {
  const enter = s.age < 0.12 ? easeOutBack(s.age / 0.12) : 1;
  const exit = s.age > s.maxAge - 0.16 ? clamp((s.maxAge - s.age) / 0.16, 0, 1) : 1;
  c.save();
  c.translate(s.x, s.y);
  c.rotate(s.tilt);
  c.scale(enter, enter);
  c.globalAlpha = exit;

  const font =
    s.tone === 'gold'
      ? '800 17px "Bricolage Grotesque", sans-serif'
      : '800 14.5px "Bricolage Grotesque", sans-serif';
  c.font = font;
  const w1 = c.measureText(s.text).width;
  c.font = '700 10.5px "JetBrains Mono", monospace';
  const w2 = s.subtext ? c.measureText(s.subtext).width : 0;
  const bw = Math.max(w1, w2) + 22;
  const bh = s.subtext ? 38 : 28;
  const bg =
    s.tone === 'gold'
      ? PALETTE.gold
      : s.tone === 'aqua'
        ? PALETTE.waterLight
        : s.tone === 'alert'
          ? PALETTE.crimson
          : PALETTE.cream;

  c.fillStyle = PALETTE.ink;
  c.beginPath();
  c.roundRect(-bw * 0.5 + 2.5, -bh * 0.5 + 2.5, bw, bh, 8);
  c.fill();
  c.fillStyle = bg;
  c.strokeStyle = PALETTE.ink;
  c.lineWidth = 2.4;
  c.beginPath();
  c.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 8);
  c.fill();
  c.stroke();

  c.font = font;
  c.fillStyle = s.tone === 'alert' ? PALETTE.cream : PALETTE.ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(s.text, 0, s.subtext ? -5 : 0.5);
  if (s.subtext) {
    c.font = '700 10.5px "JetBrains Mono", monospace';
    c.fillStyle = s.tone === 'alert' ? '#FFE4E4' : 'rgba(26,29,26,0.78)';
    c.fillText(s.subtext, 0, 10);
  }
  c.restore();
}
