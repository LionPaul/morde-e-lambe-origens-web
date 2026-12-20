export type GamePhase =
  | 'title'
  | 'story_intro'
  | 'playing'
  | 'paused'
  | 'relic_draft'
  | 'shrine_choice'
  | 'gameover'
  | 'victory';

export type RoomKind = 'start' | 'combat' | 'relic' | 'shrine' | 'boss';

export type Direction = 'north' | 'south' | 'east' | 'west';

export type WoundState = 'intact' | 'wounded' | 'silver_guard' | 'frenzied';

export type MusicTrackId = 'morde_lambe' | 'sombras_eternas';

export type EnemyArchetype =
  | 'cathedral_guard'
  | 'incense_acolyte'
  | 'blood_hound'
  | 'bone_thief'
  | 'ash_nun'
  | 'crossbow_inquisitor'
  | 'dawn_knight'
  | 'plague_alchemist'
  | 'eclipse_wraith'
  | 'blood_zealot';

export type BossId =
  | 'aldric'
  | 'carmelia'
  | 'thorne'
  | 'morvath'
  | 'vaelen'
  | 'lyra'
  | 'seraphina'
  | 'malakor';

export type RelicFamily = 'hemomancy' | 'shadow' | 'royalty';

export type RelicId =
  | 'ivory_fangs'
  | 'velvet_tongue'
  | 'council_chalice'
  | 'bat_mantle'
  | 'cathedral_seal'
  | 'ancestral_thirst'
  | 'ruby_ring'
  | 'shadow_mirror'
  | 'crimson_heart'
  | 'coagulated_blade'
  | 'eclipse_crown'
  | 'midnight_pact';

export interface RelicDefinition {
  id: RelicId;
  name: string;
  subtitle: string;
  description: string;
  accent: 'crimson' | 'teal' | 'gold';
  family: RelicFamily;
}

export interface SynergyBonus {
  family: RelicFamily;
  name: string;
  count: number;
  active: boolean;
  description: string;
}

export interface MissionStory {
  chapterTitle: string;
  speaker: string;
  speakerTitle: string;
  dialogue: string[];
  objective: string;
  bossIntroQuote: string;
  bossPhase2Quote: string;
  victoryNote: string;
}

export interface StageDefinition {
  index: number; // 0..7 (8 Missions)
  roman: string;
  name: string;
  subtitle: string;
  floorColor: string;
  floorTileAlt: string;
  wallColor: string;
  wallTrim: string;
  carpetColor: string;
  carpetTrim: string;
  accentLight: string;
  moteColor: string;
  bossId: BossId;
  bossName: string;
  bossTitle: string;
  bossMaxHp: number;
  bossDescription: string;
  enemyPool: EnemyArchetype[];
  combatRoomCount: number;
  story: MissionStory;
}

export interface ObstacleRect {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'pillar' | 'candelabra' | 'altar';
}

export interface RoomNode {
  id: string;
  gx: number;
  gy: number;
  kind: RoomKind;
  doors: Record<Direction, string | null>;
  cleared: boolean;
  visited: boolean;
  obstacles: ObstacleRect[];
  relicTaken?: boolean;
  relicOffered?: RelicId;
  shrineUsed?: boolean;
}

export interface DungeonFloor {
  stageIndex: number;
  rooms: Record<string, RoomNode>;
  startRoomId: string;
  bossRoomId: string;
  relicRoomId: string;
  shrineRoomId: string | null;
}

export interface SanctuaryUpgrades {
  vitality: number; // 0..5 (+4 maxHp per level)
  fangs: number; // 0..5 (+1 bite damage per level)
  shadowArmor: number; // 0..5 (+1 starting & max armor per level)
  agility: number; // 0..5 (+5% move speed & dash cd reduction per level)
  thirstMastery: number; // 0..5 (+0.6s Ecstasy & +15% blood essence gain per level)
}

export type SanctuaryUpgradeKey = keyof SanctuaryUpgrades;

export interface PlayerPreferences {
  musicTrack: MusicTrackId;
  autoAim: boolean;
  forceTouchControls: boolean;
  hapticsEnabled: boolean;
}

export interface PlayerStats {
  hp: number; // Sangue
  maxHp: number;
  thirst: number; // Sede (0..maxThirst)
  maxThirst: number;
  armor: number; // Armadura Sombria
  maxArmor: number;
  ecstasyTimer: number; // Êxtase Carmesim active seconds
  relics: RelicId[];
  bonusBiteDamage: number;
  bonusLickDamage: number;
  ecstasyBonusDuration: number;
  moveSpeedMult: number;
  dashCooldownMult: number;
}

export interface CombatTarget {
  id: string;
  name: string;
  isBoss: boolean;
  hp: number;
  maxHp: number;
  woundState: WoundState;
  woundTimer: number; // seconds remaining before unsealed wound triggers counter/frenzy
  silverGuardTimer: number; // seconds of silver guard active
  stunTimer: number;
  enraged: boolean;
}

export interface PoolEntity {
  id: string;
  x: number;
  y: number;
  radius: number;
  kind: 'blood' | 'silver_fire';
  ttl: number;
  maxTtl: number;
}

export interface BiteResolution {
  outcome: 'wound_opened' | 'silver_counter' | 'frenzy_overbite' | 'kill_bite';
  damageDealt: number;
  bloodGained: number;
  playerDamageTaken: number;
  thirstDelta: number;
  openedWound: boolean;
  triggeredFrenzy: boolean;
  calloutText: string;
}

export interface LickResolution {
  outcome: 'sealed_wound' | 'executed_seal' | 'whiff_intact' | 'broke_silver_partial';
  damageDealt: number;
  armorGained: number;
  thirstGained: number;
  bloodHealed: number;
  stunSeconds: number;
  shockwaveRadius: number;
  perfectCycle: boolean;
  calloutText: string;
}

export interface PoolLickResolution {
  outcome: 'healed_blood' | 'burned_silver';
  bloodDelta: number;
  thirstDelta: number;
  armorDelta: number;
  calloutText: string;
}

export interface RunMetrics {
  score: number;
  stageIndex: number;
  startStageIndex: number;
  roomsCleared: number;
  enemiesDefeated: number;
  bossesDefeated: number;
  perfectCycles: number;
  currentStreak: number;
  bestStreak: number;
  damageTaken: number;
  elapsedSeconds: number;
  essenceEarned: number;
  bossHpRemainingPct?: number;
  causeOfDeath?: string;
}

export interface PersistentRecord {
  bestScore: number;
  highestStage: number; // 1..8 unlocked/reached mission
  clearedStages: number[]; // indices 0..7 beaten
  totalVictories: number;
  totalPerfectCycles: number;
  runsPlayed: number;
  bloodEssence: number;
  upgrades: SanctuaryUpgrades;
  preferences: PlayerPreferences;
}

export interface HudBossInfo {
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  woundState: WoundState;
  intentText: string;
  phase: 1 | 2;
}

export interface HudSnapshot {
  stageIndex: number;
  stageRoman: string;
  stageName: string;
  totalStages: number;
  roomKind: RoomKind;
  roomCleared: boolean;
  hp: number;
  maxHp: number;
  thirst: number;
  maxThirst: number;
  armor: number;
  maxArmor: number;
  ecstasyActive: boolean;
  ecstasyRatio: number;
  biteReady: boolean;
  lickReady: boolean;
  dashReady: boolean;
  dartReady: boolean;
  hasNearbyWounded: boolean;
  hasNearbySilver: boolean;
  relics: RelicId[];
  activeSynergies: SynergyBonus[];
  score: number;
  essenceEarned: number;
  perfectCycles: number;
  currentStreak: number;
  elapsedSeconds: number;
  boss: HudBossInfo | null;
  minimapRooms: Array<{
    id: string;
    gx: number;
    gy: number;
    kind: RoomKind;
    visited: boolean;
    cleared: boolean;
    current: boolean;
    adjacentVisited: boolean;
  }>;
  nearbyPrompt: string | null;
  chronicleLine: string;
  stageTransitionBanner: string | null;
}
