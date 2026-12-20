import { ALL_RELIC_IDS, ROOM_HEIGHT, ROOM_WIDTH, STAGES } from './data';
import type { Direction, DungeonFloor, ObstacleRect, RelicId, RoomKind, RoomNode } from './types';

const DIR_DELTAS: Record<Direction, { dx: number; dy: number; opp: Direction }> = {
  north: { dx: 0, dy: -1, opp: 'south' },
  south: { dx: 0, dy: 1, opp: 'north' },
  east: { dx: 1, dy: 0, opp: 'west' },
  west: { dx: -1, dy: 0, opp: 'east' },
};

const DIRS: Direction[] = ['north', 'south', 'east', 'west'];

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function keyOf(gx: number, gy: number): string {
  return `${gx},${gy}`;
}

export function buildRoomObstacles(kind: RoomKind, variant: number): ObstacleRect[] {
  if (kind === 'start') {
    return [
      { x: 185, y: 150, w: 34, h: 34, kind: 'candelabra' },
      { x: ROOM_WIDTH - 219, y: 150, w: 34, h: 34, kind: 'candelabra' },
      { x: 185, y: ROOM_HEIGHT - 184, w: 34, h: 34, kind: 'candelabra' },
      { x: ROOM_WIDTH - 219, y: ROOM_HEIGHT - 184, w: 34, h: 34, kind: 'candelabra' },
    ];
  }

  if (kind === 'relic' || kind === 'shrine') {
    return [
      { x: 240, y: 170, w: 36, h: 36, kind: 'candelabra' },
      { x: ROOM_WIDTH - 276, y: 170, w: 36, h: 36, kind: 'candelabra' },
      { x: 240, y: ROOM_HEIGHT - 206, w: 36, h: 36, kind: 'candelabra' },
      { x: ROOM_WIDTH - 276, y: ROOM_HEIGHT - 206, w: 36, h: 36, kind: 'candelabra' },
    ];
  }

  if (kind === 'boss') {
    return [
      { x: 190, y: 155, w: 48, h: 48, kind: 'pillar' },
      { x: ROOM_WIDTH - 238, y: 155, w: 48, h: 48, kind: 'pillar' },
      { x: 190, y: ROOM_HEIGHT - 203, w: 48, h: 48, kind: 'pillar' },
      { x: ROOM_WIDTH - 238, y: ROOM_HEIGHT - 203, w: 48, h: 48, kind: 'pillar' },
    ];
  }

  // 6 tactical combat room layouts (always preserving >= 160px doorway corridors and clean center)
  const layoutIdx = Math.abs(variant) % 6;
  if (layoutIdx === 0) {
    return [
      { x: 250, y: 180, w: 48, h: 48, kind: 'pillar' },
      { x: ROOM_WIDTH - 298, y: 180, w: 48, h: 48, kind: 'pillar' },
      { x: 250, y: ROOM_HEIGHT - 228, w: 48, h: 48, kind: 'pillar' },
      { x: ROOM_WIDTH - 298, y: ROOM_HEIGHT - 228, w: 48, h: 48, kind: 'pillar' },
    ];
  }
  if (layoutIdx === 1) {
    return [
      { x: 270, y: 266, w: 52, h: 68, kind: 'altar' },
      { x: ROOM_WIDTH - 322, y: 266, w: 52, h: 68, kind: 'altar' },
    ];
  }
  if (layoutIdx === 2) {
    return [
      { x: 210, y: 165, w: 44, h: 44, kind: 'candelabra' },
      { x: ROOM_WIDTH - 254, y: ROOM_HEIGHT - 209, w: 44, h: 44, kind: 'candelabra' },
      { x: ROOM_WIDTH - 254, y: 165, w: 44, h: 44, kind: 'pillar' },
      { x: 210, y: ROOM_HEIGHT - 209, w: 44, h: 44, kind: 'pillar' },
    ];
  }
  if (layoutIdx === 3) {
    return [
      { x: 310, y: 175, w: 46, h: 46, kind: 'pillar' },
      { x: ROOM_WIDTH - 356, y: ROOM_HEIGHT - 221, w: 46, h: 46, kind: 'pillar' },
    ];
  }
  if (layoutIdx === 4) {
    return [
      { x: 220, y: 272, w: 44, h: 56, kind: 'pillar' },
      { x: ROOM_WIDTH - 264, y: 272, w: 44, h: 56, kind: 'pillar' },
      { x: ROOM_WIDTH / 2 - 22, y: 168, w: 44, h: 36, kind: 'candelabra' },
      { x: ROOM_WIDTH / 2 - 22, y: ROOM_HEIGHT - 204, w: 44, h: 36, kind: 'candelabra' },
    ];
  }
  return [
    { x: 280, y: 190, w: 48, h: 44, kind: 'altar' },
    { x: ROOM_WIDTH - 328, y: 190, w: 48, h: 44, kind: 'altar' },
    { x: 280, y: ROOM_HEIGHT - 234, w: 48, h: 44, kind: 'candelabra' },
    { x: ROOM_WIDTH - 328, y: ROOM_HEIGHT - 234, w: 48, h: 44, kind: 'candelabra' },
  ];
}

export function pickUnownedRelics(owned: RelicId[], count: number, seed = Date.now()): RelicId[] {
  const rand = createSeededRandom(seed);
  const available = ALL_RELIC_IDS.filter((id) => !owned.includes(id));
  const pool = available.length >= count ? [...available] : [...ALL_RELIC_IDS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

/**
 * Generates a connected Binding-of-Isaac-style dungeon floor for any of the 8 missions (0..7).
 * Guarantees:
 * - Start room at (0,0), already visited and cleared.
 * - `combatRoomCount` combat rooms connected cleanly.
 * - 1 Relic Altar room.
 * - 1 Blood Shrine (Fonte de Sangue) tactical room for risk/reward healing or blood pact.
 * - 1 Boss room placed at the farthest Manhattan distance from Start.
 * - Every door pointer is bidirectionally linked.
 */
export function generateDungeonFloor(
  stageIndex: number,
  ownedRelics: RelicId[] = [],
  seed = Date.now() + stageIndex * 7919
): DungeonFloor {
  const stage = STAGES[Math.min(stageIndex, STAGES.length - 1)];
  const rand = createSeededRandom(seed);
  const targetTotal = 1 + stage.combatRoomCount + 3; // start + combat + relic + shrine + boss

  const coords: Array<{ gx: number; gy: number }> = [{ gx: 0, gy: 0 }];
  const occupied = new Set<string>([keyOf(0, 0)]);

  let safety = 0;
  while (coords.length < targetTotal && safety < 240) {
    safety++;
    const baseIdx = rand() < 0.65 ? coords.length - 1 : Math.floor(rand() * coords.length);
    const base = coords[baseIdx];
    const shuffled = [...DIRS].sort(() => rand() - 0.5);
    for (const dir of shuffled) {
      const nx = base.gx + DIR_DELTAS[dir].dx;
      const ny = base.gy + DIR_DELTAS[dir].dy;
      const k = keyOf(nx, ny);
      if (occupied.has(k)) continue;
      let neighborCount = 0;
      for (const d2 of DIRS) {
        if (occupied.has(keyOf(nx + DIR_DELTAS[d2].dx, ny + DIR_DELTAS[d2].dy))) {
          neighborCount++;
        }
      }
      if (neighborCount > 1 && rand() < 0.85) continue;
      occupied.add(k);
      coords.push({ gx: nx, gy: ny });
      break;
    }
  }

  let fx = 0;
  while (coords.length < targetTotal) {
    fx++;
    const k = keyOf(fx, 0);
    if (!occupied.has(k)) {
      occupied.add(k);
      coords.push({ gx: fx, gy: 0 });
    }
  }

  // Boss room = farthest room from (0,0)
  let bossCoord = coords[coords.length - 1];
  let maxDist = -1;
  for (let i = 1; i < coords.length; i++) {
    const c = coords[i];
    const dist = Math.abs(c.gx) + Math.abs(c.gy);
    if (dist > maxDist) {
      maxDist = dist;
      bossCoord = c;
    }
  }
  const bossId = keyOf(bossCoord.gx, bossCoord.gy);

  // Helper to score leaf/mid-distance rooms for special chambers
  const pickSpecial = (excludeIds: Set<string>): string => {
    let chosen = coords.find((c) => !excludeIds.has(keyOf(c.gx, c.gy)))!;
    let bestScore = -999;
    for (let i = 1; i < coords.length; i++) {
      const c = coords[i];
      const id = keyOf(c.gx, c.gy);
      if (excludeIds.has(id)) continue;
      let deg = 0;
      for (const d of DIRS) {
        if (occupied.has(keyOf(c.gx + DIR_DELTAS[d].dx, c.gy + DIR_DELTAS[d].dy))) deg++;
      }
      const dist = Math.abs(c.gx) + Math.abs(c.gy);
      const score = (deg === 1 ? 10 : 0) + dist;
      if (score > bestScore) {
        bestScore = score;
        chosen = c;
      }
    }
    return keyOf(chosen.gx, chosen.gy);
  };

  const excluded = new Set<string>(['0,0', bossId]);
  const relicIdKey = pickSpecial(excluded);
  excluded.add(relicIdKey);
  const shrineIdKey = pickSpecial(excluded);

  const offeredRelic = pickUnownedRelics(ownedRelics, 1, seed + 31)[0];

  const rooms: Record<string, RoomNode> = {};
  coords.forEach((c, idx) => {
    const id = keyOf(c.gx, c.gy);
    let kind: RoomKind = 'combat';
    if (id === '0,0') kind = 'start';
    else if (id === bossId) kind = 'boss';
    else if (id === relicIdKey) kind = 'relic';
    else if (id === shrineIdKey) kind = 'shrine';

    rooms[id] = {
      id,
      gx: c.gx,
      gy: c.gy,
      kind,
      doors: { north: null, south: null, east: null, west: null },
      cleared: kind === 'start' || kind === 'relic' || kind === 'shrine',
      visited: kind === 'start',
      obstacles: buildRoomObstacles(kind, idx + stageIndex),
      relicTaken: kind === 'relic' ? false : undefined,
      relicOffered: kind === 'relic' ? offeredRelic : undefined,
      shrineUsed: kind === 'shrine' ? false : undefined,
    };
  });

  for (const room of Object.values(rooms)) {
    for (const dir of DIRS) {
      const nid = keyOf(room.gx + DIR_DELTAS[dir].dx, room.gy + DIR_DELTAS[dir].dy);
      if (rooms[nid]) {
        room.doors[dir] = nid;
      }
    }
  }

  return {
    stageIndex,
    rooms,
    startRoomId: '0,0',
    bossRoomId: bossId,
    relicRoomId: relicIdKey,
    shrineRoomId: shrineIdKey,
  };
}

export function isDungeonConnected(floor: DungeonFloor): boolean {
  const visited = new Set<string>();
  const queue: string[] = [floor.startRoomId];
  visited.add(floor.startRoomId);

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const room = floor.rooms[currentId];
    if (!room) continue;
    for (const nextId of Object.values(room.doors)) {
      if (nextId && !visited.has(nextId)) {
        visited.add(nextId);
        queue.push(nextId);
      }
    }
  }

  return visited.size === Object.keys(floor.rooms).length;
}
