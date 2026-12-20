import { SANCTUARY_UPGRADES, STAGES } from './data';
import type {
  PersistentRecord,
  PlayerPreferences,
  RunMetrics,
  SanctuaryUpgradeKey,
  SanctuaryUpgrades,
} from './types';

const STORAGE_KEY = 'morde_lambe_definitive_v2';
const LEGACY_STORAGE_KEY = 'morde_lambe_records_v1';

export const DEFAULT_UPGRADES: SanctuaryUpgrades = {
  vitality: 0,
  fangs: 0,
  shadowArmor: 0,
  agility: 0,
  thirstMastery: 0,
};

export const DEFAULT_PREFERENCES: PlayerPreferences = {
  musicTrack: 'morde_lambe',
  autoAim: true,
  forceTouchControls: false,
  hapticsEnabled: true,
};

export const DEFAULT_RECORD: PersistentRecord = {
  bestScore: 0,
  highestStage: 1,
  clearedStages: [],
  totalVictories: 0,
  totalPerfectCycles: 0,
  runsPlayed: 0,
  bloodEssence: 40, // Starting essence gift so players can immediately feel the Blood Sanctuary!
  upgrades: { ...DEFAULT_UPGRADES },
  preferences: { ...DEFAULT_PREFERENCES },
};

export function getUpgradeCost(key: SanctuaryUpgradeKey, currentLevel: number): number {
  const meta = SANCTUARY_UPGRADES.find((u) => u.key === key);
  if (!meta) return 9999;
  return meta.baseCost + currentLevel * meta.costStep;
}

export function purchaseSanctuaryUpgradePure(
  record: PersistentRecord,
  key: SanctuaryUpgradeKey
): { ok: boolean; record: PersistentRecord } {
  const meta = SANCTUARY_UPGRADES.find((u) => u.key === key);
  if (!meta) return { ok: false, record };
  const lvl = record.upgrades[key] ?? 0;
  if (lvl >= meta.maxLevel) return { ok: false, record };
  const cost = getUpgradeCost(key, lvl);
  if (record.bloodEssence < cost) return { ok: false, record };

  const next: PersistentRecord = {
    ...record,
    bloodEssence: record.bloodEssence - cost,
    upgrades: {
      ...record.upgrades,
      [key]: lvl + 1,
    },
  };
  return { ok: true, record: next };
}

export function loadPersistentRecord(): PersistentRecord {
  if (typeof window === 'undefined') {
    return {
      ...DEFAULT_RECORD,
      upgrades: { ...DEFAULT_UPGRADES },
      preferences: { ...DEFAULT_PREFERENCES },
    };
  }
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_RECORD,
        upgrades: { ...DEFAULT_UPGRADES },
        preferences: { ...DEFAULT_PREFERENCES },
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistentRecord>;
    const upgrades: SanctuaryUpgrades = {
      vitality: Math.max(0, Math.min(5, Number(parsed.upgrades?.vitality ?? 0))),
      fangs: Math.max(0, Math.min(5, Number(parsed.upgrades?.fangs ?? 0))),
      shadowArmor: Math.max(0, Math.min(5, Number(parsed.upgrades?.shadowArmor ?? 0))),
      agility: Math.max(0, Math.min(5, Number(parsed.upgrades?.agility ?? 0))),
      thirstMastery: Math.max(0, Math.min(5, Number(parsed.upgrades?.thirstMastery ?? 0))),
    };
    const preferences: PlayerPreferences = {
      musicTrack:
        parsed.preferences?.musicTrack === 'sombras_eternas' ? 'sombras_eternas' : 'morde_lambe',
      autoAim: parsed.preferences?.autoAim !== false,
      forceTouchControls: Boolean(parsed.preferences?.forceTouchControls),
      hapticsEnabled: parsed.preferences?.hapticsEnabled !== false,
    };
    const cleared = Array.isArray(parsed.clearedStages)
      ? Array.from(
          new Set(
            parsed.clearedStages
              .map((n) => Number(n))
              .filter((n) => Number.isInteger(n) && n >= 0 && n < STAGES.length)
          )
        ).sort((a, b) => a - b)
      : [];

    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      highestStage: Math.max(
        1,
        Math.min(STAGES.length, typeof parsed.highestStage === 'number' ? parsed.highestStage : 1)
      ),
      clearedStages: cleared,
      totalVictories: typeof parsed.totalVictories === 'number' ? parsed.totalVictories : 0,
      totalPerfectCycles:
        typeof parsed.totalPerfectCycles === 'number' ? parsed.totalPerfectCycles : 0,
      runsPlayed: typeof parsed.runsPlayed === 'number' ? parsed.runsPlayed : 0,
      bloodEssence:
        typeof parsed.bloodEssence === 'number' ? Math.max(0, parsed.bloodEssence) : 40,
      upgrades,
      preferences,
    };
  } catch {
    return {
      ...DEFAULT_RECORD,
      upgrades: { ...DEFAULT_UPGRADES },
      preferences: { ...DEFAULT_PREFERENCES },
    };
  }
}

export function savePersistentRecord(record: PersistentRecord): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

export function savePreferences(partial: Partial<PlayerPreferences>): PersistentRecord {
  const prev = loadPersistentRecord();
  const next: PersistentRecord = {
    ...prev,
    preferences: {
      ...prev.preferences,
      ...partial,
    },
  };
  savePersistentRecord(next);
  return next;
}

export function purchaseSanctuaryUpgrade(key: SanctuaryUpgradeKey): {
  ok: boolean;
  record: PersistentRecord;
} {
  const prev = loadPersistentRecord();
  const res = purchaseSanctuaryUpgradePure(prev, key);
  if (res.ok) {
    savePersistentRecord(res.record);
  }
  return res;
}

export function unlockClearedStage(stageIndex: number): PersistentRecord {
  const prev = loadPersistentRecord();
  const clearedSet = new Set(prev.clearedStages);
  clearedSet.add(stageIndex);
  const nextUnlock = Math.min(STAGES.length, Math.max(prev.highestStage, stageIndex + 2));
  const next: PersistentRecord = {
    ...prev,
    highestStage: nextUnlock,
    clearedStages: Array.from(clearedSet).sort((a, b) => a - b),
  };
  savePersistentRecord(next);
  return next;
}

export function recordCompletedRun(
  metrics: RunMetrics,
  victory: boolean
): PersistentRecord {
  const prev = loadPersistentRecord();
  const clearedSet = new Set(prev.clearedStages);
  if (victory) {
    clearedSet.add(metrics.stageIndex);
  }
  const next: PersistentRecord = {
    ...prev,
    bestScore: Math.max(prev.bestScore, metrics.score),
    highestStage: Math.min(
      STAGES.length,
      Math.max(prev.highestStage, metrics.stageIndex + (victory ? 2 : 1))
    ),
    clearedStages: Array.from(clearedSet).sort((a, b) => a - b),
    totalVictories: prev.totalVictories + (victory ? 1 : 0),
    totalPerfectCycles: prev.totalPerfectCycles + metrics.perfectCycles,
    runsPlayed: prev.runsPlayed + 1,
    bloodEssence: prev.bloodEssence + Math.max(0, Math.round(metrics.essenceEarned)),
  };
  savePersistentRecord(next);
  return next;
}
