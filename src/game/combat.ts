import { RELICS, RELIC_FAMILIES, STAGES } from './data';
import type {
  BiteResolution,
  CombatTarget,
  LickResolution,
  PlayerStats,
  PoolEntity,
  PoolLickResolution,
  RelicFamily,
  RelicId,
  RunMetrics,
  SanctuaryUpgrades,
  SynergyBonus,
} from './types';

export const BASE_BITE_DAMAGE = 9;
export const BASE_BITE_BLOOD_STEAL = 2;
export const BASE_LICK_DAMAGE = 7;
export const BASE_LICK_ARMOR = 3;
export const BASE_LICK_THIRST = 2;
export const WOUND_DURATION_SECONDS = 5.5;
export const ECSTASY_DURATION_BASE = 6.0;

export function createInitialPlayerStats(upgrades?: Partial<SanctuaryUpgrades>): PlayerStats {
  const vit = upgrades?.vitality ?? 0;
  const fangs = upgrades?.fangs ?? 0;
  const armorLvl = upgrades?.shadowArmor ?? 0;
  const agi = upgrades?.agility ?? 0;
  const thirstLvl = upgrades?.thirstMastery ?? 0;

  return {
    hp: 30 + vit * 4,
    maxHp: 30 + vit * 4,
    thirst: 2,
    maxThirst: 5,
    armor: 2 + armorLvl,
    maxArmor: 14 + armorLvl * 2,
    ecstasyTimer: 0,
    relics: [],
    bonusBiteDamage: fangs,
    bonusLickDamage: 0,
    ecstasyBonusDuration: Number((thirstLvl * 0.7).toFixed(2)),
    moveSpeedMult: Number((1 + agi * 0.04).toFixed(3)),
    dashCooldownMult: Number(Math.max(0.65, 1 - agi * 0.06).toFixed(3)),
  };
}

export function hasRelic(player: PlayerStats, id: RelicId): boolean {
  return player.relics.includes(id);
}

export function computeActiveSynergies(relics: RelicId[]): SynergyBonus[] {
  const counts: Record<RelicFamily, number> = {
    hemomancy: 0,
    shadow: 0,
    royalty: 0,
  };
  for (const id of relics) {
    const def = RELICS[id];
    if (def) counts[def.family] += 1;
  }

  return (['hemomancy', 'shadow', 'royalty'] as RelicFamily[]).map((family) => ({
    family,
    name: RELIC_FAMILIES[family].name,
    count: counts[family],
    active: counts[family] >= 2,
    description: RELIC_FAMILIES[family].bonusDesc,
  }));
}

export function hasSynergy(player: PlayerStats, family: RelicFamily): boolean {
  let count = 0;
  for (const id of player.relics) {
    if (RELICS[id]?.family === family) count++;
  }
  return count >= 2;
}

export function applyRelicImmediateEffect(player: PlayerStats, relicId: RelicId): void {
  const hadShadowSynergy = hasSynergy(player, 'shadow');
  if (!player.relics.includes(relicId)) {
    player.relics.push(relicId);
  }
  if (relicId === 'council_chalice') {
    player.maxHp += 12;
    player.hp = Math.min(player.maxHp, player.hp + 10);
  }
  if (relicId === 'shadow_mirror') {
    player.armor = Math.min(player.maxArmor, player.armor + 5);
  }
  if (!hadShadowSynergy && hasSynergy(player, 'shadow')) {
    player.maxArmor += 2;
    player.armor = Math.min(player.maxArmor, player.armor + 2);
  }
}

/**
 * Absorbs incoming damage with Armadura Sombria first, then subtracts from Sangue (HP).
 * Never secretly clamps HP at 1 — defeat is always genuinely reachable.
 */
export function applyPlayerDamage(
  player: PlayerStats,
  rawDamage: number
): { armorAbsorbed: number; hpLost: number; defeated: boolean } {
  const dmg = Math.max(0, Math.round(rawDamage));
  if (dmg === 0) {
    return { armorAbsorbed: 0, hpLost: 0, defeated: player.hp <= 0 };
  }
  const armorAbsorbed = Math.min(player.armor, dmg);
  player.armor -= armorAbsorbed;
  const remaining = dmg - armorAbsorbed;
  const hpLost = Math.min(player.hp, remaining);
  player.hp = Math.max(0, player.hp - remaining);
  return {
    armorAbsorbed,
    hpLost,
    defeated: player.hp <= 0,
  };
}

/**
 * Core mechanic #1: MORDER (Bite).
 * - Best timing: Target is 'intact' -> high damage, extracts Sangue, opens 'wounded' (Ferida Aberta).
 * - Bad timing #1: Target is 'silver_guard' -> silver recoil counterattack! Damages Vesper.
 * - Bad timing #2: Target is already 'wounded' -> over-biting spills blood and causes 'frenzied' rage!
 */
export function resolveBite(player: PlayerStats, target: CombatTarget): BiteResolution {
  const ecstasyMult = player.ecstasyTimer > 0 ? 1.45 : 1.0;
  const fangsMult = hasRelic(player, 'ivory_fangs') ? 1.35 : 1.0;
  const executeMult =
    hasRelic(player, 'coagulated_blade') && target.hp / Math.max(1, target.maxHp) <= 0.45
      ? 1.4
      : 1.0;
  const hemoSynergyBonus = hasSynergy(player, 'hemomancy') ? 3 : 0;

  // BAD TIMING: Biting into Silver Guard!
  if (target.woundState === 'silver_guard') {
    const recoil = target.isBoss ? 5 : 4;
    const dmgRes = applyPlayerDamage(player, recoil);
    return {
      outcome: 'silver_counter',
      damageDealt: 1,
      bloodGained: 0,
      playerDamageTaken: dmgRes.hpLost + dmgRes.armorAbsorbed,
      thirstDelta: 0,
      openedWound: false,
      triggeredFrenzy: false,
      calloutText: 'PRATA! Não morda na guarda!',
    };
  }

  // BAD TIMING: Biting an enemy that ALREADY has an Open Wound instead of Licking it!
  if (target.woundState === 'wounded') {
    const partialDmg = Math.round(
      (BASE_BITE_DAMAGE + player.bonusBiteDamage) * 0.55 * fangsMult * ecstasyMult
    );
    target.hp = Math.max(0, target.hp - partialDmg);
    target.woundState = 'frenzied';
    target.enraged = true;
    target.woundTimer = 0;
    const thirstLoss = Math.min(player.thirst, 1);
    player.thirst -= thirstLoss;

    if (target.hp <= 0) {
      return {
        outcome: 'kill_bite',
        damageDealt: partialDmg,
        bloodGained: 1,
        playerDamageTaken: 0,
        thirstDelta: -thirstLoss,
        openedWound: false,
        triggeredFrenzy: false,
        calloutText: 'ABATE BRUTO',
      };
    }

    return {
      outcome: 'frenzy_overbite',
      damageDealt: partialDmg,
      bloodGained: 0,
      playerDamageTaken: 0,
      thirstDelta: -thirstLoss,
      openedWound: false,
      triggeredFrenzy: true,
      calloutText: 'FRENESI! Deveria ter Lambido!',
    };
  }

  // GOOD TIMING: Biting an intact or recovered enemy!
  const damage = Math.round(
    (BASE_BITE_DAMAGE + player.bonusBiteDamage + hemoSynergyBonus) *
      fangsMult *
      ecstasyMult *
      executeMult
  );
  target.hp = Math.max(0, target.hp - damage);
  const bloodSteal =
    BASE_BITE_BLOOD_STEAL +
    (player.ecstasyTimer > 0 ? 1 : 0) +
    (hasRelic(player, 'crimson_heart') ? 2 : 0) +
    (hasSynergy(player, 'hemomancy') ? 1 : 0);
  const actualHeal = Math.min(player.maxHp - player.hp, bloodSteal);
  player.hp += actualHeal;

  if (target.hp <= 0) {
    if (player.ecstasyTimer > 0 && hasRelic(player, 'ruby_ring')) {
      player.hp = Math.min(player.maxHp, player.hp + 3);
    }
    return {
      outcome: 'kill_bite',
      damageDealt: damage,
      bloodGained: actualHeal,
      playerDamageTaken: 0,
      thirstDelta: 0,
      openedWound: false,
      triggeredFrenzy: false,
      calloutText: `MORDIDA FATAL +${bloodSteal} Sangue`,
    };
  }

  target.woundState = 'wounded';
  target.woundTimer = WOUND_DURATION_SECONDS;
  target.enraged = false;

  return {
    outcome: 'wound_opened',
    damageDealt: damage,
    bloodGained: actualHeal,
    playerDamageTaken: 0,
    thirstDelta: 0,
    openedWound: true,
    triggeredFrenzy: false,
    calloutText: 'FERIDA ABERTA · LAMBA!',
  };
}

/**
 * Core mechanic #2: LAMBER (Lick / Seal Wound).
 * - Best timing: Target has 'wounded' (Ferida Aberta) -> SEALS THE WOUND!
 *   Cancels attack/stuns target, deals seal damage (bonus execute under 34% HP),
 *   grants Armadura Sombria + Sede, and triggers Êxtase Carmesim when Sede reaches max!
 * - Bad timing: Target is 'intact' -> weak whiff, wastes recovery.
 */
export function resolveLick(player: PlayerStats, target: CombatTarget): LickResolution {
  if (target.woundState === 'wounded') {
    const ecstasyMult = player.ecstasyTimer > 0 ? 1.3 : 1.0;
    const executeThreshold = hasRelic(player, 'coagulated_blade') ? 0.45 : 0.34;
    const executeBonus = target.hp / Math.max(1, target.maxHp) <= executeThreshold ? 1.65 : 1.0;
    const damage = Math.round(
      (BASE_LICK_DAMAGE + player.bonusLickDamage) * ecstasyMult * executeBonus
    );
    target.hp = Math.max(0, target.hp - damage);
    target.woundState = 'intact';
    target.woundTimer = 0;
    target.enraged = false;
    const shadowStunBonus = hasSynergy(player, 'shadow') ? 0.6 : 0;
    target.stunTimer = Math.max(
      target.stunTimer,
      (target.isBoss ? 0.75 : 1.35) + shadowStunBonus
    );

    const extraArmor = hasRelic(player, 'velvet_tongue') ? 2 : 0;
    const armorGain = BASE_LICK_ARMOR + extraArmor;
    player.armor = Math.min(player.maxArmor, player.armor + armorGain);

    const bloodHeal = hasRelic(player, 'velvet_tongue') ? 2 : 0;
    if (bloodHeal > 0) {
      player.hp = Math.min(player.maxHp, player.hp + bloodHeal);
    }

    const thirstGain = BASE_LICK_THIRST + (hasRelic(player, 'midnight_pact') ? 1 : 0);
    player.thirst = Math.min(player.maxThirst, player.thirst + thirstGain);

    // Reaching max Thirst ignites Êxtase Carmesim!
    if (player.thirst >= player.maxThirst && player.ecstasyTimer <= 0) {
      const bonusDuration =
        (hasRelic(player, 'ruby_ring') ? 3.0 : 0) + player.ecstasyBonusDuration;
      player.ecstasyTimer = ECSTASY_DURATION_BASE + bonusDuration;
    }

    const shockwaveRadius = hasRelic(player, 'cathedral_seal') ? 155 : 0;
    const executed = target.hp <= 0;

    if (executed && player.ecstasyTimer > 0 && hasRelic(player, 'ruby_ring')) {
      player.hp = Math.min(player.maxHp, player.hp + 3);
    }

    return {
      outcome: executed ? 'executed_seal' : 'sealed_wound',
      damageDealt: damage,
      armorGained: armorGain,
      thirstGained: thirstGain,
      bloodHealed: bloodHeal,
      stunSeconds: target.stunTimer,
      shockwaveRadius,
      perfectCycle: true,
      calloutText: executed
        ? `SELO FATAL! +${armorGain} Armadura`
        : `FERIDA SELADA! +${armorGain} Armadura`,
    };
  }

  if (target.woundState === 'silver_guard') {
    target.silverGuardTimer = Math.max(0, target.silverGuardTimer - 0.9);
    if (target.silverGuardTimer <= 0) {
      target.woundState = 'intact';
    }
    return {
      outcome: 'broke_silver_partial',
      damageDealt: 2,
      armorGained: 0,
      thirstGained: 0,
      bloodHealed: 0,
      stunSeconds: 0.2,
      shockwaveRadius: 0,
      perfectCycle: false,
      calloutText: 'GUARDA ENFRAQUECIDA',
    };
  }

  target.hp = Math.max(0, target.hp - 1);
  return {
    outcome: 'whiff_intact',
    damageDealt: 1,
    armorGained: 0,
    thirstGained: 0,
    bloodHealed: 0,
    stunSeconds: 0,
    shockwaveRadius: 0,
    perfectCycle: false,
    calloutText: 'SEM FERIDA · Morda primeiro!',
  };
}

export function resolveLickPool(player: PlayerStats, pool: PoolEntity): PoolLickResolution {
  if (pool.kind === 'blood') {
    const heal = hasRelic(player, 'velvet_tongue') ? 4 : 3;
    const actualHeal = Math.min(player.maxHp - player.hp, heal);
    player.hp += actualHeal;
    const thirstGain = 1;
    player.thirst = Math.min(player.maxThirst, player.thirst + thirstGain);
    if (player.thirst >= player.maxThirst && player.ecstasyTimer <= 0) {
      player.ecstasyTimer =
        ECSTASY_DURATION_BASE +
        (hasRelic(player, 'ruby_ring') ? 3 : 0) +
        player.ecstasyBonusDuration;
    }
    return {
      outcome: 'healed_blood',
      bloodDelta: actualHeal,
      thirstDelta: thirstGain,
      armorDelta: 0,
      calloutText: `+${heal} Sangue da Poça!`,
    };
  }

  const dmgRes = applyPlayerDamage(player, 4);
  return {
    outcome: 'burned_silver',
    bloodDelta: -(dmgRes.hpLost + dmgRes.armorAbsorbed),
    thirstDelta: 0,
    armorDelta: -dmgRes.armorAbsorbed,
    calloutText: 'FOGO DE PRATA! Não lamba!',
  };
}

export function calculateRunScore(
  metrics: Pick<
    RunMetrics,
    'enemiesDefeated' | 'bossesDefeated' | 'perfectCycles' | 'roomsCleared' | 'bestStreak'
  >,
  royaltySynergy = false
): number {
  const base =
    metrics.enemiesDefeated * 100 +
    metrics.bossesDefeated * 750 +
    metrics.perfectCycles * 150 +
    metrics.roomsCleared * 60 +
    metrics.bestStreak * 80;
  return royaltySynergy ? Math.round(base * 1.25) : base;
}

export function calculateEssenceEarned(
  metrics: Pick<RunMetrics, 'enemiesDefeated' | 'bossesDefeated' | 'perfectCycles' | 'roomsCleared'>,
  thirstMasteryLevel = 0,
  royaltySynergy = false
): number {
  const base =
    metrics.enemiesDefeated * 3 +
    metrics.bossesDefeated * 28 +
    metrics.perfectCycles * 4 +
    metrics.roomsCleared * 3;
  const mult = 1 + thirstMasteryLevel * 0.15 + (royaltySynergy ? 0.25 : 0);
  return Math.round(base * mult);
}

export function isFinalStage(stageIndex: number): boolean {
  return stageIndex >= STAGES.length - 1;
}

/**
 * Pure virtual joystick math for Android touch controls:
 * Applies a deadzone and clamps normalized movement vector to unit circle.
 */
export function computeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.14
): { x: number; y: number; knobX: number; knobY: number; active: boolean } {
  const dist = Math.hypot(dx, dy);
  const clampedDist = Math.min(dist, maxRadius);
  const normMag = maxRadius > 0 ? clampedDist / maxRadius : 0;

  if (normMag < deadzone || dist < 0.001) {
    return { x: 0, y: 0, knobX: 0, knobY: 0, active: false };
  }

  const ux = dx / dist;
  const uy = dy / dist;
  const scaledMag = (normMag - deadzone) / (1 - deadzone);
  return {
    x: Number((ux * scaledMag).toFixed(4)),
    y: Number((uy * scaledMag).toFixed(4)),
    knobX: ux * clampedDist,
    knobY: uy * clampedDist,
    active: true,
  };
}

/**
 * Smart auto-aim helper (used on Android touch & keyboard-only play):
 * Finds the best enemy angle within range, optionally prioritizing a woundState.
 */
export function selectAutoAimAngle(
  px: number,
  py: number,
  targets: Array<{ x: number; y: number; isDead: boolean; woundState: string }>,
  preferredState?: 'wounded' | 'intact',
  maxRange = 360
): number | null {
  let bestScore = Infinity;
  let bestAngle: number | null = null;

  for (const t of targets) {
    if (t.isDead) continue;
    const dist = Math.hypot(t.x - px, t.y - py);
    if (dist > maxRange) continue;
    const priorityBonus =
      preferredState && t.woundState === preferredState ? -140 : 0;
    const score = dist + priorityBonus;
    if (score < bestScore) {
      bestScore = score;
      bestAngle = Math.atan2(t.y - py, t.x - px);
    }
  }
  return bestAngle;
}
