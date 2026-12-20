import { gameAudio } from './audio';
import {
  applyPlayerDamage,
  applyRelicImmediateEffect,
  calculateEssenceEarned,
  calculateRunScore,
  computeActiveSynergies,
  createInitialPlayerStats,
  hasRelic,
  hasSynergy,
  isFinalStage,
  resolveBite,
  resolveLick,
  resolveLickPool,
  selectAutoAimAngle,
} from './combat';
import {
  DOOR_WIDTH,
  ENEMY_CONFIGS,
  RELICS,
  ROOM_HEIGHT,
  ROOM_WIDTH,
  STAGES,
  WALL_THICKNESS,
} from './data';
import { generateDungeonFloor, pickUnownedRelics } from './dungeon';
import {
  createAmbientMotes,
  drawEnhancedSlash,
  drawGothicEnemy,
  drawGothicObstacle,
  drawLordeVesper,
  renderStaticRoomToCache,
  updateAndDrawAmbientMotes,
  type AmbientMote,
} from './renderer';
import type {
  BossId,
  CombatTarget,
  Direction,
  DungeonFloor,
  EnemyArchetype,
  GamePhase,
  HudSnapshot,
  ObstacleRect,
  PlayerPreferences,
  PlayerStats,
  PoolEntity,
  RelicId,
  RoomNode,
  RunMetrics,
  SanctuaryUpgrades,
} from './types';

interface ActiveEnemy extends CombatTarget {
  archetype: EnemyArchetype | 'boss';
  bossId?: BossId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  damage: number;
  color: string;
  accent: string;
  facing: number;
  attackCooldown: number;
  telegraphTimer: number;
  telegraphDuration: number;
  telegraphKind: 'none' | 'charge' | 'shoot' | 'halberd' | 'silver_nova' | 'sniper' | 'teleport' | 'sword_dash';
  aimAngle: number;
  guardCooldown: number;
  hitFlash: number;
  koTimer: number; // > 0 means playing KO dissolve animation before removal
  isDead: boolean;
  orbitSign: number;
  walkCycle: number;
  bossPhase: 1 | 2;
  bossPatternIdx: number;
  intentText: string;
}

interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  breaksSilver: boolean;
  ttl: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  ttl: number;
  maxTtl: number;
  gravity: number;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  ttl: number;
  maxTtl: number;
  scale: number;
}

interface SlashVfx {
  active: boolean;
  kind: 'bite' | 'lick' | 'shockwave' | 'silver_ring';
  x: number;
  y: number;
  angle: number;
  radius: number;
  ttl: number;
  maxTtl: number;
  color: string;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onStoryIntro: (stageIndex: number) => void;
  onRelicDraft: (choices: RelicId[], nextStageIndex: number) => void;
  onShrineChoice: (hp: number, maxHp: number) => void;
  onStageCleared: (stageIndex: number) => void;
  onRunEnded: (victory: boolean, metrics: RunMetrics) => void;
}

const MAX_PARTICLES = 260;
const MAX_PROJECTILES = 96;
const MAX_CALLOUTS = 28;
const MAX_SLASHS = 20;

export class MordeLambeEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private resizeObserver: ResizeObserver | null = null;
  private canvasRect = { left: 0, top: 0, width: 1280, height: 720 };

  // Transform from logical room space (960x600) to canvas viewport
  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;

  private phase: GamePhase = 'title';
  private stageIndex = 0;
  private floor: DungeonFloor = generateDungeonFloor(0);
  private currentRoomId = '0,0';
  private playerStats: PlayerStats = createInitialPlayerStats();

  // Player spatial state
  private px = ROOM_WIDTH / 2;
  private py = ROOM_HEIGHT / 2;
  private pvx = 0;
  private pvy = 0;
  private pRadius = 17;
  private pFacing = 0;
  private pWalkDist = 0;
  private pScaleX = 1;
  private pScaleY = 1;
  private pInvulnTimer = 0;
  private pHitFlash = 0;

  // Player combat timers & buffers
  private biteCooldown = 0;
  private lickCooldown = 0;
  private dashCooldown = 0;
  private dashActiveTimer = 0;
  private dashDirX = 0;
  private dashDirY = 0;
  private dartCooldown = 0;
  private biteBuffer = 0;
  private lickBuffer = 0;
  private dashBuffer = 0;
  private dartBuffer = 0;

  // Room & entities
  private enemies: ActiveEnemy[] = [];
  private pools: PoolEntity[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private callouts: FloatingText[] = [];
  private slashes: SlashVfx[] = [];
  private particleCursor = 0;
  private attackTokenPool = 3;

  // Feel & pacing
  private hitstopTimer = 0;
  private trauma = 0;
  private roomTransitionAlpha = 0;
  private stageBannerTimer = 0;
  private stageBannerText: string | null = null;
  private defeatDelayTimer = 0;
  private pendingDefeatCause = '';
  private portalActive = false;
  private ambientTime = 0;
  private lastFrameDt = 0.016;
  private roomCacheCanvas: HTMLCanvasElement;
  private roomCacheKey = '';
  private ambientMotes: AmbientMote[] = createAmbientMotes(26);
  private chronicleLine = 'Morda uma presa intacta e Lamba a ferida aberta para selá-la.';

  // Run metrics & meta upgrades
  private metrics: RunMetrics = this.createEmptyMetrics();
  private upgrades: Partial<SanctuaryUpgrades> = {};
  private autoAimEnabled = true;
  private hapticsEnabled = true;

  // Input hub (Keyboard + Mouse + Android Virtual Joystick + Bluetooth Gamepad)
  private keysHeld = new Set<string>();
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private gamepadPrevButtons: boolean[] = [];
  private mouseWorldX = ROOM_WIDTH / 2 + 120;
  private mouseWorldY = ROOM_HEIGHT / 2;
  private mouseMovedRecently = false;
  private lastHudPush = 0;
  private dirtyHud = true;

  // Bound event listeners for clean teardown
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundBlur: () => void;
  private boundVisChange: () => void;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.roomCacheCanvas = document.createElement('canvas');

    // Pre-allocate zero-GC object pools
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        color: '#9E1B24',
        alpha: 1,
        ttl: 0,
        maxTtl: 1,
        gravity: 0,
      });
    }
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      this.projectiles.push({
        active: false,
        fromPlayer: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 6,
        damage: 3,
        color: '#E6D4B8',
        breaksSilver: false,
        ttl: 0,
      });
    }
    for (let i = 0; i < MAX_CALLOUTS; i++) {
      this.callouts.push({
        active: false,
        x: 0,
        y: 0,
        vy: -28,
        text: '',
        color: '#FFF8F7',
        ttl: 0,
        maxTtl: 1,
        scale: 1,
      });
    }
    for (let i = 0; i < MAX_SLASHS; i++) {
      this.slashes.push({
        active: false,
        kind: 'bite',
        x: 0,
        y: 0,
        angle: 0,
        radius: 60,
        ttl: 0,
        maxTtl: 0.2,
        color: '#9E1B24',
      });
    }

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundMouseMove = this.handleMouseMove.bind(this);
    this.boundMouseDown = this.handleMouseDown.bind(this);
    this.boundContextMenu = (e: MouseEvent) => {
      if (this.phase === 'playing') e.preventDefault();
    };
    this.boundBlur = () => this.clearInputs();
    this.boundVisChange = () => {
      if (document.hidden) this.clearInputs();
    };

    this.attachEvents();
    this.setupResizeObserver();
    this.startLoop();
  }

  private createEmptyMetrics(startStageIndex = 0): RunMetrics {
    return {
      score: 0,
      stageIndex: startStageIndex,
      startStageIndex,
      roomsCleared: 0,
      enemiesDefeated: 0,
      bossesDefeated: 0,
      perfectCycles: 0,
      currentStreak: 0,
      bestStreak: 0,
      damageTaken: 0,
      elapsedSeconds: 0,
      essenceEarned: 0,
    };
  }

  private attachEvents(): void {
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    document.addEventListener('visibilitychange', this.boundVisChange);
    this.canvas.addEventListener('mousemove', this.boundMouseMove);
    this.canvas.addEventListener('mousedown', this.boundMouseDown);
    this.canvas.addEventListener('contextmenu', this.boundContextMenu);
  }

  private setupResizeObserver(): void {
    const updateSize = () => {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.canvasRect = { left: rect.left, top: rect.top, width: w, height: h };

      // Fit 960x600 room neatly inside viewport with responsive desktop & Android mobile framing
      const isPortraitMobile = w < 760 && h > w;
      const isLandscapeMobile = h < 500 && w > h;
      const padX = isPortraitMobile ? 8 : isLandscapeMobile ? 86 : Math.max(24, w * 0.04);
      const padTop = isPortraitMobile ? 86 : isLandscapeMobile ? 54 : Math.max(66, h * 0.09);
      const padBottom = isPortraitMobile ? 215 : isLandscapeMobile ? 58 : Math.max(68, h * 0.1);
      const availW = Math.max(240, w - padX * 2);
      const availH = Math.max(180, h - padTop - padBottom);
      this.viewScale = Math.min(availW / ROOM_WIDTH, availH / ROOM_HEIGHT);
      this.viewOffsetX = (w - ROOM_WIDTH * this.viewScale) / 2;
      this.viewOffsetY = padTop + (availH - ROOM_HEIGHT * this.viewScale) / 2;
      this.render();
    };

    updateSize();
    this.resizeObserver = new ResizeObserver(updateSize);
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    document.removeEventListener('visibilitychange', this.boundVisChange);
    this.canvas.removeEventListener('mousemove', this.boundMouseMove);
    this.canvas.removeEventListener('mousedown', this.boundMouseDown);
    this.canvas.removeEventListener('contextmenu', this.boundContextMenu);
  }

  public clearInputs(): void {
    this.keysHeld.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.biteBuffer = 0;
    this.lickBuffer = 0;
    this.dashBuffer = 0;
    this.dartBuffer = 0;
  }

  public setVirtualMove(dx: number, dy: number): void {
    this.virtualMoveX = dx;
    this.virtualMoveY = dy;
    if (Math.hypot(dx, dy) > 0.12) {
      this.mouseMovedRecently = false;
    }
  }

  public updatePreferences(prefs: Partial<PlayerPreferences>): void {
    if (typeof prefs.autoAim === 'boolean') this.autoAimEnabled = prefs.autoAim;
    if (typeof prefs.hapticsEnabled === 'boolean') this.hapticsEnabled = prefs.hapticsEnabled;
  }

  public startNewRun(
    startStageIndex = 0,
    upgrades?: Partial<SanctuaryUpgrades>,
    prefs?: Partial<PlayerPreferences>,
    skipStory = false
  ): void {
    this.clearInputs();
    if (upgrades) this.upgrades = { ...upgrades };
    if (prefs) this.updatePreferences(prefs);
    const clampedStart = Math.max(0, Math.min(STAGES.length - 1, startStageIndex));
    this.stageIndex = clampedStart;
    this.playerStats = createInitialPlayerStats(this.upgrades);
    // If starting directly on a later mission via Mission Select, grant scaled starter relics so balance stays fair!
    if (clampedStart >= 2) {
      const bonusRelics = pickUnownedRelics([], Math.min(3, Math.floor(clampedStart / 2)), clampedStart * 313 + 7);
      for (const rid of bonusRelics) {
        applyRelicImmediateEffect(this.playerStats, rid);
      }
    }
    this.metrics = this.createEmptyMetrics(clampedStart);
    this.defeatDelayTimer = 0;
    this.pendingDefeatCause = '';
    this.loadStage(clampedStart, true);
    gameAudio.startMusic();
    this.dirtyHud = true;
    this.pushHudSnapshot();

    if (skipStory) {
      this.setPhase('playing');
    } else {
      this.setPhase('story_intro');
      this.callbacks.onStoryIntro(clampedStart);
    }
  }

  public beginStageAfterStory(): void {
    if (this.phase === 'story_intro') {
      this.clearInputs();
      this.setPhase('playing');
      gameAudio.startMusic();
      this.dirtyHud = true;
      this.pushHudSnapshot();
    }
  }

  public chooseShrineOption(choice: 'heal' | 'pact' | 'leave'): void {
    const room = this.floor.rooms[this.currentRoomId];
    if (room && room.kind === 'shrine' && choice !== 'leave') {
      room.shrineUsed = true;
      if (choice === 'heal') {
        const healAmt = Math.min(this.playerStats.maxHp - this.playerStats.hp, 12);
        this.playerStats.hp += healAmt;
        this.playerStats.armor = Math.min(this.playerStats.maxArmor, this.playerStats.armor + 3);
        this.spawnBurst(ROOM_WIDTH / 2, ROOM_HEIGHT / 2, 20, '#9E1B24', 150);
        this.spawnCallout(ROOM_WIDTH / 2, ROOM_HEIGHT / 2 - 36, `+${healAmt} Sangue · +3 Armadura`, '#FF9F9A', 1.1);
        this.chronicleLine = 'Você bebeu da Fonte Carmesim e restaurou suas forças.';
        gameAudio.playRelicPickup();
      } else if (choice === 'pact') {
        const sacrifice = Math.min(Math.max(0, this.playerStats.hp - 4), 5);
        this.playerStats.hp -= sacrifice;
        this.playerStats.bonusBiteDamage += 2;
        this.playerStats.bonusLickDamage += 2;
        this.playerStats.thirst = this.playerStats.maxThirst;
        this.spawnBurst(ROOM_WIDTH / 2, ROOM_HEIGHT / 2, 24, '#C89B3C', 180);
        this.spawnCallout(ROOM_WIDTH / 2, ROOM_HEIGHT / 2 - 36, 'PACTO SELADO · +2 Dano Permanente!', '#C89B3C', 1.15);
        this.chronicleLine = 'Pacto de Sangue selado! Suas Mordidas e Selos estão permanentemente mais fortes.';
        gameAudio.playEcstasy();
      }
      // Push Vesper gently away from shrine center so modal doesn't re-trigger
      this.py = Math.min(ROOM_HEIGHT - WALL_THICKNESS - 40, this.py + 62);
    } else if (choice === 'leave') {
      this.py = Math.min(ROOM_HEIGHT - WALL_THICKNESS - 40, this.py + 62);
    }
    this.setPhase('playing');
    this.dirtyHud = true;
    this.pushHudSnapshot();
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    if (next === 'paused') {
      this.clearInputs();
      gameAudio.setPausedDucking(true);
      this.render();
    } else if (next === 'playing') {
      gameAudio.setPausedDucking(false);
      this.lastTimestamp = performance.now();
      this.render();
    } else {
      this.clearInputs();
      this.render();
    }
    this.callbacks.onPhaseChange(next);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.setPhase('playing');
    }
  }

  public chooseDraftRelicAndAdvance(relicId: RelicId): void {
    applyRelicImmediateEffect(this.playerStats, relicId);
    gameAudio.playRelicPickup();
    const nextStage = this.stageIndex + 1;
    this.loadStage(nextStage, false);
    this.chronicleLine = `Relíquia obtida: ${RELICS[relicId].name}. Prepare-se para a Missão ${STAGES[nextStage].roman}!`;
    this.dirtyHud = true;
    this.pushHudSnapshot();
    this.setPhase('story_intro');
    this.callbacks.onStoryIntro(nextStage);
  }

  public triggerActionFromUi(action: 'bite' | 'lick' | 'dash' | 'dart'): void {
    if (this.phase !== 'playing') return;
    gameAudio.startMusic();
    this.mouseMovedRecently = false;
    if (action === 'bite') this.triggerBiteInput();
    if (action === 'lick') this.triggerLickInput();
    if (action === 'dash') this.dashBuffer = 0.14;
    if (action === 'dart') this.dartBuffer = 0.14;
  }

  private triggerBiteInput(): void {
    this.biteBuffer = 0.14;
    const streak = gameAudio.playBiteVoice();
    if (streak >= 2) {
      const bangs = '!'.repeat(Math.min(4, streak - 1));
      this.spawnCallout(
        this.px + (Math.random() - 0.5) * 26,
        this.py - 34 - Math.min(18, streak * 2),
        `MORDE${bangs}`,
        streak >= 5 ? '#FF9F9A' : '#FFF8F7',
        Math.min(1.45, 0.92 + streak * 0.07)
      );
    }
  }

  private triggerLickInput(): void {
    this.lickBuffer = 0.14;
    const streak = gameAudio.playLickVoice();
    if (streak >= 2) {
      const bangs = '!'.repeat(Math.min(4, streak - 1));
      this.spawnCallout(
        this.px + (Math.random() - 0.5) * 26,
        this.py - 34 - Math.min(18, streak * 2),
        `LAMBE${bangs}`,
        streak >= 5 ? '#72C8DF' : '#C8ECF5',
        Math.min(1.45, 0.92 + streak * 0.07)
      );
    }
  }

  private loadStage(idx: number, isFirstStage: boolean): void {
    this.stageIndex = Math.min(idx, STAGES.length - 1);
    this.metrics.stageIndex = this.stageIndex;
    this.floor = generateDungeonFloor(this.stageIndex, this.playerStats.relics);
    this.currentRoomId = this.floor.startRoomId;
    this.portalActive = false;

    if (!isFirstStage) {
      // Recover modest blood between stages
      this.playerStats.hp = Math.min(this.playerStats.maxHp, this.playerStats.hp + 6);
    }

    this.enterRoom(this.currentRoomId, null);
    const stage = STAGES[this.stageIndex];
    this.stageBannerText = stage.subtitle;
    this.stageBannerTimer = 2.8;
    this.chronicleLine = `${stage.name}: encontre a Sala da Relíquia e derrote ${stage.bossName}.`;
  }

  private enterRoom(roomId: string, cameFrom: Direction | null): void {
    this.currentRoomId = roomId;
    const room = this.floor.rooms[roomId];
    room.visited = true;
    this.roomTransitionAlpha = 0.72;
    this.portalActive = false;

    // Clear room transient state
    this.enemies = [];
    this.pools = [];
    for (const p of this.projectiles) p.active = false;

    // Spawn player in a wide open corridor away from walls & obstacles
    if (cameFrom === null) {
      this.px = ROOM_WIDTH / 2;
      this.py = ROOM_HEIGHT / 2;
    } else if (cameFrom === 'north') {
      this.px = ROOM_WIDTH / 2;
      this.py = WALL_THICKNESS + 44;
    } else if (cameFrom === 'south') {
      this.px = ROOM_WIDTH / 2;
      this.py = ROOM_HEIGHT - WALL_THICKNESS - 44;
    } else if (cameFrom === 'west') {
      this.px = WALL_THICKNESS + 44;
      this.py = ROOM_HEIGHT / 2;
    } else if (cameFrom === 'east') {
      this.px = ROOM_WIDTH - WALL_THICKNESS - 44;
      this.py = ROOM_HEIGHT / 2;
    }
    this.pInvulnTimer = 0.55;

    if ((room.kind === 'combat' || room.kind === 'boss') && !room.cleared) {
      if (hasRelic(this.playerStats, 'shadow_mirror')) {
        this.playerStats.armor = Math.min(
          this.playerStats.maxArmor,
          Math.max(this.playerStats.armor, 5)
        );
      }
      if (room.kind === 'combat') {
        this.spawnCombatWave(room);
      } else if (room.kind === 'boss') {
        this.spawnStageBoss();
      }
    } else if (room.kind === 'relic') {
      this.chronicleLine = room.relicTaken
        ? 'O altar da relíquia já foi reivindicado.'
        : 'Altar de Relíquia descoberto! Aproxime-se para absorver o poder.';
    } else if (room.kind === 'shrine') {
      this.chronicleLine = room.shrineUsed
        ? 'A Fonte de Sangue secou após seu ritual.'
        : 'Fonte de Sangue descoberta! Aproxime-se para curar ou firmar um Pacto.';
    } else if (room.kind === 'boss' && room.cleared) {
      this.portalActive = true;
    }

    this.dirtyHud = true;
  }

  private spawnCombatWave(room: RoomNode): void {
    const stage = STAGES[this.stageIndex];
    const count = 3 + Math.min(3, this.stageIndex + (Math.abs(room.gx + room.gy) % 2));
    const pool = stage.enemyPool;

    // Spawn away from player entry point (>= 200px away) and clear of obstacles
    for (let i = 0; i < count; i++) {
      const archetype = pool[(i + Math.abs(room.gx * 3 + room.gy * 5)) % pool.length];
      const cfg = ENEMY_CONFIGS[archetype];

      let sx = ROOM_WIDTH / 2;
      let sy = ROOM_HEIGHT / 2;
      for (let tries = 0; tries < 30; tries++) {
        const cx = WALL_THICKNESS + 70 + Math.random() * (ROOM_WIDTH - (WALL_THICKNESS + 70) * 2);
        const cy = WALL_THICKNESS + 70 + Math.random() * (ROOM_HEIGHT - (WALL_THICKNESS + 70) * 2);
        const distPlayer = Math.hypot(cx - this.px, cy - this.py);
        if (distPlayer < 210) continue;
        if (this.collidesAnyObstacle(cx, cy, cfg.radius + 10, room.obstacles)) continue;
        sx = cx;
        sy = cy;
        break;
      }

      const hpScale = 1 + this.stageIndex * 0.16;
      const maxHp = Math.round(cfg.hp * hpScale);

      this.enemies.push({
        id: `e-${room.id}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        name: cfg.name,
        archetype,
        isBoss: false,
        hp: maxHp,
        maxHp,
        woundState: 'intact',
        woundTimer: 0,
        silverGuardTimer: 0,
        stunTimer: 0.45, // Brief entrance beat so player reads room safely
        enraged: false,
        x: sx,
        y: sy,
        vx: 0,
        vy: 0,
        radius: cfg.radius,
        speed: cfg.speed * (1 + this.stageIndex * 0.05),
        damage: cfg.damage,
        color: cfg.color,
        accent: cfg.accent,
        facing: Math.atan2(this.py - sy, this.px - sx),
        attackCooldown: 1.0 + i * 0.35,
        telegraphTimer: 0,
        telegraphDuration: 0.5,
        telegraphKind: 'none',
        aimAngle: 0,
        guardCooldown: 2.2 + i * 0.9,
        hitFlash: 0,
        koTimer: 0,
        isDead: false,
        orbitSign: i % 2 === 0 ? 1 : -1,
        walkCycle: 0,
        bossPhase: 1,
        bossPatternIdx: 0,
        intentText: 'Patrulhando',
      });
    }

    this.chronicleLine = `Sala de Combate (${count} presas): Morda alvos intactos e Lamba as feridas abertas!`;
  }

  private spawnStageBoss(): void {
    const stage = STAGES[this.stageIndex];
    let bx = ROOM_WIDTH / 2;
    let by = ROOM_HEIGHT / 2;
    if (this.px < ROOM_WIDTH * 0.35) bx = ROOM_WIDTH * 0.72;
    else if (this.px > ROOM_WIDTH * 0.65) bx = ROOM_WIDTH * 0.28;
    else if (this.py < ROOM_HEIGHT * 0.35) by = ROOM_HEIGHT * 0.72;
    else by = ROOM_HEIGHT * 0.28;

    const paletteMap: Record<BossId, { color: string; accent: string }> = {
      aldric: { color: '#5A4746', accent: '#E6D4A8' },
      carmelia: { color: '#6E1E2B', accent: '#FF9F9A' },
      thorne: { color: '#2F4536', accent: '#E8A4B4' },
      morvath: { color: '#4B413C', accent: '#E5CFA0' },
      vaelen: { color: '#3F2D3A', accent: '#C89B3C' },
      lyra: { color: '#2B355C', accent: '#8ED8F2' },
      seraphina: { color: '#4B5566', accent: '#FFF1B8' },
      malakor: { color: '#240E13', accent: '#C82231' },
    };

    const pal = paletteMap[stage.bossId];
    this.enemies.push({
      id: `boss-${stage.bossId}`,
      name: stage.bossName,
      archetype: 'boss',
      bossId: stage.bossId,
      isBoss: true,
      hp: stage.bossMaxHp,
      maxHp: stage.bossMaxHp,
      woundState: 'intact',
      woundTimer: 0,
      silverGuardTimer: 0,
      stunTimer: 0.75,
      enraged: false,
      x: bx,
      y: by,
      vx: 0,
      vy: 0,
      radius: 30,
      speed: 96 + Math.min(40, this.stageIndex * 5),
      damage: 5 + Math.floor(this.stageIndex / 2),
      color: pal.color,
      accent: pal.accent,
      facing: Math.atan2(this.py - by, this.px - bx),
      attackCooldown: 1.5,
      telegraphTimer: 0,
      telegraphDuration: 0.65,
      telegraphKind: 'none',
      aimAngle: 0,
      guardCooldown: 4.5,
      hitFlash: 0,
      koTimer: 0,
      isDead: false,
      orbitSign: 1,
      walkCycle: 0,
      bossPhase: 1,
      bossPatternIdx: 0,
      intentText: stage.story.bossIntroQuote,
    });

    this.stageBannerText = `CHEFE · ${stage.bossName}`;
    this.stageBannerTimer = 2.8;
    this.chronicleLine = `${stage.bossName}: "${stage.story.bossIntroQuote}"`;
    this.spawnCallout(bx, by - 52, stage.bossName.toUpperCase(), '#C89B3C', 1.15);
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return {
      x: (localX - this.viewOffsetX) / this.viewScale,
      y: (localY - this.viewOffsetY) / this.viewScale,
    };
  }

  private handleMouseMove(e: MouseEvent): void {
    const pt = this.screenToWorld(e.clientX, e.clientY);
    this.mouseWorldX = pt.x;
    this.mouseWorldY = pt.y;
    this.mouseMovedRecently = true;
  }

  private handleMouseDown(e: MouseEvent): void {
    if (this.phase !== 'playing') return;
    gameAudio.startMusic();
    const pt = this.screenToWorld(e.clientX, e.clientY);
    this.mouseWorldX = pt.x;
    this.mouseWorldY = pt.y;
    this.mouseMovedRecently = true;

    if (e.button === 0) {
      this.triggerBiteInput();
    } else if (e.button === 2) {
      this.triggerLickInput();
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        e.preventDefault();
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyM') {
      e.preventDefault();
      gameAudio.toggleMute();
      this.dirtyHud = true;
      return;
    }

    if (code === 'KeyR' && (this.phase === 'playing' || this.phase === 'paused')) {
      e.preventDefault();
      this.startNewRun();
      return;
    }

    if (this.phase !== 'playing') return;

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    const wasHeld = this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (!wasHeld) {
      if (code === 'KeyJ') this.triggerBiteInput();
      if (code === 'KeyK' || code === 'KeyE') this.triggerLickInput();
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.dashBuffer = 0.14;
      }
      if (code === 'KeyQ') this.dartBuffer = 0.14;
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysHeld.delete(e.code);
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.max(0, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.05);

      if (this.phase === 'playing') {
        this.lastFrameDt = dt;
        this.ambientTime += dt;
        this.updatePlaying(dt);
        this.render();

        if (this.dirtyHud || now - this.lastHudPush > 110) {
          this.pushHudSnapshot();
          this.lastHudPush = now;
          this.dirtyHud = false;
        }
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private updatePlaying(dt: number): void {
    // Visual decay ticks even during hitstop
    this.trauma = Math.max(0, this.trauma - dt * 2.4);
    this.roomTransitionAlpha = Math.max(0, this.roomTransitionAlpha - dt * 2.8);
    if (this.stageBannerTimer > 0) {
      this.stageBannerTimer = Math.max(0, this.stageBannerTimer - dt);
      if (this.stageBannerTimer === 0) {
        this.stageBannerText = null;
        this.dirtyHud = true;
      }
    }

    // Handle defeat beat before showing Game Over modal
    if (this.defeatDelayTimer > 0) {
      this.defeatDelayTimer -= dt;
      this.updateParticles(dt);
      this.updateCallouts(dt);
      if (this.defeatDelayTimer <= 0) {
        const activeBoss = this.enemies.find((e) => e.isBoss && !e.isDead);
        const roySyn = hasSynergy(this.playerStats, 'royalty');
        const snapshot: RunMetrics = {
          ...this.metrics,
          score: calculateRunScore(this.metrics, roySyn),
          essenceEarned: calculateEssenceEarned(
            this.metrics,
            this.upgrades.thirstMastery ?? 0,
            roySyn
          ),
          bossHpRemainingPct: activeBoss
            ? Math.max(1, Math.round((activeBoss.hp / activeBoss.maxHp) * 100))
            : undefined,
          causeOfDeath: this.pendingDefeatCause || 'Sangue esgotado',
        };
        this.setPhase('gameover');
        this.callbacks.onRunEnded(false, snapshot);
      }
      return;
    }

    // Hitstop freeze for heavy impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt * 0.35);
      return;
    }

    this.metrics.elapsedSeconds += dt;

    // Cooldowns & buffers
    this.biteCooldown = Math.max(0, this.biteCooldown - dt);
    this.lickCooldown = Math.max(0, this.lickCooldown - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.dartCooldown = Math.max(0, this.dartCooldown - dt);
    this.biteBuffer = Math.max(0, this.biteBuffer - dt);
    this.lickBuffer = Math.max(0, this.lickBuffer - dt);
    this.dashBuffer = Math.max(0, this.dashBuffer - dt);
    this.dartBuffer = Math.max(0, this.dartBuffer - dt);
    this.pInvulnTimer = Math.max(0, this.pInvulnTimer - dt);
    this.pHitFlash = Math.max(0, this.pHitFlash - dt);

    if (this.playerStats.ecstasyTimer > 0) {
      this.playerStats.ecstasyTimer = Math.max(0, this.playerStats.ecstasyTimer - dt);
      if (this.playerStats.ecstasyTimer === 0) {
        this.playerStats.thirst = Math.max(0, this.playerStats.thirst - 3);
        this.dirtyHud = true;
      }
    }

    // Squash & stretch return
    this.pScaleX += (1 - this.pScaleX) * Math.min(1, dt * 14);
    this.pScaleY += (1 - this.pScaleY) * Math.min(1, dt * 14);

    // Player movement: Keyboard + Android Virtual Joystick + Bluetooth Gamepad
    const room = this.floor.rooms[this.currentRoomId];
    let ix = this.virtualMoveX;
    let iy = this.virtualMoveY;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) iy -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) iy += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) ix -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) ix += 1;

    // Poll Android/Desktop Bluetooth Gamepad if connected
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads?.[0];
    if (pad) {
      const gx = Math.abs(pad.axes[0] ?? 0) > 0.18 ? (pad.axes[0] ?? 0) : 0;
      const gy = Math.abs(pad.axes[1] ?? 0) > 0.18 ? (pad.axes[1] ?? 0) : 0;
      if (gx !== 0 || gy !== 0) {
        ix += gx;
        iy += gy;
        this.mouseMovedRecently = false;
      }
      const btn = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
      const justPressed = (idx: number) => btn(idx) && !this.gamepadPrevButtons[idx];
      if (justPressed(0) || justPressed(2)) this.triggerBiteInput(); // A / X
      if (justPressed(1) || justPressed(3)) this.triggerLickInput(); // B / Y
      if (justPressed(4) || justPressed(5)) this.dashBuffer = 0.14; // LB / RB
      if (justPressed(7)) this.dartBuffer = 0.14; // RT
      if (justPressed(9)) this.togglePause(); // Start
      this.gamepadPrevButtons = pad.buttons.map((b) => b.pressed);
    }

    const inputMag = Math.hypot(ix, iy);
    if (inputMag > 1) {
      ix /= inputMag;
      iy /= inputMag;
    }

    // Aim direction: mouse cursor if moved, else smart auto-aim or movement direction
    if (this.mouseMovedRecently) {
      this.pFacing = Math.atan2(this.mouseWorldY - this.py, this.mouseWorldX - this.px);
    } else if (this.autoAimEnabled && this.enemies.length > 0) {
      const autoAngle = selectAutoAimAngle(this.px, this.py, this.enemies, undefined, 340);
      if (autoAngle !== null) {
        this.pFacing = autoAngle;
      } else if (inputMag > 0.1) {
        this.pFacing = Math.atan2(iy, ix);
      }
    } else if (inputMag > 0.1) {
      this.pFacing = Math.atan2(iy, ix);
    }

    // Dash input
    if (this.dashBuffer > 0 && this.dashCooldown <= 0) {
      this.dashBuffer = 0;
      const cdBase =
        (hasRelic(this.playerStats, 'bat_mantle') ? 0.58 : 0.9) * this.playerStats.dashCooldownMult;
      this.dashCooldown = cdBase;
      this.dashActiveTimer = 0.16;
      this.pInvulnTimer = Math.max(this.pInvulnTimer, 0.26);
      this.dashDirX = inputMag > 0.1 ? ix / Math.max(1, inputMag) : Math.cos(this.pFacing);
      this.dashDirY = inputMag > 0.1 ? iy / Math.max(1, inputMag) : Math.sin(this.pFacing);
      this.pScaleX = 1.28;
      this.pScaleY = 0.78;
      gameAudio.playDash();
      gameAudio.vibrate(14, this.hapticsEnabled);
      this.spawnBurst(this.px, this.py, 10, '#005871', 120);
      this.spawnBurst(this.px, this.py, 6, '#7A0012', 90);
      this.dirtyHud = true;
    }

    // Velocity calculation
    const ecstasySpeed = this.playerStats.ecstasyTimer > 0 ? 1.24 : 1.0;
    const baseSpeed = 235 * ecstasySpeed * this.playerStats.moveSpeedMult;
    if (this.dashActiveTimer > 0) {
      this.dashActiveTimer -= dt;
      this.pvx = this.dashDirX * 560;
      this.pvy = this.dashDirY * 560;
      if (Math.random() < 0.7) {
        this.spawnParticle(this.px, this.py, -this.dashDirX * 40, -this.dashDirY * 40, 5, '#005871', 0.25);
      }
      if (hasRelic(this.playerStats, 'bat_mantle')) {
        for (const e of this.enemies) {
          if (e.isDead || e.woundState !== 'intact') continue;
          if (Math.hypot(e.x - this.px, e.y - this.py) < e.radius + this.pRadius + 10) {
            e.woundState = 'wounded';
            e.woundTimer = 5.5;
            e.hitFlash = 0.1;
            this.spawnCallout(e.x, e.y - 26, 'FERIDA SOMBRIA · LAMBA!', '#FF9F9A');
          }
        }
      }
    } else {
      const accel = 16;
      this.pvx += (ix * baseSpeed - this.pvx) * Math.min(1, dt * accel);
      this.pvy += (iy * baseSpeed - this.pvy) * Math.min(1, dt * accel);
    }

    // Integrate player movement + wall/obstacle collisions
    const prevX = this.px;
    const prevY = this.py;
    this.px += this.pvx * dt;
    this.resolveObstacleCollisions(room.obstacles, true);
    this.py += this.pvy * dt;
    this.resolveObstacleCollisions(room.obstacles, false);
    this.clampToRoomAndCheckDoors(room);
    this.pWalkDist += Math.hypot(this.px - prevX, this.py - prevY);

    // Buffered actions: Bite, Lick, Blood Dart (with smart target-state auto-aim on touch/keyboard!)
    if (this.biteBuffer > 0 && this.biteCooldown <= 0) {
      this.biteBuffer = 0;
      if (!this.mouseMovedRecently && this.autoAimEnabled) {
        const a = selectAutoAimAngle(this.px, this.py, this.enemies, 'intact', 240);
        if (a !== null) this.pFacing = a;
      }
      this.performBite();
    }
    if (this.lickBuffer > 0 && this.lickCooldown <= 0) {
      this.lickBuffer = 0;
      if (!this.mouseMovedRecently && this.autoAimEnabled) {
        const a = selectAutoAimAngle(this.px, this.py, this.enemies, 'wounded', 260);
        if (a !== null) this.pFacing = a;
      }
      this.performLick();
    }
    if (this.dartBuffer > 0 && this.dartCooldown <= 0) {
      this.dartBuffer = 0;
      if (!this.mouseMovedRecently && this.autoAimEnabled) {
        const a = selectAutoAimAngle(this.px, this.py, this.enemies, undefined, 460);
        if (a !== null) this.pFacing = a;
      }
      this.performBloodDart();
    }

    // Check Relic pedestal pickup in Relic room
    if (room.kind === 'relic' && !room.relicTaken && room.relicOffered) {
      const distPedestal = Math.hypot(this.px - ROOM_WIDTH / 2, this.py - ROOM_HEIGHT / 2);
      if (distPedestal < 44) {
        room.relicTaken = true;
        applyRelicImmediateEffect(this.playerStats, room.relicOffered);
        const rel = RELICS[room.relicOffered];
        gameAudio.playRelicPickup();
        gameAudio.vibrate([15, 30, 25], this.hapticsEnabled);
        this.spawnBurst(ROOM_WIDTH / 2, ROOM_HEIGHT / 2, 24, '#C89B3C', 190);
        this.spawnCallout(ROOM_WIDTH / 2, ROOM_HEIGHT / 2 - 36, `RELÍQUIA: ${rel.name}`, '#C89B3C', 1.15);
        this.chronicleLine = `${rel.name}: ${rel.description}`;
        this.dirtyHud = true;
      }
    }

    // Check Blood Shrine interaction in Shrine room
    if (room.kind === 'shrine' && !room.shrineUsed) {
      const distShrine = Math.hypot(this.px - ROOM_WIDTH / 2, this.py - ROOM_HEIGHT / 2);
      if (distShrine < 44) {
        this.setPhase('shrine_choice');
        this.callbacks.onShrineChoice(Math.round(this.playerStats.hp), Math.round(this.playerStats.maxHp));
        return;
      }
    }

    // Check Boss Stage Portal after boss defeated
    if (this.portalActive && room.kind === 'boss' && room.cleared) {
      const distPortal = Math.hypot(this.px - ROOM_WIDTH / 2, this.py - (WALL_THICKNESS + 95));
      if (distPortal < 44) {
        this.portalActive = false;
        this.callbacks.onStageCleared(this.stageIndex);
        if (isFinalStage(this.stageIndex)) {
          gameAudio.playVictory();
          gameAudio.vibrate([30, 40, 30, 40, 60], this.hapticsEnabled);
          const roySyn = hasSynergy(this.playerStats, 'royalty');
          const finalMetrics: RunMetrics = {
            ...this.metrics,
            score: calculateRunScore(this.metrics, roySyn) + 1500,
            essenceEarned:
              calculateEssenceEarned(this.metrics, this.upgrades.thirstMastery ?? 0, roySyn) + 60,
          };
          this.setPhase('victory');
          this.callbacks.onRunEnded(true, finalMetrics);
        } else {
          const choices = pickUnownedRelics(this.playerStats.relics, 3, Date.now() + this.stageIndex * 991);
          this.setPhase('relic_draft');
          this.callbacks.onRelicDraft(choices, this.stageIndex + 1);
        }
        return;
      }
    }

    // Update enemies, projectiles, pools, VFX
    this.updateEnemies(dt, room);
    this.updateProjectiles(dt, room);
    this.updatePools(dt);
    this.updateParticles(dt);
    this.updateCallouts(dt);
    this.updateSlashes(dt);
  }

  private performBite(): void {
    const ecstasyMult = this.playerStats.ecstasyTimer > 0 ? 0.72 : 1.0;
    this.biteCooldown = 0.34 * ecstasyMult;
    const reach = hasRelic(this.playerStats, 'ivory_fangs') ? 116 : 96;

    // Slight forward fang lunge!
    const lunge = hasRelic(this.playerStats, 'ivory_fangs') ? 210 : 145;
    this.pvx += Math.cos(this.pFacing) * lunge;
    this.pvy += Math.sin(this.pFacing) * lunge;
    this.pScaleX = 1.24;
    this.pScaleY = 0.82;

    this.spawnSlash('bite', this.px + Math.cos(this.pFacing) * 28, this.py + Math.sin(this.pFacing) * 28, this.pFacing, reach * 0.72, '#C82231');

    // Find best enemy in front cone (generous arc so combat feels super responsive)
    let hitAny = false;
    for (const enemy of this.enemies) {
      if (enemy.isDead) continue;
      const dx = enemy.x - this.px;
      const dy = enemy.y - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist > reach + enemy.radius) continue;

      const angleTo = Math.atan2(dy, dx);
      const diff = Math.abs(normalizeAngle(angleTo - this.pFacing));
      if (diff > 1.15 && dist > enemy.radius + this.pRadius + 16) continue;

      hitAny = true;
      const res = resolveBite(this.playerStats, enemy);
      enemy.hitFlash = 0.09;

      if (res.outcome === 'silver_counter') {
        gameAudio.playSilverRecoil();
        this.trauma = Math.min(1, this.trauma + 0.52);
        this.hitstopTimer = 0.055;
        this.pHitFlash = 0.22;
        this.metrics.damageTaken += res.playerDamageTaken;
        this.metrics.currentStreak = 0;
        // Knock Vesper back
        const kb = 340;
        this.pvx = -Math.cos(angleTo) * kb;
        this.pvy = -Math.sin(angleTo) * kb;
        this.spawnBurst(enemy.x, enemy.y, 18, '#DCE6EE', 210);
        this.spawnSlash('silver_ring', enemy.x, enemy.y, 0, 56, '#DCE6EE');
        this.spawnCallout(enemy.x, enemy.y - enemy.radius - 16, res.calloutText, '#DCE6EE', 1.05);
        this.chronicleLine = 'Contra-ataque de Prata! Espere a guarda baixar ou use Adaga (Q).';
        if (this.playerStats.hp <= 0) {
          this.triggerPlayerDefeat(`Contra-ataque de prata de ${enemy.name}`);
        }
      } else if (res.outcome === 'frenzy_overbite') {
        gameAudio.playBite(false);
        this.trauma = Math.min(1, this.trauma + 0.3);
        this.metrics.currentStreak = 0;
        this.spawnBurst(enemy.x, enemy.y, 14, '#BA1A1A', 170);
        this.spawnBloodPool(enemy.x, enemy.y, 'blood');
        this.spawnCallout(enemy.x, enemy.y - enemy.radius - 16, res.calloutText, '#FF9F9A', 1.0);
        this.chronicleLine = `${enemy.name} entrou em Frenesi! Lamba a ferida antes de morder de novo.`;
      } else {
        gameAudio.playBite(true);
        this.hitstopTimer = 0.042;
        this.trauma = Math.min(1, this.trauma + 0.28);
        enemy.vx += Math.cos(angleTo) * (enemy.isBoss ? 85 : 190);
        enemy.vy += Math.sin(angleTo) * (enemy.isBoss ? 85 : 190);
        this.spawnBurst(enemy.x, enemy.y, 16, '#9E1B24', 180);
        this.spawnCallout(
          enemy.x,
          enemy.y - enemy.radius - 16,
          res.calloutText,
          res.outcome === 'wound_opened' ? '#FF9F9A' : '#C89B3C',
          1.05
        );
        if (res.outcome === 'wound_opened') {
          this.chronicleLine = `Ferida Aberta em ${enemy.name}! Use LAMBER (Dir / K) agora para selar e ganhar Armadura.`;
        }
        if (enemy.hp <= 0) {
          this.handleEnemyKilled(enemy);
        }
      }
      this.dirtyHud = true;
      break; // Crisp single-target fang focus per bite
    }

    if (!hitAny) {
      gameAudio.playBite(false);
    }
  }

  private performLick(): void {
    const ecstasyMult = this.playerStats.ecstasyTimer > 0 ? 0.78 : 1.0;
    this.lickCooldown = 0.36 * ecstasyMult;
    const reach = 132;

    this.pScaleX = 0.88;
    this.pScaleY = 1.16;
    this.spawnSlash('lick', this.px + Math.cos(this.pFacing) * 24, this.py + Math.sin(this.pFacing) * 24, this.pFacing, reach * 0.85, '#72C8DF');

    // 1. Check floor pools first (Blood pools heal, Silver fire burns!)
    let sealedSomething = false;
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const pool = this.pools[i];
      const dist = Math.hypot(pool.x - this.px, pool.y - this.py);
      if (dist <= reach + pool.radius * 0.6) {
        const res = resolveLickPool(this.playerStats, pool);
        this.pools.splice(i, 1);
        sealedSomething = true;
        if (res.outcome === 'healed_blood') {
          gameAudio.playLickSeal(false);
          this.spawnBurst(pool.x, pool.y, 14, '#C82231', 120);
          this.spawnCallout(pool.x, pool.y - 16, res.calloutText, '#FF9F9A', 1.0);
        } else {
          gameAudio.playSilverRecoil();
          this.pHitFlash = 0.2;
          this.trauma = Math.min(1, this.trauma + 0.38);
          this.metrics.damageTaken += Math.abs(res.bloodDelta);
          this.spawnBurst(pool.x, pool.y, 14, '#DCE6EE', 160);
          this.spawnCallout(pool.x, pool.y - 16, res.calloutText, '#DCE6EE', 1.0);
          if (this.playerStats.hp <= 0) {
            this.triggerPlayerDefeat('Fogo consagrado de prata');
          }
        }
        this.dirtyHud = true;
      }
    }

    // 2. Check enemies in spectral lick arc (prioritize wounded enemies!)
    const candidates = this.enemies
      .filter((e) => !e.isDead)
      .filter((e) => {
        const dx = e.x - this.px;
        const dy = e.y - this.py;
        const dist = Math.hypot(dx, dy);
        if (dist > reach + e.radius) return false;
        const angleTo = Math.atan2(dy, dx);
        const diff = Math.abs(normalizeAngle(angleTo - this.pFacing));
        return diff <= 1.25 || dist <= e.radius + this.pRadius + 24;
      })
      .sort((a, b) => (a.woundState === 'wounded' ? -1 : 1) - (b.woundState === 'wounded' ? -1 : 1));

    const prevEcstasy = this.playerStats.ecstasyTimer;

    for (const enemy of candidates) {
      const res = resolveLick(this.playerStats, enemy);
      enemy.hitFlash = 0.08;

      if (res.perfectCycle) {
        sealedSomething = true;
        this.metrics.perfectCycles += 1;
        this.metrics.currentStreak += 1;
        this.metrics.bestStreak = Math.max(this.metrics.bestStreak, this.metrics.currentStreak);
        this.metrics.score = calculateRunScore(this.metrics);

        // Cancel any telegraphed enemy attack!
        enemy.telegraphTimer = 0;
        enemy.telegraphKind = 'none';

        gameAudio.playLickSeal(res.outcome === 'executed_seal');
        this.hitstopTimer = res.outcome === 'executed_seal' ? 0.065 : 0.045;
        this.trauma = Math.min(1, this.trauma + 0.34);
        this.spawnBurst(enemy.x, enemy.y, 20, '#72C8DF', 210);
        this.spawnBurst(enemy.x, enemy.y, 10, '#C89B3C', 140);
        this.spawnCallout(enemy.x, enemy.y - enemy.radius - 18, res.calloutText, '#72C8DF', 1.12);
        this.chronicleLine = `Ciclo Perfeito ×${this.metrics.currentStreak}! +${res.armorGained} Armadura Sombria e +${res.thirstGained} Sede.`;

        if (prevEcstasy <= 0 && this.playerStats.ecstasyTimer > 0) {
          gameAudio.playEcstasy();
          this.spawnCallout(this.px, this.py - 42, 'ÊXTASE CARMESIM!', '#C89B3C', 1.28);
          this.spawnBurst(this.px, this.py, 26, '#C89B3C', 220);
        }

        // Cathedral Seal relic shockwave
        if (res.shockwaveRadius > 0) {
          this.spawnSlash('shockwave', enemy.x, enemy.y, 0, res.shockwaveRadius, '#72C8DF');
          for (const other of this.enemies) {
            if (other.id === enemy.id || other.isDead) continue;
            if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= res.shockwaveRadius) {
              other.stunTimer = Math.max(other.stunTimer, 1.2);
              other.hitFlash = 0.08;
            }
          }
        }

        if (enemy.hp <= 0) {
          this.handleEnemyKilled(enemy);
        }
        this.dirtyHud = true;
        break; // One primary seal per lick (or hit wounded first)
      } else if (res.outcome === 'broke_silver_partial') {
        sealedSomething = true;
        gameAudio.playLickWhiff();
        this.spawnBurst(enemy.x, enemy.y, 10, '#72C8DF', 120);
        this.spawnCallout(enemy.x, enemy.y - enemy.radius - 14, res.calloutText, '#DCE6EE', 0.95);
        this.dirtyHud = true;
        break;
      } else if (!sealedSomething) {
        gameAudio.playLickWhiff();
        this.spawnCallout(enemy.x, enemy.y - enemy.radius - 14, res.calloutText, '#C7B3B1', 0.92);
        this.chronicleLine = 'Presa intacta — use MORDER (Esq / J) antes de Lamber!';
        this.dirtyHud = true;
        break;
      }
    }

    if (!sealedSomething && candidates.length === 0) {
      gameAudio.playLickWhiff();
    }
  }

  private performBloodDart(): void {
    const freeViaCrown =
      hasRelic(this.playerStats, 'eclipse_crown') && this.metrics.currentStreak >= 3;
    if (this.playerStats.thirst < 1 && this.playerStats.ecstasyTimer <= 0 && !freeViaCrown) {
      this.spawnCallout(this.px, this.py - 32, 'Sem Sede (Lamba feridas!)', '#C89B3C', 0.9);
      return;
    }
    this.dartCooldown = 0.44;
    if (this.playerStats.ecstasyTimer <= 0 && !freeViaCrown) {
      this.playerStats.thirst = Math.max(0, this.playerStats.thirst - 1);
    }

    const fan = hasRelic(this.playerStats, 'ancestral_thirst') ? [-0.22, 0, 0.22] : [0];
    const dartDmg = 5 + (hasRelic(this.playerStats, 'eclipse_crown') ? 4 : 0);
    for (const offset of fan) {
      const a = this.pFacing + offset;
      this.spawnProjectile(
        true,
        this.px + Math.cos(a) * 20,
        this.py + Math.sin(a) * 20,
        Math.cos(a) * 460,
        Math.sin(a) * 460,
        7,
        dartDmg,
        '#C82231',
        true,
        1.25
      );
    }
    gameAudio.playDart();
    gameAudio.vibrate(12, this.hapticsEnabled);
    this.dirtyHud = true;
  }

  private handleEnemyKilled(enemy: ActiveEnemy): void {
    if (enemy.isDead) return;
    enemy.isDead = true;
    enemy.koTimer = enemy.isBoss ? 0.65 : 0.34;
    this.metrics.enemiesDefeated += 1;
    if (enemy.isBoss) {
      this.metrics.bossesDefeated += 1;
      this.hitstopTimer = 0.085;
      this.trauma = 0.85;
      this.spawnBurst(enemy.x, enemy.y, 44, '#C82231', 260);
      this.spawnBurst(enemy.x, enemy.y, 26, '#C89B3C', 220);
      this.spawnCallout(enemy.x, enemy.y - 36, `${enemy.name.toUpperCase()} DERROTADO!`, '#C89B3C', 1.35);
      gameAudio.playDoorUnlock();
      gameAudio.vibrate([25, 30, 50], this.hapticsEnabled);
    } else {
      this.spawnBurst(enemy.x, enemy.y, 18, '#9E1B24', 175);
      const poolChance = hasRelic(this.playerStats, 'crimson_heart') ? 0.72 : 0.38;
      if (Math.random() < poolChance) {
        this.spawnBloodPool(enemy.x, enemy.y, 'blood');
      }
      gameAudio.vibrate(18, this.hapticsEnabled);
    }
    const roySyn = hasSynergy(this.playerStats, 'royalty');
    this.metrics.score = calculateRunScore(this.metrics, roySyn);
    this.metrics.essenceEarned = calculateEssenceEarned(
      this.metrics,
      this.upgrades.thirstMastery ?? 0,
      roySyn
    );
    this.dirtyHud = true;
  }

  private updateEnemies(dt: number, room: RoomNode): void {
    let aliveCount = 0;
    this.attackTokenPool = 3;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.isDead) {
        e.koTimer -= dt;
        e.x += e.vx * dt * 0.5;
        e.y += e.vy * dt * 0.5;
        if (e.koTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      aliveCount++;
      e.hitFlash = Math.max(0, e.hitFlash - dt);

      // Wound countdown: if left unsealed too long, enemy enrages and drips blood!
      if (e.woundState === 'wounded') {
        e.woundTimer -= dt;
        if (Math.random() < dt * 7) {
          this.spawnParticle(e.x, e.y + 4, (Math.random() - 0.5) * 30, 15, 3.2, '#9E1B24', 0.4);
        }
        if (e.woundTimer <= 0) {
          e.woundState = 'frenzied';
          e.enraged = true;
          this.spawnBloodPool(e.x, e.y, 'blood');
          this.spawnCallout(e.x, e.y - e.radius - 14, 'FERIDA ESTOUROU · FRENESI!', '#BA1A1A', 0.92);
        }
      }

      if (e.woundState === 'silver_guard') {
        e.silverGuardTimer -= dt;
        if (e.silverGuardTimer <= 0) {
          e.woundState = 'intact';
          e.intentText = 'Abertura — Morda!';
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        e.vx *= Math.pow(0.05, dt);
        e.vy *= Math.pow(0.05, dt);
        this.integrateEnemy(e, dt, room.obstacles);
        continue;
      }

      if (e.isBoss) {
        this.updateBossBehavior(e, dt, room);
      } else {
        this.updateRegularEnemyBehavior(e, dt);
      }

      this.integrateEnemy(e, dt, room.obstacles);

      // Contact damage check (with telegraph fairness & invulnerability frames)
      const distPlayer = Math.hypot(this.px - e.x, this.py - e.y);
      if (distPlayer < this.pRadius + e.radius - 2 && this.pInvulnTimer <= 0 && this.dashActiveTimer <= 0) {
        this.damagePlayer(e.damage, e.name, Math.atan2(this.py - e.y, this.px - e.x));
      }
    }

    // Room cleared check!
    if (aliveCount === 0 && !room.cleared) {
      room.cleared = true;
      this.metrics.roomsCleared += 1;
      const roySyn = hasSynergy(this.playerStats, 'royalty');
      if (roySyn) {
        this.playerStats.hp = Math.min(this.playerStats.maxHp, this.playerStats.hp + 2);
      }
      this.metrics.score = calculateRunScore(this.metrics, roySyn);
      this.metrics.essenceEarned = calculateEssenceEarned(
        this.metrics,
        this.upgrades.thirstMastery ?? 0,
        roySyn
      );
      gameAudio.playDoorUnlock();

      const stage = STAGES[this.stageIndex];
      if (room.kind === 'boss') {
        this.portalActive = true;
        this.chronicleLine = `${stage.story.victoryNote} Entre no Portal no topo da sala.`;
      } else {
        this.chronicleLine = 'Sala purgada! As portas góticas se abriram.';
      }
      this.dirtyHud = true;
    }
  }

  private updateRegularEnemyBehavior(e: ActiveEnemy, dt: number): void {
    const dx = this.px - e.x;
    const dy = this.py - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const angle = Math.atan2(dy, dx);
    e.facing = angle;
    const rageMult = e.enraged ? 1.38 : 1.0;
    const cfg = ENEMY_CONFIGS[e.archetype as EnemyArchetype];

    // Periodic Silver Guard telegraph for guard/knight/inquisitor archetypes
    if (cfg.canSilverGuard && e.woundState === 'intact') {
      e.guardCooldown -= dt;
      if (e.guardCooldown <= 0 && dist < 240) {
        e.woundState = 'silver_guard';
        e.silverGuardTimer = 1.8;
        e.guardCooldown = 5.4 + Math.random() * 2;
        e.intentText = 'Guarda de Prata!';
        this.spawnCallout(e.x, e.y - e.radius - 14, 'GUARDA DE PRATA', '#DCE6EE', 0.85);
      }
    }

    // Active attack telegraph countdown
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      e.vx *= Math.pow(0.08, dt);
      e.vy *= Math.pow(0.08, dt);
      if (e.telegraphTimer <= 0) {
        if (e.telegraphKind === 'charge') {
          e.vx = Math.cos(e.aimAngle) * 390 * rageMult;
          e.vy = Math.sin(e.aimAngle) * 390 * rageMult;
          e.attackCooldown = 1.6;
        } else if (e.telegraphKind === 'shoot') {
          const speed = 265 * rageMult;
          if (e.archetype === 'ash_nun') {
            for (let k = 0; k < 4; k++) {
              const a = e.aimAngle + (k * Math.PI) / 2;
              this.spawnProjectile(false, e.x, e.y, Math.cos(a) * speed, Math.sin(a) * speed, 6, e.damage, '#FF9F9A', false, 2.2);
            }
          } else {
            this.spawnProjectile(false, e.x, e.y, Math.cos(e.aimAngle) * speed, Math.sin(e.aimAngle) * speed, 6, e.damage, '#E2A84B', false, 2.3);
          }
          e.attackCooldown = 2.0 / rageMult;
        } else if (e.telegraphKind === 'sniper') {
          const speed = 420;
          this.spawnProjectile(false, e.x, e.y, Math.cos(e.aimAngle) * speed, Math.sin(e.aimAngle) * speed, 6, e.damage, '#DCE6EE', false, 2.2);
          e.attackCooldown = 2.4 / rageMult;
        } else if (e.telegraphKind === 'teleport') {
          // Eclipse Wraith short phase blink behind/beside player
          const bx = this.px - Math.cos(e.aimAngle) * 115;
          const by = this.py - Math.sin(e.aimAngle) * 115;
          e.x = Math.max(WALL_THICKNESS + 36, Math.min(ROOM_WIDTH - WALL_THICKNESS - 36, bx));
          e.y = Math.max(WALL_THICKNESS + 36, Math.min(ROOM_HEIGHT - WALL_THICKNESS - 36, by));
          this.spawnBurst(e.x, e.y, 12, '#8ED8F2', 120);
          e.attackCooldown = 2.2 / rageMult;
        }
        e.telegraphKind = 'none';
      }
      return;
    }

    e.attackCooldown -= dt;

    if (cfg.behavior === 'ranged_kiter' || cfg.behavior === 'alchemist') {
      const ideal = cfg.behavior === 'alchemist' ? 235 : 215;
      const radial = dist < ideal - 35 ? -1 : dist > ideal + 45 ? 1 : 0;
      const perpX = -Math.sin(angle) * e.orbitSign;
      const perpY = Math.cos(angle) * e.orbitSign;
      const tx = (Math.cos(angle) * radial + perpX * 0.7) * e.speed * rageMult;
      const ty = (Math.sin(angle) * radial + perpY * 0.7) * e.speed * rageMult;
      e.vx += (tx - e.vx) * Math.min(1, dt * 6);
      e.vy += (ty - e.vy) * Math.min(1, dt * 6);

      if (e.attackCooldown <= 0 && this.attackTokenPool > 0) {
        this.attackTokenPool--;
        if (cfg.behavior === 'alchemist' && Math.random() < 0.5) {
          this.spawnBloodPool(
            this.px + (Math.random() - 0.5) * 70,
            this.py + (Math.random() - 0.5) * 70,
            Math.random() < 0.65 ? 'silver_fire' : 'blood'
          );
          e.attackCooldown = 2.6;
        } else {
          e.telegraphKind = 'shoot';
          e.telegraphDuration = 0.55;
          e.telegraphTimer = 0.55;
          e.aimAngle = angle;
        }
      }
    } else if (cfg.behavior === 'charger' || cfg.behavior === 'zealot') {
      e.vx += (Math.cos(angle) * e.speed * 0.78 * rageMult - e.vx) * Math.min(1, dt * 5);
      e.vy += (Math.sin(angle) * e.speed * 0.78 * rageMult - e.vy) * Math.min(1, dt * 5);
      if (e.attackCooldown <= 0 && dist < 300 && this.attackTokenPool > 0) {
        this.attackTokenPool--;
        e.telegraphKind = 'charge';
        e.telegraphDuration = cfg.behavior === 'zealot' ? 0.42 : 0.48;
        e.telegraphTimer = e.telegraphDuration;
        e.aimAngle = angle;
      }
    } else if (cfg.behavior === 'wraith') {
      const perpX = -Math.sin(angle) * e.orbitSign;
      const perpY = Math.cos(angle) * e.orbitSign;
      e.vx += ((Math.cos(angle) * 0.5 + perpX * 0.85) * e.speed * rageMult - e.vx) * Math.min(1, dt * 6);
      e.vy += ((Math.sin(angle) * 0.5 + perpY * 0.85) * e.speed * rageMult - e.vy) * Math.min(1, dt * 6);
      if (e.attackCooldown <= 0 && this.attackTokenPool > 0) {
        this.attackTokenPool--;
        e.telegraphKind = 'teleport';
        e.telegraphDuration = 0.55;
        e.telegraphTimer = 0.55;
        e.aimAngle = angle;
      }
    } else if (cfg.behavior === 'orbiter') {
      const perpX = -Math.sin(angle) * e.orbitSign;
      const perpY = Math.cos(angle) * e.orbitSign;
      const inward = dist > 110 ? 0.65 : -0.25;
      const tx = (Math.cos(angle) * inward + perpX * 0.9) * e.speed * rageMult;
      const ty = (Math.sin(angle) * inward + perpY * 0.9) * e.speed * rageMult;
      e.vx += (tx - e.vx) * Math.min(1, dt * 6);
      e.vy += (ty - e.vy) * Math.min(1, dt * 6);
    } else if (cfg.behavior === 'sniper') {
      const radial = dist < 240 ? -0.8 : dist > 340 ? 0.8 : 0;
      const tx = Math.cos(angle) * radial * e.speed;
      const ty = Math.sin(angle) * radial * e.speed;
      e.vx += (tx - e.vx) * Math.min(1, dt * 5);
      e.vy += (ty - e.vy) * Math.min(1, dt * 5);
      if (e.attackCooldown <= 0 && this.attackTokenPool > 0) {
        this.attackTokenPool--;
        e.telegraphKind = 'sniper';
        e.telegraphDuration = 0.72;
        e.telegraphTimer = 0.72;
        e.aimAngle = angle;
      }
    } else {
      const speedMod = e.woundState === 'silver_guard' ? 0.55 : 1.0;
      const tx = Math.cos(angle) * e.speed * speedMod * rageMult;
      const ty = Math.sin(angle) * e.speed * speedMod * rageMult;
      e.vx += (tx - e.vx) * Math.min(1, dt * 5.5);
      e.vy += (ty - e.vy) * Math.min(1, dt * 5.5);
    }
  }

  private updateBossBehavior(boss: ActiveEnemy, dt: number, room: RoomNode): void {
    const dx = this.px - boss.x;
    const dy = this.py - boss.y;
    const dist = Math.hypot(dx, dy) || 1;
    const angle = Math.atan2(dy, dx);
    boss.facing = angle;
    const stage = STAGES[this.stageIndex];

    // Phase 2 trigger at 50% HP
    if (boss.bossPhase === 1 && boss.hp <= boss.maxHp * 0.5) {
      boss.bossPhase = 2;
      boss.hitFlash = 0.25;
      this.trauma = Math.min(1, this.trauma + 0.55);
      this.spawnBurst(boss.x, boss.y, 30, '#C89B3C', 220);
      this.spawnCallout(boss.x, boss.y - 48, 'FASE II · FÚRIA DESPERTA!', '#C89B3C', 1.2);
      this.chronicleLine = `${boss.name}: "${stage.story.bossPhase2Quote}"`;
      gameAudio.vibrate([20, 25, 40], this.hapticsEnabled);
      this.dirtyHud = true;
    }

    const phaseMult = boss.bossPhase === 2 ? 1.25 : 1.0;

    if (boss.bossId === 'carmelia') {
      for (let i = this.pools.length - 1; i >= 0; i--) {
        const p = this.pools[i];
        if (p.kind === 'blood' && Math.hypot(p.x - boss.x, p.y - boss.y) < boss.radius + p.radius) {
          this.pools.splice(i, 1);
          boss.hp = Math.min(boss.maxHp, boss.hp + 7);
          this.spawnCallout(boss.x, boss.y - 42, 'CARMÉLIA ABSORVEU SANGUE (+7)', '#FF9F9A', 0.92);
          this.dirtyHud = true;
        }
      }
    }

    if (boss.telegraphTimer > 0) {
      boss.telegraphTimer -= dt;
      boss.vx *= Math.pow(0.06, dt);
      boss.vy *= Math.pow(0.06, dt);
      if (boss.telegraphTimer <= 0) {
        this.executeBossAttack(boss, room);
      }
      return;
    }

    const speedFactor = boss.woundState === 'silver_guard' ? 0.5 : 1.0;
    const tx = Math.cos(angle) * boss.speed * speedFactor * phaseMult;
    const ty = Math.sin(angle) * boss.speed * speedFactor * phaseMult;
    boss.vx += (tx - boss.vx) * Math.min(1, dt * 4.5);
    boss.vy += (ty - boss.vy) * Math.min(1, dt * 4.5);

    boss.attackCooldown -= dt;
    if (boss.attackCooldown > 0) return;

    const pattern = boss.bossPatternIdx % 3;
    boss.bossPatternIdx++;

    if (boss.bossId === 'aldric') {
      if (pattern === 0) {
        boss.telegraphKind = 'halberd';
        boss.telegraphDuration = 0.65;
        boss.telegraphTimer = 0.65;
        boss.aimAngle = angle;
        boss.intentText = 'Investida de Alabarda (Esquive e Morda!)';
      } else if (pattern === 1) {
        boss.woundState = 'silver_guard';
        boss.silverGuardTimer = 2.4;
        boss.attackCooldown = 2.6;
        boss.intentText = 'Lanterna de Prata erguida — NÃO MORDA!';
        this.spawnCallout(boss.x, boss.y - 46, 'LANTERNA DE PRATA!', '#DCE6EE', 1.05);
      } else {
        boss.telegraphKind = 'silver_nova';
        boss.telegraphDuration = 0.78;
        boss.telegraphTimer = 0.78;
        boss.aimAngle = angle;
        boss.intentText = 'Nova de Prata (Sele ferida para cancelar!)';
      }
    } else if (boss.bossId === 'carmelia') {
      if (pattern === 0) {
        boss.telegraphKind = 'teleport';
        boss.telegraphDuration = 0.55;
        boss.telegraphTimer = 0.55;
        boss.intentText = 'Teleporte Carmesim + Poça de Sangue';
      } else {
        boss.telegraphKind = 'silver_nova';
        boss.telegraphDuration = 0.68;
        boss.telegraphTimer = 0.68;
        boss.aimAngle = angle;
        boss.intentText = 'Pranto de Sangue (Anel de projéteis)';
      }
    } else if (boss.bossId === 'thorne') {
      if (pattern === 0) {
        boss.telegraphKind = 'sniper';
        boss.telegraphDuration = 0.62;
        boss.telegraphTimer = 0.62;
        boss.aimAngle = angle;
        boss.intentText = 'Rajada de Espinhos Venenosos';
      } else if (pattern === 1) {
        this.spawnBloodPool(this.px + (Math.random() - 0.5) * 90, this.py + (Math.random() - 0.5) * 90, 'silver_fire');
        this.spawnBloodPool(boss.x, boss.y, 'blood');
        boss.telegraphKind = 'halberd';
        boss.telegraphDuration = 0.58;
        boss.telegraphTimer = 0.58;
        boss.aimAngle = angle;
        boss.intentText = 'Investida do Jardineiro';
      } else {
        boss.telegraphKind = 'silver_nova';
        boss.telegraphDuration = 0.72;
        boss.telegraphTimer = 0.72;
        boss.aimAngle = angle;
        boss.intentText = 'Tempestade de Pétalas Negras';
      }
    } else if (boss.bossId === 'morvath') {
      if (pattern === 0) {
        boss.woundState = 'silver_guard';
        boss.silverGuardTimer = 2.2;
        boss.attackCooldown = 2.3;
        boss.intentText = 'Correntes de Prata — Quebre com Q!';
        this.spawnCallout(boss.x, boss.y - 46, 'CORRENTES DE PRATA!', '#DCE6EE', 1.05);
      } else if (pattern === 1) {
        boss.telegraphKind = 'halberd';
        boss.telegraphDuration = 0.6;
        boss.telegraphTimer = 0.6;
        boss.aimAngle = angle;
        boss.intentText = 'Golpe do Carcereiro';
      } else {
        boss.telegraphKind = 'silver_nova';
        boss.telegraphDuration = 0.72;
        boss.telegraphTimer = 0.72;
        boss.aimAngle = angle;
        boss.intentText = 'Onda de Cinzas do Ossário';
      }
    } else if (boss.bossId === 'vaelen') {
      if (pattern === 0) {
        boss.telegraphKind = 'sniper';
        boss.telegraphDuration = 0.68;
        boss.telegraphTimer = 0.68;
        boss.aimAngle = angle;
        boss.intentText = 'Rajada de Bestas de Prata';
      } else if (pattern === 1) {
        boss.woundState = 'silver_guard';
        boss.silverGuardTimer = 2.1;
        this.spawnBloodPool(this.px + (Math.random() - 0.5) * 90, this.py + (Math.random() - 0.5) * 90, 'silver_fire');
        boss.attackCooldown = 2.2;
        boss.intentText = 'Selo de Prata + Guarda (Não morda!)';
        this.spawnCallout(boss.x, boss.y - 46, 'FOGO CONSAGRADO!', '#DCE6EE', 1.0);
      } else {
        boss.telegraphKind = 'silver_nova';
        boss.telegraphDuration = 0.74;
        boss.telegraphTimer = 0.74;
        boss.aimAngle = angle;
        boss.intentText = 'Julgamento da Alvorada';
      }
    } else if (boss.bossId === 'lyra') {
      if (pattern === 0) {
        boss.telegraphKind = 'teleport';
        boss.telegraphDuration = 0.52;
        boss.telegraphTimer = 0.52;
        boss.intentText = 'Deslocamento do Eclipse';
      } else if (pattern === 1) {
        boss.telegraphKind = 'sniper';
        boss.telegraphDuration = 0.62;
        boss.telegraphTimer = 0.62;
        boss.aimAngle = angle;
        boss.intentText = 'Feixe de Sigilos Arcanos';
      } else {
        boss.telegraphKind = 'silver_nova';
        boss.telegraphDuration = 0.68;
        boss.telegraphTimer = 0.68;
        boss.aimAngle = angle;
        boss.intentText = 'Espiral do Eclipse';
      }
    } else if (boss.bossId === 'seraphina') {
      if (pattern === 0) {
        boss.telegraphKind = 'sword_dash';
        boss.telegraphDuration = 0.52;
        boss.telegraphTimer = 0.52;
        boss.aimAngle = angle;
        boss.intentText = 'Estocada Relâmpago Solar';
      } else if (pattern === 1) {
        boss.woundState = 'silver_guard';
        boss.silverGuardTimer = 2.0;
        boss.attackCooldown = 2.0;
        boss.intentText = 'Égide Solar — NÃO MORDA!';
        this.spawnCallout(boss.x, boss.y - 46, 'ÉGIDE SOLAR!', '#FFF1B8', 1.05);
      } else {
        boss.telegraphKind = 'sniper';
        boss.telegraphDuration = 0.6;
        boss.telegraphTimer = 0.6;
        boss.aimAngle = angle;
        boss.intentText = 'Lanças da Alvorada';
      }
    } else {
      // Arquiduque Malakor — Final Boss (Mission VIII)
      if (pattern === 0) {
        boss.telegraphKind = 'sword_dash';
        boss.telegraphDuration = 0.55;
        boss.telegraphTimer = 0.55;
        boss.aimAngle = angle;
        boss.intentText = 'Estocada do Arquiduque';
      } else if (pattern === 1) {
        boss.telegraphKind = 'silver_nova';
        boss.telegraphDuration = 0.7;
        boss.telegraphTimer = 0.7;
        boss.aimAngle = angle;
        boss.intentText = 'Eclipse de Sangue (Lamba poças!)';
      } else {
        boss.woundState = 'silver_guard';
        boss.silverGuardTimer = 1.9;
        boss.attackCooldown = 2.0;
        boss.intentText = 'Escudo da Lua de Prata — NÃO MORDA!';
        this.spawnCallout(boss.x, boss.y - 48, 'ESCUDO LUNAR!', '#DCE6EE', 1.05);
      }
    }

    if (dist < 140 && boss.woundState === 'wounded') {
      boss.intentText = 'FERIDA ABERTA — LAMBA AGORA!';
    }
    this.dirtyHud = true;
  }

  private executeBossAttack(boss: ActiveEnemy, room: RoomNode): void {
    const countBase = boss.bossPhase === 2 ? 12 : 8;
    const kind = boss.telegraphKind;
    boss.telegraphKind = 'none';

    if (kind === 'halberd' || kind === 'sword_dash') {
      boss.vx = Math.cos(boss.aimAngle) * (kind === 'sword_dash' ? 520 : 440);
      boss.vy = Math.sin(boss.aimAngle) * (kind === 'sword_dash' ? 520 : 440);
      this.spawnSlash('bite', boss.x, boss.y, boss.aimAngle, 86, boss.accent);
      // Shoot 3 fan projectiles for Malakor
      if (boss.bossId === 'malakor') {
        for (const off of [-0.28, 0, 0.28]) {
          const a = boss.aimAngle + off;
          this.spawnProjectile(false, boss.x, boss.y, Math.cos(a) * 320, Math.sin(a) * 320, 7, boss.damage, '#C82231', false, 2.4);
        }
        this.spawnBloodPool(boss.x, boss.y, 'blood');
      }
      boss.attackCooldown = boss.bossPhase === 2 ? 1.5 : 1.95;
      boss.intentText = 'Recuperando — MORDA!';
    } else if (kind === 'silver_nova') {
      const speed = boss.bossPhase === 2 ? 275 : 235;
      const color = boss.bossId === 'malakor' || boss.bossId === 'carmelia' ? '#FF9F9A' : '#DCE6EE';
      for (let i = 0; i < countBase; i++) {
        const a = boss.aimAngle + (i * Math.PI * 2) / countBase;
        this.spawnProjectile(false, boss.x, boss.y, Math.cos(a) * speed, Math.sin(a) * speed, 7, boss.damage, color, false, 2.8);
      }
      if (boss.bossId === 'malakor' || boss.bossId === 'carmelia') {
        this.spawnBloodPool(boss.x + (Math.random() - 0.5) * 80, boss.y + (Math.random() - 0.5) * 80, 'blood');
      }
      this.trauma = Math.min(1, this.trauma + 0.35);
      boss.attackCooldown = boss.bossPhase === 2 ? 1.65 : 2.15;
      boss.intentText = 'Abertura — Morda!';
    } else if (kind === 'teleport') {
      this.spawnBloodPool(boss.x, boss.y, 'blood');
      this.spawnBurst(boss.x, boss.y, 18, '#9E1B24', 160);
      const corners = [
        { x: 220, y: 185 },
        { x: ROOM_WIDTH - 220, y: 185 },
        { x: 220, y: ROOM_HEIGHT - 185 },
        { x: ROOM_WIDTH - 220, y: ROOM_HEIGHT - 185 },
      ];
      // Pick corner farthest from player and not inside obstacle
      let best = corners[0];
      let bestDist = -1;
      for (const c of corners) {
        if (this.collidesAnyObstacle(c.x, c.y, boss.radius, room.obstacles)) continue;
        const d = Math.hypot(c.x - this.px, c.y - this.py);
        if (d > bestDist) {
          bestDist = d;
          best = c;
        }
      }
      boss.x = best.x;
      boss.y = best.y;
      this.spawnBurst(boss.x, boss.y, 18, '#FF9F9A', 160);
      boss.attackCooldown = 1.45;
      boss.intentText = 'Vulnerável — Morda ou Lamba a poça!';
    } else if (kind === 'sniper') {
      const spread = boss.bossPhase === 2 ? [-0.34, -0.17, 0, 0.17, 0.34] : [-0.22, 0, 0.22];
      for (const off of spread) {
        const a = boss.aimAngle + off;
        this.spawnProjectile(false, boss.x, boss.y, Math.cos(a) * 380, Math.sin(a) * 380, 6, boss.damage, '#E2C890', false, 2.4);
      }
      boss.attackCooldown = boss.bossPhase === 2 ? 1.55 : 2.0;
      boss.intentText = 'Recarregando besta — Morda!';
    }
    this.dirtyHud = true;
  }

  private integrateEnemy(e: ActiveEnemy, dt: number, obstacles: ObstacleRect[]): void {
    const prevX = e.x;
    const prevY = e.y;
    e.x += e.vx * dt;
    e.y += e.vy * dt;

    // Room bounds
    const minX = WALL_THICKNESS + e.radius;
    const maxX = ROOM_WIDTH - WALL_THICKNESS - e.radius;
    const minY = WALL_THICKNESS + e.radius;
    const maxY = ROOM_HEIGHT - WALL_THICKNESS - e.radius;
    if (e.x < minX) {
      e.x = minX;
      e.vx *= -0.4;
    } else if (e.x > maxX) {
      e.x = maxX;
      e.vx *= -0.4;
    }
    if (e.y < minY) {
      e.y = minY;
      e.vy *= -0.4;
    } else if (e.y > maxY) {
      e.y = maxY;
      e.vy *= -0.4;
    }

    // Soft separation from obstacles
    for (const obs of obstacles) {
      const closestX = Math.max(obs.x, Math.min(e.x, obs.x + obs.w));
      const closestY = Math.max(obs.y, Math.min(e.y, obs.y + obs.h));
      const dx = e.x - closestX;
      const dy = e.y - closestY;
      const d = Math.hypot(dx, dy);
      if (d < e.radius && d > 0.001) {
        const push = e.radius - d;
        e.x += (dx / d) * push;
        e.y += (dy / d) * push;
      }
    }

    // Soft separation between enemies
    for (const other of this.enemies) {
      if (other === e || other.isDead) continue;
      const dx = e.x - other.x;
      const dy = e.y - other.y;
      const d = Math.hypot(dx, dy);
      const minD = e.radius + other.radius;
      if (d < minD && d > 0.01) {
        const push = (minD - d) * 0.35;
        e.x += (dx / d) * push;
        e.y += (dy / d) * push;
      }
    }

    e.walkCycle += Math.hypot(e.x - prevX, e.y - prevY) * 0.08;
  }

  private damagePlayer(amount: number, sourceName: string, knockAngle: number): void {
    const res = applyPlayerDamage(this.playerStats, amount);
    this.pInvulnTimer = 0.72;
    this.pHitFlash = 0.24;
    this.hitstopTimer = 0.048;
    this.trauma = Math.min(1, this.trauma + 0.55);
    this.pvx += Math.cos(knockAngle) * 260;
    this.pvy += Math.sin(knockAngle) * 260;
    this.metrics.damageTaken += res.hpLost + res.armorAbsorbed;
    this.metrics.currentStreak = 0;

    gameAudio.playHurt();
    gameAudio.vibrate([28, 20, 28], this.hapticsEnabled);
    this.spawnBurst(this.px, this.py, 16, res.armorAbsorbed > 0 ? '#72C8DF' : '#9E1B24', 180);

    const msg =
      res.armorAbsorbed > 0 && res.hpLost === 0
        ? `ARMADURA ABSORVEU (-${res.armorAbsorbed})`
        : `-${res.hpLost} SANGUE`;
    this.spawnCallout(this.px, this.py - 32, msg, res.hpLost === 0 ? '#72C8DF' : '#FF9F9A', 1.02);

    if (res.defeated) {
      this.triggerPlayerDefeat(sourceName);
    }
    this.dirtyHud = true;
  }

  private triggerPlayerDefeat(cause: string): void {
    if (this.defeatDelayTimer > 0) return;
    this.defeatDelayTimer = 0.58;
    this.pendingDefeatCause = cause;
    this.clearInputs();
    gameAudio.playDefeat();
    this.spawnBurst(this.px, this.py, 36, '#9E1B24', 240);
  }

  private collidesAnyObstacle(x: number, y: number, r: number, obstacles: ObstacleRect[]): boolean {
    for (const obs of obstacles) {
      const cx = Math.max(obs.x, Math.min(x, obs.x + obs.w));
      const cy = Math.max(obs.y, Math.min(y, obs.y + obs.h));
      if (Math.hypot(x - cx, y - cy) < r) return true;
    }
    return false;
  }

  private resolveObstacleCollisions(obstacles: ObstacleRect[], isXAxis: boolean): void {
    for (const obs of obstacles) {
      const closestX = Math.max(obs.x, Math.min(this.px, obs.x + obs.w));
      const closestY = Math.max(obs.y, Math.min(this.py, obs.y + obs.h));
      const dx = this.px - closestX;
      const dy = this.py - closestY;
      const dist = Math.hypot(dx, dy);
      if (dist < this.pRadius) {
        if (dist > 0.001) {
          const push = this.pRadius - dist;
          this.px += (dx / dist) * push;
          this.py += (dy / dist) * push;
        } else if (isXAxis) {
          this.px = this.px < obs.x + obs.w / 2 ? obs.x - this.pRadius : obs.x + obs.w + this.pRadius;
        } else {
          this.py = this.py < obs.y + obs.h / 2 ? obs.y - this.pRadius : obs.y + obs.h + this.pRadius;
        }
      }
    }
  }

  private clampToRoomAndCheckDoors(room: RoomNode): void {
    const minX = WALL_THICKNESS + this.pRadius;
    const maxX = ROOM_WIDTH - WALL_THICKNESS - this.pRadius;
    const minY = WALL_THICKNESS + this.pRadius;
    const maxY = ROOM_HEIGHT - WALL_THICKNESS - this.pRadius;
    const inDoorX = Math.abs(this.px - ROOM_WIDTH / 2) < DOOR_WIDTH * 0.42;
    const inDoorY = Math.abs(this.py - ROOM_HEIGHT / 2) < DOOR_WIDTH * 0.42;

    if (room.cleared) {
      if (room.doors.north && inDoorX && this.py <= minY + 4 && this.pvy < -10) {
        this.enterRoom(room.doors.north, 'south');
        return;
      }
      if (room.doors.south && inDoorX && this.py >= maxY - 4 && this.pvy > 10) {
        this.enterRoom(room.doors.south, 'north');
        return;
      }
      if (room.doors.west && inDoorY && this.px <= minX + 4 && this.pvx < -10) {
        this.enterRoom(room.doors.west, 'east');
        return;
      }
      if (room.doors.east && inDoorY && this.px >= maxX - 4 && this.pvx > 10) {
        this.enterRoom(room.doors.east, 'west');
        return;
      }
    }

    this.px = Math.max(minX, Math.min(maxX, this.px));
    this.py = Math.max(minY, Math.min(maxY, this.py));
  }

  private spawnProjectile(
    fromPlayer: boolean,
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number,
    damage: number,
    color: string,
    breaksSilver: boolean,
    ttl: number
  ): void {
    for (const p of this.projectiles) {
      if (!p.active) {
        p.active = true;
        p.fromPlayer = fromPlayer;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.radius = radius;
        p.damage = damage;
        p.color = color;
        p.breaksSilver = breaksSilver;
        p.ttl = ttl;
        return;
      }
    }
  }

  private updateProjectiles(dt: number, room: RoomNode): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.ttl -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (
        p.ttl <= 0 ||
        p.x < WALL_THICKNESS ||
        p.x > ROOM_WIDTH - WALL_THICKNESS ||
        p.y < WALL_THICKNESS ||
        p.y > ROOM_HEIGHT - WALL_THICKNESS ||
        this.collidesAnyObstacle(p.x, p.y, p.radius, room.obstacles)
      ) {
        p.active = false;
        this.spawnBurst(p.x, p.y, 5, p.color, 90);
        continue;
      }

      if (p.fromPlayer) {
        for (const e of this.enemies) {
          if (e.isDead) continue;
          if (Math.hypot(p.x - e.x, p.y - e.y) < p.radius + e.radius) {
            p.active = false;
            e.hp = Math.max(0, e.hp - p.damage);
            e.hitFlash = 0.08;
            if (p.breaksSilver && e.woundState === 'silver_guard') {
              e.woundState = 'intact';
              e.silverGuardTimer = 0;
              e.stunTimer = Math.max(e.stunTimer, 0.7);
              this.spawnBurst(e.x, e.y, 16, '#DCE6EE', 190);
              this.spawnCallout(e.x, e.y - e.radius - 16, 'GUARDA QUEBRADA · MORDA!', '#C89B3C', 1.05);
            } else {
              this.spawnBurst(e.x, e.y, 8, '#C82231', 120);
            }
            if (e.hp <= 0) {
              this.handleEnemyKilled(e);
            }
            this.dirtyHud = true;
            break;
          }
        }
      } else {
        if (
          this.pInvulnTimer <= 0 &&
          this.dashActiveTimer <= 0 &&
          Math.hypot(p.x - this.px, p.y - this.py) < p.radius + this.pRadius - 2
        ) {
          p.active = false;
          this.damagePlayer(p.damage, 'Projétil inimigo', Math.atan2(p.vy, p.vx));
        }
      }
    }
  }

  private spawnBloodPool(x: number, y: number, kind: 'blood' | 'silver_fire'): void {
    if (this.pools.length > 8) this.pools.shift();
    const clampedX = Math.max(WALL_THICKNESS + 40, Math.min(ROOM_WIDTH - WALL_THICKNESS - 40, x));
    const clampedY = Math.max(WALL_THICKNESS + 40, Math.min(ROOM_HEIGHT - WALL_THICKNESS - 40, y));
    this.pools.push({
      id: `pool-${Math.random().toString(36).slice(2, 7)}`,
      x: clampedX,
      y: clampedY,
      radius: kind === 'blood' ? 28 : 30,
      kind,
      ttl: 11,
      maxTtl: 11,
    });
  }

  private updatePools(dt: number): void {
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const p = this.pools[i];
      p.ttl -= dt;
      if (p.ttl <= 0) {
        this.pools.splice(i, 1);
        continue;
      }
      // Silver fire hurts if walked through without dashing
      if (
        p.kind === 'silver_fire' &&
        this.pInvulnTimer <= 0 &&
        this.dashActiveTimer <= 0 &&
        Math.hypot(this.px - p.x, this.py - p.y) < p.radius * 0.72
      ) {
        this.damagePlayer(3, 'Fogo de Prata', Math.atan2(this.py - p.y, this.px - p.x));
      }
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    ttl: number
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.color = color;
    p.alpha = 1;
    p.ttl = ttl;
    p.maxTtl = ttl;
    p.gravity = 0;
  }

  private spawnBurst(x: number, y: number, count: number, color: string, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        2.5 + Math.random() * 4,
        color,
        0.22 + Math.random() * 0.28
      );
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.ttl -= dt;
      if (p.ttl <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.12, dt);
      p.vy *= Math.pow(0.12, dt);
      p.alpha = Math.max(0, p.ttl / p.maxTtl);
    }
  }

  private spawnCallout(x: number, y: number, text: string, color: string, scale = 1): void {
    for (const c of this.callouts) {
      if (!c.active) {
        c.active = true;
        c.x = x;
        c.y = y;
        c.vy = -34;
        c.text = text;
        c.color = color;
        c.ttl = 1.05;
        c.maxTtl = 1.05;
        c.scale = scale;
        return;
      }
    }
  }

  private updateCallouts(dt: number): void {
    for (const c of this.callouts) {
      if (!c.active) continue;
      c.ttl -= dt;
      c.y += c.vy * dt;
      c.vy *= Math.pow(0.35, dt);
      if (c.ttl <= 0) c.active = false;
    }
  }

  private spawnSlash(
    kind: SlashVfx['kind'],
    x: number,
    y: number,
    angle: number,
    radius: number,
    color: string
  ): void {
    for (const s of this.slashes) {
      if (!s.active) {
        s.active = true;
        s.kind = kind;
        s.x = x;
        s.y = y;
        s.angle = angle;
        s.radius = radius;
        s.maxTtl = kind === 'shockwave' ? 0.34 : 0.2;
        s.ttl = s.maxTtl;
        s.color = color;
        return;
      }
    }
  }

  private updateSlashes(dt: number): void {
    for (const s of this.slashes) {
      if (!s.active) continue;
      s.ttl -= dt;
      if (s.ttl <= 0) s.active = false;
    }
  }

  private pushHudSnapshot(): void {
    const stage = STAGES[this.stageIndex];
    const room = this.floor.rooms[this.currentRoomId];
    const activeBoss = this.enemies.find((e) => e.isBoss && !e.isDead);

    const visitedSet = new Set(
      Object.values(this.floor.rooms)
        .filter((r) => r.visited)
        .map((r) => r.id)
    );

    const minimapRooms = Object.values(this.floor.rooms).map((r) => {
      const adjacentVisited = Object.values(r.doors).some((d) => d && visitedSet.has(d));
      return {
        id: r.id,
        gx: r.gx,
        gy: r.gy,
        kind: r.kind,
        visited: r.visited,
        cleared: r.cleared,
        current: r.id === this.currentRoomId,
        adjacentVisited,
      };
    });

    let nearbyPrompt: string | null = null;
    if (room.kind === 'start' && this.stageIndex === 0) {
      nearbyPrompt = 'Explore pelas portas iluminadas · Encontre a Relíquia, a Fonte e o Chefe';
    } else if (room.kind === 'relic' && !room.relicTaken && room.relicOffered) {
      nearbyPrompt = `Aproxime-se do altar: ${RELICS[room.relicOffered].name}`;
    } else if (room.kind === 'shrine' && !room.shrineUsed) {
      nearbyPrompt = 'Aproxime-se da Fonte de Sangue para curar ou selar um Pacto';
    } else if (this.portalActive) {
      nearbyPrompt = isFinalStage(this.stageIndex)
        ? 'Entre no Portal Carmesim para concluir a campanha!'
        : 'Entre no Portal Dourado para escolher uma Relíquia e avançar!';
    }

    const hasNearbyWounded = this.enemies.some(
      (e) => !e.isDead && e.woundState === 'wounded' && Math.hypot(e.x - this.px, e.y - this.py) < 220
    );
    const hasNearbySilver = this.enemies.some(
      (e) => !e.isDead && e.woundState === 'silver_guard' && Math.hypot(e.x - this.px, e.y - this.py) < 200
    );

    const ecstasyMax =
      (hasRelic(this.playerStats, 'ruby_ring') ? 9 : 6) + this.playerStats.ecstasyBonusDuration;
    const activeSynergies = computeActiveSynergies(this.playerStats.relics);

    const snapshot: HudSnapshot = {
      stageIndex: this.stageIndex,
      stageRoman: stage.roman,
      stageName: stage.name,
      totalStages: STAGES.length,
      roomKind: room.kind,
      roomCleared: room.cleared,
      hp: Math.round(this.playerStats.hp),
      maxHp: Math.round(this.playerStats.maxHp),
      thirst: Math.round(this.playerStats.thirst),
      maxThirst: this.playerStats.maxThirst,
      armor: Math.round(this.playerStats.armor),
      maxArmor: this.playerStats.maxArmor,
      ecstasyActive: this.playerStats.ecstasyTimer > 0,
      ecstasyRatio: Math.min(1, this.playerStats.ecstasyTimer / Math.max(1, ecstasyMax)),
      biteReady: this.biteCooldown <= 0,
      lickReady: this.lickCooldown <= 0,
      dashReady: this.dashCooldown <= 0,
      dartReady:
        this.dartCooldown <= 0 &&
        (this.playerStats.thirst >= 1 ||
          this.playerStats.ecstasyTimer > 0 ||
          (hasRelic(this.playerStats, 'eclipse_crown') && this.metrics.currentStreak >= 3)),
      hasNearbyWounded,
      hasNearbySilver,
      relics: [...this.playerStats.relics],
      activeSynergies,
      score: Math.round(this.metrics.score),
      essenceEarned: Math.round(this.metrics.essenceEarned),
      perfectCycles: this.metrics.perfectCycles,
      currentStreak: this.metrics.currentStreak,
      elapsedSeconds: Math.round(this.metrics.elapsedSeconds),
      boss: activeBoss
        ? {
            name: activeBoss.name,
            title: stage.bossTitle,
            hp: Math.round(activeBoss.hp),
            maxHp: Math.round(activeBoss.maxHp),
            woundState: activeBoss.woundState,
            intentText: activeBoss.intentText,
            phase: activeBoss.bossPhase,
          }
        : null,
      minimapRooms,
      nearbyPrompt,
      chronicleLine: this.chronicleLine,
      stageTransitionBanner: this.stageBannerText,
    };

    this.callbacks.onHudUpdate(snapshot);
  }

  // =========================================================================
  // RENDERING (GOTHIC BINDING-OF-ISAAC ROOM CANVAS)
  // =========================================================================
  private render(): void {
    const ctx = this.ctx;
    const w = this.canvasRect.width;
    const h = this.canvasRect.height;

    // Outer obsidian void
    ctx.fillStyle = '#120C0C';
    ctx.fillRect(0, 0, w, h);

    const stage = STAGES[this.stageIndex];
    const room = this.floor.rooms[this.currentRoomId];

    // Camera trauma shake
    const shakeMag = this.trauma * this.trauma * 11;
    const shakeX = (Math.random() - 0.5) * 2 * shakeMag;
    const shakeY = (Math.random() - 0.5) * 2 * shakeMag;

    ctx.save();
    ctx.translate(this.viewOffsetX + shakeX, this.viewOffsetY + shakeY);
    ctx.scale(this.viewScale, this.viewScale);

    this.drawRoomArchitecture(ctx, stage, room);
    this.drawPools(ctx);
    this.drawObstacles(ctx, room.obstacles);
    if (room.kind === 'relic') this.drawRelicPedestal(ctx, room);
    if (room.kind === 'shrine') this.drawShrinePedestal(ctx, room);
    if (this.portalActive) this.drawStagePortal(ctx);
    this.drawEnemies(ctx);
    this.drawPlayer(ctx);
    this.drawProjectiles(ctx);
    this.drawSlashes(ctx);
    this.drawParticles(ctx);
    updateAndDrawAmbientMotes(ctx, this.ambientMotes, this.lastFrameDt, this.ambientTime, this.stageIndex);
    this.drawAimReticle(ctx);
    this.drawCallouts(ctx);

    // Low-HP crimson peripheral border vignette (lightweight stroke, zero radial-gradient overhead)
    if (this.playerStats.hp <= this.playerStats.maxHp * 0.28) {
      ctx.strokeStyle = 'rgba(158, 27, 36, 0.55)';
      ctx.lineWidth = 22;
      ctx.strokeRect(11, 11, ROOM_WIDTH - 22, ROOM_HEIGHT - 22);
    }

    // Room entry fade
    if (this.roomTransitionAlpha > 0.01) {
      ctx.fillStyle = `rgba(18, 12, 12, ${this.roomTransitionAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
    }

    ctx.restore();
  }

  private drawRoomArchitecture(
    ctx: CanvasRenderingContext2D,
    stage: (typeof STAGES)[number],
    room: RoomNode
  ): void {
    const cacheKey = `${stage.index}:${room.id}:${room.kind}`;
    if (this.roomCacheKey !== cacheKey) {
      renderStaticRoomToCache(this.roomCacheCanvas, stage, room);
      this.roomCacheKey = cacheKey;
    }
    ctx.drawImage(this.roomCacheCanvas, 0, 0);

    // Draw the 4 live gothic doorways (open/locked animation)
    this.drawDoor(ctx, 'north', room);
    this.drawDoor(ctx, 'south', room);
    this.drawDoor(ctx, 'west', room);
    this.drawDoor(ctx, 'east', room);
  }

  private drawDoor(ctx: CanvasRenderingContext2D, dir: Direction, room: RoomNode): void {
    const targetId = room.doors[dir];
    if (!targetId) return;
    const neighbor = this.floor.rooms[targetId];
    const isBossDoor = neighbor?.kind === 'boss';
    const isRelicDoor = neighbor?.kind === 'relic';
    const isShrineDoor = neighbor?.kind === 'shrine';

    const cx = ROOM_WIDTH / 2;
    const cy = ROOM_HEIGHT / 2;
    const open = room.cleared;

    ctx.save();
    if (dir === 'north') ctx.translate(cx, WALL_THICKNESS / 2);
    if (dir === 'south') {
      ctx.translate(cx, ROOM_HEIGHT - WALL_THICKNESS / 2);
      ctx.rotate(Math.PI);
    }
    if (dir === 'west') {
      ctx.translate(WALL_THICKNESS / 2, cy);
      ctx.rotate(-Math.PI / 2);
    }
    if (dir === 'east') {
      ctx.translate(ROOM_WIDTH - WALL_THICKNESS / 2, cy);
      ctx.rotate(Math.PI / 2);
    }

    const frameColor = isBossDoor
      ? '#9E1B24'
      : isRelicDoor
        ? '#C89B3C'
        : isShrineDoor
          ? '#007C9E'
          : '#6A514E';
    const glowColor = isBossDoor
      ? 'rgba(190, 26, 40, 0.45)'
      : isRelicDoor
        ? 'rgba(200, 155, 60, 0.42)'
        : isShrineDoor
          ? 'rgba(114, 200, 223, 0.36)'
          : 'rgba(114, 200, 223, 0.25)';

    ctx.fillStyle = '#1E1414';
    ctx.fillRect(-DOOR_WIDTH / 2 - 8, -WALL_THICKNESS / 2, DOOR_WIDTH + 16, WALL_THICKNESS);
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(-DOOR_WIDTH / 2 - 6, -WALL_THICKNESS / 2 + 2, DOOR_WIDTH + 12, WALL_THICKNESS - 4);

    if (open) {
      const pulse = 0.72 + Math.sin(this.ambientTime * 4) * 0.22;
      ctx.fillStyle = glowColor;
      ctx.globalAlpha = pulse;
      ctx.fillRect(-DOOR_WIDTH / 2 + 4, -WALL_THICKNESS / 2 + 4, DOOR_WIDTH - 8, WALL_THICKNESS - 6);
      ctx.globalAlpha = 1;

      ctx.strokeStyle = isBossDoor ? '#FF9F9A' : isRelicDoor ? '#F5D68B' : '#FFF8F7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-10, 6);
      ctx.lineTo(0, -6);
      ctx.lineTo(10, 6);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#2B2020';
      ctx.fillRect(-DOOR_WIDTH / 2 + 4, -WALL_THICKNESS / 2 + 4, DOOR_WIDTH - 8, WALL_THICKNESS - 8);
      ctx.strokeStyle = '#756160';
      ctx.lineWidth = 4;
      for (let bx = -DOOR_WIDTH / 2 + 14; bx <= DOOR_WIDTH / 2 - 14; bx += 18) {
        ctx.beginPath();
        ctx.moveTo(bx, -WALL_THICKNESS / 2 + 4);
        ctx.lineTo(bx, WALL_THICKNESS / 2 - 4);
        ctx.stroke();
      }
    }

    if (isBossDoor) {
      ctx.fillStyle = '#C82231';
      ctx.beginPath();
      ctx.arc(0, 14, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF8F7';
      ctx.font = '700 10px "Spline Sans Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('☠', 0, 18);
    } else if (isRelicDoor) {
      ctx.fillStyle = '#C89B3C';
      ctx.beginPath();
      ctx.arc(0, 14, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1A1111';
      ctx.font = '700 10px "Spline Sans Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('★', 0, 18);
    } else if (isShrineDoor) {
      ctx.fillStyle = '#005871';
      ctx.beginPath();
      ctx.arc(0, 14, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF8F7';
      ctx.font = '700 10px "Spline Sans Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('✦', 0, 18);
    }

    ctx.restore();
  }

  private drawShrinePedestal(ctx: CanvasRenderingContext2D, room: RoomNode): void {
    const cx = ROOM_WIDTH / 2;
    const cy = ROOM_HEIGHT / 2;
    ctx.save();
    // Carved gothic fountain basin
    ctx.fillStyle = '#2B2023';
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = room.shrineUsed ? '#5A4544' : '#9E1B24';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (!room.shrineUsed) {
      const pulse = 1 + Math.sin(this.ambientTime * 4) * 0.08;
      ctx.fillStyle = 'rgba(158, 27, 36, 0.22)';
      ctx.beginPath();
      ctx.arc(cx, cy, 52 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#8A0819';
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#FF9F9A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, 14 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FF9F9A';
      ctx.font = '700 13px "Cormorant Infant", serif';
      ctx.textAlign = 'center';
      ctx.fillText('Fonte de Sangue', cx, cy - 48);
    } else {
      ctx.fillStyle = '#1A1314';
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPools(ctx: CanvasRenderingContext2D): void {
    for (const p of this.pools) {
      const alpha = Math.min(1, p.ttl / 2);
      const pulse = 1 + Math.sin(this.ambientTime * 5 + p.x) * 0.06;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'blood') {
        ctx.fillStyle = 'rgba(122, 0, 18, 0.72)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.radius * pulse, p.radius * 0.78 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 159, 154, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#FF9F9A';
        ctx.font = '600 9px "Spline Sans Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('LAMBER', p.x, p.y + 3);
      } else {
        ctx.fillStyle = 'rgba(200, 225, 238, 0.25)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#DCE6EE';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#DCE6EE';
        ctx.font = '600 9px "Spline Sans Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('PRATA', p.x, p.y + 3);
      }
      ctx.restore();
    }
  }

  private drawObstacles(ctx: CanvasRenderingContext2D, obstacles: ObstacleRect[]): void {
    for (const o of obstacles) {
      drawGothicObstacle(ctx, o, this.ambientTime);
    }
  }

  private drawRelicPedestal(ctx: CanvasRenderingContext2D, room: RoomNode): void {
    const cx = ROOM_WIDTH / 2;
    const cy = ROOM_HEIGHT / 2;
    ctx.save();
    // Stone base
    ctx.fillStyle = '#382A2A';
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C89B3C';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (!room.relicTaken && room.relicOffered) {
      const bob = Math.sin(this.ambientTime * 3.5) * 5;
      ctx.fillStyle = 'rgba(200, 155, 60, 0.14)';
      ctx.beginPath();
      ctx.arc(cx, cy + bob, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(200, 155, 60, 0.24)';
      ctx.beginPath();
      ctx.arc(cx, cy + bob, 26, 0, Math.PI * 2);
      ctx.fill();

      // Golden relic diamond
      ctx.fillStyle = '#C89B3C';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 16 + bob);
      ctx.lineTo(cx + 13, cy + bob);
      ctx.lineTo(cx, cy + 16 + bob);
      ctx.lineTo(cx - 13, cy + bob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFF8F7';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#F5D68B';
      ctx.font = '700 13px "Cormorant Infant", serif';
      ctx.textAlign = 'center';
      ctx.fillText(RELICS[room.relicOffered].name, cx, cy - 42);
    }
    ctx.restore();
  }

  private drawStagePortal(ctx: CanvasRenderingContext2D): void {
    const cx = ROOM_WIDTH / 2;
    const cy = WALL_THICKNESS + 95;
    const final = isFinalStage(this.stageIndex);
    const col = final ? '#C82231' : '#C89B3C';
    const pulse = 1 + Math.sin(this.ambientTime * 4.5) * 0.08;

    ctx.save();
    ctx.fillStyle = final ? 'rgba(200, 34, 49, 0.22)' : 'rgba(200, 155, 60, 0.22)';
    ctx.beginPath();
    ctx.arc(cx, cy, 52 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = final ? 'rgba(200, 34, 49, 0.36)' : 'rgba(200, 155, 60, 0.36)';
    ctx.beginPath();
    ctx.arc(cx, cy, 34 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#140E0E';
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = '#FFF8F7';
    ctx.font = '600 11px "Spline Sans Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(final ? 'REIVINDICAR TRONO' : 'PRÓXIMO ESTÁGIO', cx, cy + 44);
    ctx.restore();
  }

  private drawEnemies(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      drawGothicEnemy(ctx, e, this.ambientTime);
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D): void {
    drawLordeVesper(
      ctx,
      {
        x: this.px,
        y: this.py,
        vx: this.pvx,
        vy: this.pvy,
        radius: this.pRadius,
        facing: this.pFacing,
        walkDist: this.pWalkDist,
        scaleX: this.pScaleX,
        scaleY: this.pScaleY,
        invulnTimer: this.pInvulnTimer,
        hitFlash: this.pHitFlash,
        armor: this.playerStats.armor,
        ecstasyTimer: this.playerStats.ecstasyTimer,
      },
      this.ambientTime
    );
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFF8F7';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawSlashes(ctx: CanvasRenderingContext2D): void {
    for (const s of this.slashes) {
      if (!s.active) continue;
      const frac = Math.max(0, s.ttl / s.maxTtl);
      drawEnhancedSlash(ctx, s.kind, s.x, s.y, s.angle, s.radius, frac, s.color);
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawAimReticle(ctx: CanvasRenderingContext2D): void {
    if (this.phase !== 'playing') return;
    const rx = this.mouseMovedRecently ? this.mouseWorldX : this.px + Math.cos(this.pFacing) * 76;
    const ry = this.mouseMovedRecently ? this.mouseWorldY : this.py + Math.sin(this.pFacing) * 76;

    ctx.save();
    ctx.translate(rx, ry);
    ctx.strokeStyle = 'rgba(255, 248, 247, 0.58)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(-5, 0);
    ctx.moveTo(5, 0);
    ctx.lineTo(13, 0);
    ctx.moveTo(0, -13);
    ctx.lineTo(0, -5);
    ctx.moveTo(0, 5);
    ctx.lineTo(0, 13);
    ctx.stroke();
    ctx.restore();
  }

  private drawCallouts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const c of this.callouts) {
      if (!c.active) continue;
      const alpha = Math.min(1, (c.ttl / c.maxTtl) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(12 * c.scale)}px "Spline Sans Mono", monospace`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(20, 14, 14, 0.92)';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
    }
    ctx.restore();
  }
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}
