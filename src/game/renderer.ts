import { DOOR_WIDTH, ROOM_HEIGHT, ROOM_WIDTH, STAGES, WALL_THICKNESS } from './data';
import type { BossId, EnemyArchetype, ObstacleRect, RoomNode, StageDefinition, WoundState } from './types';

export interface RenderEnemyView {
  archetype: EnemyArchetype | 'boss';
  bossId?: BossId;
  isBoss: boolean;
  x: number;
  y: number;
  radius: number;
  color: string;
  accent: string;
  facing: number;
  hitFlash: number;
  walkCycle: number;
  woundState: WoundState;
  woundTimer: number;
  stunTimer: number;
  hp: number;
  maxHp: number;
  isDead: boolean;
  koTimer: number;
  telegraphTimer: number;
  telegraphDuration: number;
  telegraphKind: string;
  aimAngle: number;
  bossPhase: 1 | 2;
}

export interface RenderPlayerView {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  facing: number;
  walkDist: number;
  scaleX: number;
  scaleY: number;
  invulnTimer: number;
  hitFlash: number;
  armor: number;
  ecstasyTimer: number;
}

export interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

export function createAmbientMotes(count = 26): AmbientMote[] {
  const out: AmbientMote[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      x: WALL_THICKNESS + Math.random() * (ROOM_WIDTH - WALL_THICKNESS * 2),
      y: WALL_THICKNESS + Math.random() * (ROOM_HEIGHT - WALL_THICKNESS * 2),
      vx: 6 + Math.random() * 10,
      vy: -5 - Math.random() * 9,
      size: 1.2 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return out;
}

function hash2d(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Pre-renders the detailed static gothic stone walls, weathered flagstones,
 * ornate crimson/gold cathedral carpet, rose-window floor inlay, wall sconces,
 * and stained-glass light shafts onto an offscreen canvas ONCE per room entry.
 * Blitting this cache costs a single drawImage() per frame!
 */
export function renderStaticRoomToCache(
  cacheCanvas: HTMLCanvasElement,
  stage: StageDefinition,
  room: RoomNode
): void {
  cacheCanvas.width = ROOM_WIDTH;
  cacheCanvas.height = ROOM_HEIGHT;
  const ctx = cacheCanvas.getContext('2d');
  if (!ctx) return;

  const seed = stage.index * 97 + room.gx * 13 + room.gy * 31;
  const fx = WALL_THICKNESS;
  const fy = WALL_THICKNESS;
  const fw = ROOM_WIDTH - WALL_THICKNESS * 2;
  const fh = ROOM_HEIGHT - WALL_THICKNESS * 2;

  // 1. Deep obsidian outer border & carved ashlar stone walls
  ctx.fillStyle = stage.wallColor;
  ctx.fillRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);

  // Ashlar stone blocks along all 4 walls
  const brickW = 48;
  const brickH = 29;
  for (let row = 0; row < 2; row++) {
    for (let bx = 0; bx < ROOM_WIDTH; bx += brickW) {
      const ox = row % 2 === 1 ? -brickW / 2 : 0;
      const vTop = hash2d(bx, row, seed);
      ctx.fillStyle = vTop > 0.5 ? 'rgba(255, 240, 235, 0.045)' : 'rgba(0, 0, 0, 0.14)';
      // North wall bricks
      ctx.fillRect(bx + ox + 1, row * brickH + 1, brickW - 2, brickH - 2);
      // South wall bricks
      ctx.fillRect(bx + ox + 1, ROOM_HEIGHT - WALL_THICKNESS + row * brickH + 1, brickW - 2, brickH - 2);
    }
  }
  for (let col = 0; col < 2; col++) {
    for (let by = WALL_THICKNESS; by < ROOM_HEIGHT - WALL_THICKNESS; by += brickW) {
      const oy = col % 2 === 1 ? -brickW / 2 : 0;
      const vSide = hash2d(col, by, seed + 5);
      ctx.fillStyle = vSide > 0.5 ? 'rgba(255, 240, 235, 0.04)' : 'rgba(0, 0, 0, 0.15)';
      ctx.fillRect(col * brickH + 1, by + oy + 1, brickH - 2, brickW - 2);
      ctx.fillRect(ROOM_WIDTH - WALL_THICKNESS + col * brickH + 1, by + oy + 1, brickH - 2, brickW - 2);
    }
  }

  // Ornate beveled outer & inner stone molding
  ctx.strokeStyle = '#140D0D';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, ROOM_WIDTH - 4, ROOM_HEIGHT - 4);
  ctx.strokeStyle = stage.wallTrim;
  ctx.lineWidth = 2;
  ctx.strokeRect(7, 7, ROOM_WIDTH - 14, ROOM_HEIGHT - 14);

  // 2. Cathedral Flagstone Floor with weathered variation & stone cracks
  ctx.fillStyle = stage.floorColor;
  ctx.fillRect(fx, fy, fw, fh);

  const tile = 54;
  const cols = Math.ceil(fw / tile);
  const rows = Math.ceil(fh / tile);
  for (let gx = 0; gx < cols; gx++) {
    for (let gy = 0; gy < rows; gy++) {
      const rx = fx + gx * tile;
      const ry = fy + gy * tile;
      const tw = Math.min(tile, fx + fw - rx);
      const th = Math.min(tile, fy + fh - ry);
      const n = hash2d(gx, gy, seed + 19);

      if ((gx + gy) % 2 === 0) {
        ctx.fillStyle = stage.floorTileAlt;
        ctx.fillRect(rx, ry, tw, th);
      }

      // Subtle stone wear / moss / blood patina
      if (n > 0.72) {
        ctx.fillStyle = 'rgba(255, 248, 245, 0.025)';
        ctx.fillRect(rx + 2, ry + 2, tw - 4, th - 4);
      } else if (n < 0.22) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
        ctx.fillRect(rx + 2, ry + 2, tw - 4, th - 4);
      }

      // Mortar groove lines
      ctx.strokeStyle = 'rgba(8, 5, 5, 0.34)';
      ctx.lineWidth = 1;
      ctx.strokeRect(rx + 0.5, ry + 0.5, tw - 1, th - 1);

      // Occasional fine stone crack
      if (n > 0.84) {
        ctx.strokeStyle = 'rgba(10, 6, 6, 0.45)';
        ctx.beginPath();
        ctx.moveTo(rx + tw * 0.2, ry + th * 0.25);
        ctx.lineTo(rx + tw * 0.48, ry + th * 0.52);
        ctx.lineTo(rx + tw * 0.72, ry + th * 0.44);
        ctx.stroke();
      }
    }
  }

  // 3. Ornate Gothic Velvet Carpet Runner + Rose-Window Floor Medallion
  const cx = ROOM_WIDTH / 2;
  const cy = ROOM_HEIGHT / 2;
  const carpetColor = stage.carpetColor;
  const carpetTrim = stage.carpetTrim;

  // Cross runners leading toward existing doors
  const runnerHalf = 42;
  ctx.fillStyle = carpetColor;
  if (room.doors.north) ctx.fillRect(cx - runnerHalf, fy + 6, runnerHalf * 2, cy - fy);
  if (room.doors.south) ctx.fillRect(cx - runnerHalf, cy, runnerHalf * 2, fy + fh - cy - 6);
  if (room.doors.west) ctx.fillRect(fx + 6, cy - runnerHalf, cx - fx, runnerHalf * 2);
  if (room.doors.east) ctx.fillRect(cx, cy - runnerHalf, fx + fw - cx - 6, runnerHalf * 2);

  // Gold embroidered runner border stripes
  ctx.strokeStyle = carpetTrim;
  ctx.lineWidth = 1.5;
  if (room.doors.north) {
    ctx.beginPath();
    ctx.moveTo(cx - runnerHalf + 5, fy + 8);
    ctx.lineTo(cx - runnerHalf + 5, cy - 82);
    ctx.moveTo(cx + runnerHalf - 5, fy + 8);
    ctx.lineTo(cx + runnerHalf - 5, cy - 82);
    ctx.stroke();
  }
  if (room.doors.south) {
    ctx.beginPath();
    ctx.moveTo(cx - runnerHalf + 5, cy + 82);
    ctx.lineTo(cx - runnerHalf + 5, fy + fh - 8);
    ctx.moveTo(cx + runnerHalf - 5, cy + 82);
    ctx.lineTo(cx + runnerHalf - 5, fy + fh - 8);
    ctx.stroke();
  }
  if (room.doors.west) {
    ctx.beginPath();
    ctx.moveTo(fx + 8, cy - runnerHalf + 5);
    ctx.lineTo(cx - 82, cy - runnerHalf + 5);
    ctx.moveTo(fx + 8, cy + runnerHalf - 5);
    ctx.lineTo(cx - 82, cy + runnerHalf - 5);
    ctx.stroke();
  }
  if (room.doors.east) {
    ctx.beginPath();
    ctx.moveTo(cx + 82, cy - runnerHalf + 5);
    ctx.lineTo(fx + fw - 8, cy - runnerHalf + 5);
    ctx.moveTo(cx + 82, cy + runnerHalf - 5);
    ctx.lineTo(fx + fw - 8, cy + runnerHalf - 5);
    ctx.stroke();
  }

  // Central Rose-Window Gothic Medallion (inspired by user's stained glass cathedral art!)
  const medR = room.kind === 'boss' ? 142 : 104;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = room.kind === 'boss' ? 'rgba(122, 0, 18, 0.22)' : 'rgba(22, 14, 15, 0.36)';
  ctx.beginPath();
  ctx.arc(0, 0, medR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = room.kind === 'boss' ? 'rgba(200, 34, 49, 0.45)' : carpetTrim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, medR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, medR * 0.84, 0, Math.PI * 2);
  ctx.stroke();

  // 8-petal gothic compass inlay
  ctx.strokeStyle = room.kind === 'boss' ? 'rgba(200, 155, 60, 0.25)' : 'rgba(200, 155, 60, 0.16)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (medR * 0.26), Math.sin(a) * (medR * 0.26));
    ctx.lineTo(Math.cos(a) * (medR * 0.84), Math.sin(a) * (medR * 0.84));
    ctx.stroke();
  }
  ctx.restore();

  // 4. Deep Wall Cast Shadow along north & west interior ledges (adds crisp 2.5D depth!)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.fillRect(fx, fy, fw, 18);
  ctx.fillRect(fx, fy, 14, fh);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(fx, fy + fh - 10, fw, 10);
  ctx.fillRect(fx + fw - 10, fy, 10, fh);

  // Inner stone trim border
  ctx.strokeStyle = stage.wallTrim;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(fx, fy, fw, fh);

  // 5. Decorative Wall Buttress Pillars & Sconces
  const sconceXs = [210, ROOM_WIDTH - 210];
  for (const sx of sconceXs) {
    // North wall buttress + brass torch bracket
    ctx.fillStyle = '#241818';
    ctx.fillRect(sx - 14, 10, 28, WALL_THICKNESS - 10);
    ctx.strokeStyle = stage.wallTrim;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx - 14, 10, 28, WALL_THICKNESS - 10);

    // Warm sconce glow on floor below
    ctx.fillStyle = 'rgba(235, 168, 72, 0.11)';
    ctx.beginPath();
    ctx.arc(sx, WALL_THICKNESS + 14, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#C89B3C';
    ctx.beginPath();
    ctx.arc(sx, WALL_THICKNESS - 10, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF2BE';
    ctx.beginPath();
    ctx.arc(sx, WALL_THICKNESS - 12, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Stained-Glass Cathedral Light Shafts
  ctx.save();
  ctx.fillStyle = stage.accentLight;
  ctx.beginPath();
  ctx.moveTo(fx + 100, fy);
  ctx.lineTo(fx + 255, fy);
  ctx.lineTo(fx + 435, fy + fh);
  ctx.lineTo(fx + 235, fy + fh);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(fx + fw - 275, fy);
  ctx.lineTo(fx + fw - 145, fy);
  ctx.lineTo(fx + fw - 35, fy + fh);
  ctx.lineTo(fx + fw - 190, fy + fh);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 7. Start Room Diegetic Carved Inscription
  if (room.kind === 'start') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 248, 247, 0.48)';
    ctx.font = '700 18px "Cormorant Infant", serif';
    ctx.fillText(`MISSÃO ${stage.roman} · ${stage.name.toUpperCase()}`, cx, cy - 118);

    ctx.font = '500 12px "Spline Sans Mono", monospace';
    ctx.fillStyle = 'rgba(255, 159, 154, 0.76)';
    ctx.fillText('1. MORDER  →  Abre Ferida + Rouba Sangue', cx, cy + 124);
    ctx.fillStyle = 'rgba(114, 200, 223, 0.82)';
    ctx.fillText('2. LAMBER  →  Sela Ferida + Armadura + Sede', cx, cy + 146);
    ctx.fillStyle = 'rgba(200, 155, 60, 0.68)';
    ctx.fillText('Chefe: ' + stage.bossName + ' · ' + stage.bossTitle, cx, cy + 168);
    ctx.restore();
  }

  // Subtle corner darkening baked into cache (zero per-frame gradient cost!)
  ctx.save();
  ctx.strokeStyle = 'rgba(10, 6, 6, 0.28)';
  ctx.lineWidth = 36;
  ctx.strokeRect(fx + 18, fy + 18, fw - 36, fh - 36);
  ctx.restore();
}

export function drawGothicObstacle(
  ctx: CanvasRenderingContext2D,
  o: ObstacleRect,
  ambientTime: number
): void {
  ctx.save();
  // Cast floor shadow toward bottom-right
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.roundRect(o.x + 6, o.y + 8, o.w, o.h, 5);
  ctx.fill();

  if (o.kind === 'candelabra') {
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    const flicker = 0.91 + Math.sin(ambientTime * 11 + o.x) * 0.09;

    // Warm candle halo rings
    ctx.fillStyle = 'rgba(235, 175, 72, 0.085)';
    ctx.beginPath();
    ctx.arc(cx, cy, 74 * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(235, 175, 72, 0.16)';
    ctx.beginPath();
    ctx.arc(cx, cy, 38 * flicker, 0, Math.PI * 2);
    ctx.fill();

    // Wrought-iron base & gold filigree ring
    ctx.fillStyle = '#2B1F1B';
    ctx.beginPath();
    ctx.arc(cx, cy, o.w * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C89B3C';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3 wax candle cups + layered amber/white flames
    const flames = [
      { dx: -7, dy: -5 },
      { dx: 7, dy: -5 },
      { dx: 0, dy: 7 },
    ];
    for (const f of flames) {
      ctx.fillStyle = '#E8DCC8';
      ctx.beginPath();
      ctx.arc(cx + f.dx, cy + f.dy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(cx + f.dx, cy + f.dy - 1, 3.6 * flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF7D1';
      ctx.beginPath();
      ctx.arc(cx + f.dx, cy + f.dy - 1.5, 1.9 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (o.kind === 'altar') {
    // Carved stone altar slab
    ctx.fillStyle = '#38292A';
    ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = '#4B3738';
    ctx.fillRect(o.x + 3, o.y + 3, o.w - 6, o.h - 10);
    ctx.strokeStyle = '#1E1414';
    ctx.lineWidth = 2;
    ctx.strokeRect(o.x, o.y, o.w, o.h);

    // Velvet crimson cloth with gold embroidery + golden chalice
    ctx.fillStyle = '#7A0012';
    ctx.fillRect(o.x + 10, o.y + 4, o.w - 20, o.h - 8);
    ctx.strokeStyle = '#C89B3C';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(o.x + 12, o.y + 6, o.w - 24, o.h - 12);

    ctx.fillStyle = '#C89B3C';
    ctx.beginPath();
    ctx.arc(o.x + o.w / 2, o.y + o.h / 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9E1B24';
    ctx.beginPath();
    ctx.arc(o.x + o.w / 2, o.y + o.h / 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Fluted 2.5D gothic stone pillar with top cornice bevel
    ctx.fillStyle = '#322526';
    ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = '#4A3839';
    ctx.fillRect(o.x + 3, o.y + 2, o.w - 6, o.h - 9);
    ctx.fillStyle = '#5D4849';
    ctx.fillRect(o.x + 7, o.y + 5, o.w - 14, o.h - 17);
    // Subtle gold inlay square
    ctx.strokeStyle = 'rgba(200, 155, 60, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(o.x + 9, o.y + 7, o.w - 18, o.h - 21);
    ctx.strokeStyle = '#191111';
    ctx.lineWidth = 2;
    ctx.strokeRect(o.x, o.y, o.w, o.h);
  }
  ctx.restore();
}

export function drawLordeVesper(
  ctx: CanvasRenderingContext2D,
  p: RenderPlayerView,
  ambientTime: number
): void {
  ctx.save();
  ctx.translate(p.x, p.y);

  // Shadow Armor hex-rune barrier
  if (p.armor > 0) {
    ctx.strokeStyle = 'rgba(114, 200, 223, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(114, 200, 223, 0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 11, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Êxtase Carmesim golden-blood aura
  if (p.ecstasyTimer > 0) {
    const pulse = Math.sin(ambientTime * 15) * 2.5;
    ctx.strokeStyle = 'rgba(200, 155, 60, 0.9)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 12 + pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 17, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (p.invulnTimer > 0 && Math.floor(ambientTime * 18) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  const bob = Math.sin(p.walkDist * 0.14) * 2.3;
  ctx.translate(0, bob);
  ctx.scale(p.scaleX, p.scaleY);

  // Dynamic cape billow trailing opposite facing + velocity
  const backAngle = p.facing + Math.PI;
  const flutter = Math.sin(ambientTime * 8 + p.walkDist * 0.08) * 0.14;
  const flash = p.hitFlash > 0;

  // Outer obsidian cape silhouette
  ctx.fillStyle = flash ? '#FFF8F7' : '#1E1113';
  ctx.beginPath();
  ctx.moveTo(Math.cos(backAngle - 1.1) * 12, Math.sin(backAngle - 1.1) * 12);
  ctx.lineTo(Math.cos(backAngle - 0.62 + flutter) * 29, Math.sin(backAngle - 0.62 + flutter) * 29);
  ctx.lineTo(Math.cos(backAngle + flutter * 0.6) * 34, Math.sin(backAngle + flutter * 0.6) * 34);
  ctx.lineTo(Math.cos(backAngle + 0.62 + flutter) * 29, Math.sin(backAngle + 0.62 + flutter) * 29);
  ctx.lineTo(Math.cos(backAngle + 1.1) * 12, Math.sin(backAngle + 1.1) * 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F0809';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Inner crimson velvet cape lining
  ctx.fillStyle = flash ? '#FFF8F7' : '#8A0819';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(backAngle - 0.45 + flutter) * 23, Math.sin(backAngle - 0.45 + flutter) * 23);
  ctx.lineTo(Math.cos(backAngle + flutter * 0.5) * 27, Math.sin(backAngle + flutter * 0.5) * 27);
  ctx.lineTo(Math.cos(backAngle + 0.45 + flutter) * 23, Math.sin(backAngle + 0.45 + flutter) * 23);
  ctx.closePath();
  ctx.fill();

  // Armored Gothic Shoulders / Coat
  const perpX = -Math.sin(p.facing);
  const perpY = Math.cos(p.facing);
  ctx.fillStyle = flash ? '#FFF8F7' : '#2C1D20';
  ctx.beginPath();
  ctx.ellipse(0, 0, p.radius, p.radius * 0.88, p.facing + Math.PI / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9E1B24';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Pauldrons + gold vampire brooch clasp
  ctx.fillStyle = flash ? '#FFF8F7' : '#3E2B2E';
  ctx.beginPath();
  ctx.arc(perpX * 11, perpY * 11, 6.5, 0, Math.PI * 2);
  ctx.arc(-perpX * 11, -perpY * 11, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#C89B3C';
  ctx.beginPath();
  ctx.arc(Math.cos(p.facing) * 9, Math.sin(p.facing) * 9, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // High pointed vampire collar behind head
  ctx.fillStyle = '#7A0012';
  ctx.beginPath();
  ctx.moveTo(Math.cos(backAngle - 0.85) * 14, Math.sin(backAngle - 0.85) * 14 - 3);
  ctx.lineTo(Math.cos(backAngle) * 15, Math.sin(backAngle) * 15 - 6);
  ctx.lineTo(Math.cos(backAngle + 0.85) * 14, Math.sin(backAngle + 0.85) * 14 - 3);
  ctx.closePath();
  ctx.fill();

  // Pale aristocratic head
  const hx = Math.cos(p.facing) * 2.5;
  const hy = Math.sin(p.facing) * 2.5 - 2;
  ctx.fillStyle = '#EFE3E1';
  ctx.beginPath();
  ctx.arc(hx, hy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1B1112';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Swept obsidian hair with widow's peak
  ctx.fillStyle = '#140D0E';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(backAngle) * 3.5, hy + Math.sin(backAngle) * 3.5 - 1, 9.2, 0, Math.PI * 2);
  ctx.fill();

  // Glowing crimson eyes
  const ex = hx + Math.cos(p.facing) * 5.2;
  const ey = hy + Math.sin(p.facing) * 5.2;
  ctx.fillStyle = p.ecstasyTimer > 0 ? '#FFD166' : '#FF2E3D';
  ctx.beginPath();
  ctx.arc(ex + perpX * 3.4, ey + perpY * 3.4, 2.3, 0, Math.PI * 2);
  ctx.arc(ex - perpX * 3.4, ey - perpY * 3.4, 2.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawGothicEnemy(
  ctx: CanvasRenderingContext2D,
  e: RenderEnemyView,
  ambientTime: number
): void {
  ctx.save();
  if (e.isDead) {
    ctx.globalAlpha = Math.max(0, e.koTimer / (e.isBoss ? 0.65 : 0.34));
  }

  // Telegraph ground cues BEFORE active hitboxes
  if (e.telegraphTimer > 0 && !e.isDead) {
    const ratio = 1 - e.telegraphTimer / Math.max(0.01, e.telegraphDuration);
    if (
      e.telegraphKind === 'charge' ||
      e.telegraphKind === 'sniper' ||
      e.telegraphKind === 'halberd' ||
      e.telegraphKind === 'sword_dash'
    ) {
      ctx.strokeStyle =
        e.telegraphKind === 'sniper' ? 'rgba(226, 200, 144, 0.8)' : 'rgba(200, 34, 49, 0.76)';
      ctx.lineWidth = e.telegraphKind === 'sniper' ? 2 : 6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(e.aimAngle) * 260, e.y + Math.sin(e.aimAngle) * 260);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (
      e.telegraphKind === 'silver_nova' ||
      e.telegraphKind === 'shoot' ||
      e.telegraphKind === 'teleport'
    ) {
      ctx.strokeStyle = 'rgba(255, 159, 154, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 10 + ratio * 28, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Floor status ring indicating MORDER vs LAMBER timing!
  if (!e.isDead) {
    if (e.woundState === 'wounded') {
      const pulse = 1 + Math.sin(ambientTime * 10) * 0.1;
      ctx.strokeStyle = '#72C8DF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, (e.radius + 8) * pulse, 0, Math.PI * 2);
      ctx.stroke();

      const frac = Math.max(0, e.woundTimer / 5.5);
      ctx.strokeStyle = '#C82231';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
    } else if (e.woundState === 'silver_guard') {
      ctx.strokeStyle = '#DCE6EE';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = ambientTime * 1.6 + (k * Math.PI) / 3;
        const px = e.x + Math.cos(a) * (e.radius + 10);
        const py = e.y + Math.sin(a) * (e.radius + 10);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    } else if (e.woundState === 'frenzied') {
      ctx.strokeStyle = '#BA1A1A';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(e.x, e.y + e.radius * 0.85, e.radius * 0.9, e.radius * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = Math.sin(e.walkCycle) * 2.2;
  ctx.translate(e.x, e.y + bob);

  const flash = e.hitFlash > 0;
  const fx = Math.cos(e.facing);
  const fy = Math.sin(e.facing);
  const px = -fy;
  const py = fx;

  // Bespoke Weapon / Silhouette per Archetype & Boss
  if (e.isBoss) {
    // Phase II crimson crown ring
    if (e.bossPhase === 2) {
      ctx.strokeStyle = 'rgba(200, 155, 60, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Flowing boss cape
    const ba = e.facing + Math.PI;
    ctx.fillStyle = flash ? '#FFF8F7' : e.bossId === 'malakor' ? '#7A0012' : '#231719';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ba - 0.65) * (e.radius + 16), Math.sin(ba - 0.65) * (e.radius + 16));
    ctx.lineTo(Math.cos(ba) * (e.radius + 22), Math.sin(ba) * (e.radius + 22));
    ctx.lineTo(Math.cos(ba + 0.65) * (e.radius + 16), Math.sin(ba + 0.65) * (e.radius + 16));
    ctx.closePath();
    ctx.fill();

    // Boss weapon extending forward
    ctx.strokeStyle = e.bossId === 'malakor' ? '#C82231' : '#DCE6EE';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(px * 16, py * 16);
    ctx.lineTo(px * 16 + fx * (e.radius + 20), py * 16 + fy * (e.radius + 20));
    ctx.stroke();
  } else if (e.archetype === 'cathedral_guard' || e.archetype === 'dawn_knight') {
    // Halberd or Tower Shield
    if (e.archetype === 'dawn_knight') {
      ctx.fillStyle = '#DCE6EE';
      ctx.strokeStyle = '#C89B3C';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx * (e.radius * 0.72), fy * (e.radius * 0.72), 11, e.facing - 1.1, e.facing + 1.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Halberd pole + silver lantern
      ctx.strokeStyle = '#B8A89A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px * 11 - fx * 10, py * 11 - fy * 10);
      ctx.lineTo(px * 11 + fx * 28, py * 11 + fy * 28);
      ctx.stroke();
      ctx.fillStyle = '#FFE9A3';
      ctx.beginPath();
      ctx.arc(-px * 13 + fx * 8, -py * 13 + fy * 8, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.archetype === 'crossbow_inquisitor') {
    // Crossbow T-frame
    ctx.strokeStyle = '#C89B3C';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(fx * 8, fy * 8);
    ctx.lineTo(fx * 25, fy * 25);
    ctx.moveTo(fx * 19 + px * 11, fy * 19 + py * 11);
    ctx.lineTo(fx * 19 - px * 11, fy * 19 - py * 11);
    ctx.stroke();
  } else if (e.archetype === 'blood_hound') {
    // Elongated hound body + ears
    ctx.fillStyle = flash ? '#FFF8F7' : e.color;
    ctx.beginPath();
    ctx.ellipse(-fx * 4, -fy * 4, e.radius * 1.25, e.radius * 0.78, e.facing, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#140E0E';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (e.archetype === 'plague_alchemist') {
    // Glowing alchemical flask in hand
    ctx.fillStyle = '#A8D8A0';
    ctx.beginPath();
    ctx.arc(px * 12 + fx * 10, py * 12 + fy * 10, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1C2E20';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (e.archetype === 'eclipse_wraith') {
    // Spectral orbiting halo arcs
    ctx.strokeStyle = 'rgba(142, 216, 242, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 5, ambientTime * 2, ambientTime * 2 + Math.PI * 1.2);
    ctx.stroke();
  } else if (e.archetype === 'blood_zealot') {
    // Twin curved crimson blades
    ctx.strokeStyle = '#FF9F9A';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(px * 12 * side, py * 12 * side);
      ctx.lineTo(px * 14 * side + fx * 22, py * 14 * side + fy * 22);
      ctx.stroke();
    }
  }

  // Main armored/robed torso
  if (e.archetype !== 'blood_hound') {
    ctx.fillStyle = flash ? '#FFF8F7' : e.color;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#140E0E';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Rim highlight arc on upper-left
    ctx.strokeStyle = 'rgba(255, 248, 247, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius - 2.5, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
  }

  // Head / Helmet / Hood / Boss Crown
  ctx.fillStyle = flash ? '#FFF8F7' : e.accent;
  if (e.isBoss) {
    // Regal jagged boss crown
    ctx.beginPath();
    ctx.moveTo(-e.radius * 0.7, -e.radius * 0.42);
    ctx.lineTo(-e.radius * 0.36, -e.radius * 1.15);
    ctx.lineTo(0, -e.radius * 0.65);
    ctx.lineTo(e.radius * 0.36, -e.radius * 1.15);
    ctx.lineTo(e.radius * 0.7, -e.radius * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#140E0E';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (
    e.archetype === 'incense_acolyte' ||
    e.archetype === 'ash_nun' ||
    e.archetype === 'plague_alchemist' ||
    e.archetype === 'eclipse_wraith'
  ) {
    // Pointed gothic hood
    ctx.beginPath();
    ctx.arc(0, -2, e.radius * 0.56, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Steel helm or mask
    ctx.beginPath();
    ctx.arc(fx * (e.radius * 0.35), fy * (e.radius * 0.35), e.radius * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing eyes
  const eyeBaseX = fx * (e.radius * 0.36);
  const eyeBaseY = fy * (e.radius * 0.36);
  ctx.fillStyle = e.woundState === 'wounded' ? '#FF9F9A' : e.isBoss ? '#FF2B3A' : '#FFF0B8';
  ctx.beginPath();
  ctx.arc(eyeBaseX + px * 4.5, eyeBaseY + py * 4.5, e.isBoss ? 3.5 : 2.3, 0, Math.PI * 2);
  ctx.arc(eyeBaseX - px * 4.5, eyeBaseY - py * 4.5, e.isBoss ? 3.5 : 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Overhead HP bar & crystal-clear Bite/Lick status cue
  if (!e.isDead) {
    const bw = e.isBoss ? 68 : 40;
    const by = -e.radius - 18;
    ctx.fillStyle = 'rgba(18, 12, 12, 0.9)';
    ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, 7);
    ctx.fillStyle = e.woundState === 'wounded' ? '#72C8DF' : '#9E1B24';
    ctx.fillRect(-bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 5);

    ctx.font = '600 10px "Spline Sans Mono", monospace';
    ctx.textAlign = 'center';
    if (e.woundState === 'wounded') {
      ctx.fillStyle = '#72C8DF';
      ctx.fillText('LAMBA!', 0, by - 5);
    } else if (e.woundState === 'silver_guard') {
      ctx.fillStyle = '#DCE6EE';
      ctx.fillText('PRATA!', 0, by - 5);
    } else if (e.stunTimer > 0) {
      ctx.fillStyle = '#C89B3C';
      ctx.fillText('ATORDOADO', 0, by - 5);
    }
  }

  ctx.restore();
}

export function drawEnhancedSlash(
  ctx: CanvasRenderingContext2D,
  kind: 'bite' | 'lick' | 'shockwave' | 'silver_ring',
  x: number,
  y: number,
  angle: number,
  radius: number,
  frac: number,
  color: string
): void {
  ctx.save();
  ctx.globalAlpha = frac;
  ctx.translate(x, y);

  if (kind === 'bite') {
    ctx.rotate(angle);
    // Double crimson jaw arcs
    ctx.strokeStyle = '#9E1B24';
    ctx.lineWidth = 9 * frac;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.72, -0.92, 0.92);
    ctx.stroke();

    ctx.strokeStyle = '#FF9F9A';
    ctx.lineWidth = 3.5 * frac;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.74, -0.82, 0.82);
    ctx.stroke();

    // 4 sharp vampire fangs snapping shut!
    const snap = (1 - frac) * 18;
    ctx.fillStyle = '#FFF8F7';
    ctx.strokeStyle = '#38090F';
    ctx.lineWidth = 1.2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(radius * 0.34, side * (25 - snap));
      ctx.lineTo(radius * 0.72, side * (5 - snap * 0.25));
      ctx.lineTo(radius * 0.22, side * (11 - snap * 0.45));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(radius * 0.14, side * (19 - snap * 0.7));
      ctx.lineTo(radius * 0.42, side * (7 - snap * 0.3));
      ctx.lineTo(radius * 0.06, side * (10 - snap * 0.4));
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'lick') {
    ctx.rotate(angle);
    ctx.strokeStyle = 'rgba(0, 88, 113, 0.75)';
    ctx.lineWidth = 12 * frac;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (1.06 - frac * 0.16), -1.1, 1.1);
    ctx.stroke();

    ctx.strokeStyle = '#72C8DF';
    ctx.lineWidth = 5 * frac;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (1.08 - frac * 0.2), -1.05, 1.05);
    ctx.stroke();

    ctx.strokeStyle = '#FF9F9A';
    ctx.lineWidth = 2.5 * frac;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.76, -0.85, 0.85);
    ctx.stroke();
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = 4.5 * frac;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (1.15 - frac * 0.5), 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function updateAndDrawAmbientMotes(
  ctx: CanvasRenderingContext2D,
  motes: AmbientMote[],
  dt: number,
  ambientTime: number,
  stageIndex: number
): void {
  const color = STAGES[Math.min(stageIndex, STAGES.length - 1)]?.moteColor ?? '#F5D68B';
  ctx.save();
  ctx.fillStyle = color;
  for (const m of motes) {
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    if (m.x > ROOM_WIDTH - WALL_THICKNESS) m.x = WALL_THICKNESS + 4;
    if (m.y < WALL_THICKNESS) m.y = ROOM_HEIGHT - WALL_THICKNESS - 4;
    const alpha = 0.14 + (Math.sin(ambientTime * 2.2 + m.phase) + 1) * 0.16;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
