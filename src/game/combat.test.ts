import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlayerDamage,
  applyRelicImmediateEffect,
  calculateEssenceEarned,
  calculateRunScore,
  computeActiveSynergies,
  computeJoystickVector,
  createInitialPlayerStats,
  isFinalStage,
  resolveBite,
  resolveLick,
  resolveLickPool,
  selectAutoAimAngle,
} from './combat';
import { generateDungeonFloor, isDungeonConnected } from './dungeon';
import { ALL_RELIC_IDS, MUSIC_TRACKS, STAGES } from './data';
import { DEFAULT_RECORD, purchaseSanctuaryUpgradePure } from './storage';
import { getNextMusicTrack, isValidMusicTrack } from './audio';
import type { CombatTarget, PoolEntity } from './types';

function makeTarget(overrides: Partial<CombatTarget> = {}): CombatTarget {
  return {
    id: 'enemy-1',
    name: 'Guarda da Catedral',
    isBoss: false,
    hp: 26,
    maxHp: 26,
    woundState: 'intact',
    woundTimer: 0,
    silverGuardTimer: 0,
    stunTimer: 0,
    enraged: false,
    ...overrides,
  };
}

test('all 8 missions generate connected dungeons with Start, Combat, Relic, Shrine, Boss, and full story', () => {
  assert.equal(STAGES.length, 8);
  assert.equal(ALL_RELIC_IDS.length, 12);

  for (let stageIdx = 0; stageIdx < STAGES.length; stageIdx++) {
    const stage = STAGES[stageIdx];
    assert.ok(stage.story.chapterTitle.length > 0);
    assert.ok(stage.story.dialogue.length >= 2);
    assert.ok(stage.story.objective.length > 0);

    const floor = generateDungeonFloor(stageIdx, [], 1000 + stageIdx * 97);
    assert.equal(isDungeonConnected(floor), true, `Mission ${stageIdx + 1} must be fully connected`);
    const rooms = Object.values(floor.rooms);
    assert.equal(rooms.filter((r) => r.kind === 'start').length, 1);
    assert.equal(rooms.filter((r) => r.kind === 'boss').length, 1);
    assert.equal(rooms.filter((r) => r.kind === 'relic').length, 1);
    assert.equal(rooms.filter((r) => r.kind === 'shrine').length, 1);
    assert.ok(rooms.filter((r) => r.kind === 'combat').length >= 3);
    assert.equal(floor.rooms[floor.startRoomId].cleared, true);
    assert.equal(floor.rooms[floor.bossRoomId].cleared, false);
  }
});

test('Bite on intact enemy opens Ferida Aberta and steals Sangue', () => {
  const player = createInitialPlayerStats();
  player.hp = 20;
  const enemy = makeTarget({ hp: 26, maxHp: 26, woundState: 'intact' });

  const res = resolveBite(player, enemy);
  assert.equal(res.outcome, 'wound_opened');
  assert.equal(enemy.woundState, 'wounded');
  assert.ok(res.damageDealt > 0);
  assert.equal(player.hp, 22);
  assert.ok(enemy.woundTimer > 0);
});

test('Bite on enemy with Silver Guard triggers silver recoil counterattack', () => {
  const player = createInitialPlayerStats();
  player.armor = 2;
  player.hp = 30;
  const enemy = makeTarget({ woundState: 'silver_guard', silverGuardTimer: 1.5 });

  const res = resolveBite(player, enemy);
  assert.equal(res.outcome, 'silver_counter');
  assert.equal(res.openedWound, false);
  assert.equal(player.armor, 0);
  assert.equal(player.hp, 28);
});

test('Biting an already wounded enemy instead of licking causes Frenesi penalty', () => {
  const player = createInitialPlayerStats();
  player.thirst = 3;
  const enemy = makeTarget({ hp: 22, woundState: 'wounded', woundTimer: 4 });

  const res = resolveBite(player, enemy);
  assert.equal(res.outcome, 'frenzy_overbite');
  assert.equal(res.triggeredFrenzy, true);
  assert.equal(enemy.woundState, 'frenzied');
  assert.equal(enemy.enraged, true);
  assert.equal(player.thirst, 2);
});

test('Licking a wounded enemy seals the wound, stuns, grants Armadura and Sede, and triggers Ecstasy at max Sede', () => {
  const player = createInitialPlayerStats();
  player.armor = 0;
  player.thirst = 4; // +2 reaches max 5
  const enemy = makeTarget({ hp: 18, maxHp: 26, woundState: 'wounded', woundTimer: 4 });

  const res = resolveLick(player, enemy);
  assert.equal(res.outcome, 'sealed_wound');
  assert.equal(res.perfectCycle, true);
  assert.equal(enemy.woundState, 'intact');
  assert.ok(enemy.stunTimer > 0);
  assert.equal(player.armor, 3);
  assert.equal(player.thirst, 5);
  assert.ok(player.ecstasyTimer > 0, 'Max Thirst must ignite Êxtase Carmesim');
});

test('Licking an intact enemy without open wound whiffs and grants no armor or thirst', () => {
  const player = createInitialPlayerStats();
  player.armor = 0;
  player.thirst = 1;
  const enemy = makeTarget({ woundState: 'intact' });

  const res = resolveLick(player, enemy);
  assert.equal(res.outcome, 'whiff_intact');
  assert.equal(res.perfectCycle, false);
  assert.equal(player.armor, 0);
  assert.equal(player.thirst, 1);
});

test('Licking blood pools heals Sangue while licking silver fire burns Vesper', () => {
  const player = createInitialPlayerStats();
  player.hp = 20;
  player.armor = 0;

  const bloodPool: PoolEntity = {
    id: 'p1',
    x: 0,
    y: 0,
    radius: 30,
    kind: 'blood',
    ttl: 5,
    maxTtl: 5,
  };
  const goodRes = resolveLickPool(player, bloodPool);
  assert.equal(goodRes.outcome, 'healed_blood');
  assert.equal(player.hp, 23);

  const silverPool: PoolEntity = {
    id: 'p2',
    x: 0,
    y: 0,
    radius: 30,
    kind: 'silver_fire',
    ttl: 5,
    maxTtl: 5,
  };
  const badRes = resolveLickPool(player, silverPool);
  assert.equal(badRes.outcome, 'burned_silver');
  assert.equal(player.hp, 19);
});

test('Damage absorbs Armadura first and defeat is genuinely reachable at 0 HP', () => {
  const player = createInitialPlayerStats();
  player.armor = 3;
  player.hp = 5;

  const hit1 = applyPlayerDamage(player, 5);
  assert.equal(hit1.armorAbsorbed, 3);
  assert.equal(hit1.hpLost, 2);
  assert.equal(player.hp, 3);
  assert.equal(hit1.defeated, false);

  const hit2 = applyPlayerDamage(player, 4);
  assert.equal(player.hp, 0);
  assert.equal(hit2.defeated, true);
});

test('Relic synergies activate at 2+ same-family relics and 8th stage marks final victory threshold', () => {
  const player = createInitialPlayerStats();
  applyRelicImmediateEffect(player, 'ivory_fangs');
  applyRelicImmediateEffect(player, 'crimson_heart');

  const synergies = computeActiveSynergies(player.relics);
  const hemo = synergies.find((s) => s.family === 'hemomancy');
  assert.equal(hemo?.active, true);
  assert.equal(hemo?.count, 2);

  assert.equal(isFinalStage(6), false);
  assert.equal(isFinalStage(7), true);

  const baseScore = calculateRunScore({
    enemiesDefeated: 12,
    bossesDefeated: 2,
    perfectCycles: 8,
    roomsCleared: 10,
    bestStreak: 5,
  });
  assert.equal(baseScore, 12 * 100 + 2 * 750 + 8 * 150 + 10 * 60 + 5 * 80);

  const royaltyScore = calculateRunScore(
    {
      enemiesDefeated: 12,
      bossesDefeated: 2,
      perfectCycles: 8,
      roomsCleared: 10,
      bestStreak: 5,
    },
    true
  );
  assert.equal(royaltyScore, Math.round(baseScore * 1.25));
});

test('Blood Sanctuary upgrades persist, cost essence, and boost initial player stats', () => {
  const initial = { ...DEFAULT_RECORD, bloodEssence: 100, upgrades: { ...DEFAULT_RECORD.upgrades } };
  const bought = purchaseSanctuaryUpgradePure(initial, 'vitality');
  assert.equal(bought.ok, true);
  assert.equal(bought.record.upgrades.vitality, 1);
  assert.equal(bought.record.bloodEssence, 65);

  const boosted = createInitialPlayerStats(bought.record.upgrades);
  assert.equal(boosted.maxHp, 34); // base 30 + 4

  const essence = calculateEssenceEarned(
    {
      enemiesDefeated: 10,
      bossesDefeated: 1,
      perfectCycles: 5,
      roomsCleared: 5,
    },
    2,
    false
  );
  assert.ok(essence > 40);
});

test('Dual soundtrack selection supports Morde & Lambe and Sombras Eternas cleanly', () => {
  assert.equal(MUSIC_TRACKS.morde_lambe.url, '/assets/aistudio/Morde_e_Lambe_8545bdf5.mp3');
  assert.equal(MUSIC_TRACKS.sombras_eternas.url, '/assets/aistudio/Sombras_Eternas_353269ac.mp3');
  assert.equal(isValidMusicTrack('morde_lambe'), true);
  assert.equal(isValidMusicTrack('sombras_eternas'), true);
  assert.equal(isValidMusicTrack('invalid'), false);
  assert.equal(getNextMusicTrack('morde_lambe'), 'sombras_eternas');
  assert.equal(getNextMusicTrack('sombras_eternas'), 'morde_lambe');
});

test('Android virtual joystick deadzone/clamping and smart auto-aim behave accurately', () => {
  const dead = computeJoystickVector(2, 2, 46, 0.15);
  assert.equal(dead.x, 0);
  assert.equal(dead.y, 0);

  const clamped = computeJoystickVector(200, 0, 46, 0.15);
  assert.equal(clamped.x, 1);
  assert.equal(clamped.y, 0);
  assert.equal(clamped.knobX, 46);

  // Auto-aim for lick should prioritize wounded enemy over closer intact enemy
  const angle = selectAutoAimAngle(
    100,
    100,
    [
      { x: 150, y: 100, isDead: false, woundState: 'intact' },
      { x: 100, y: 180, isDead: false, woundState: 'wounded' },
    ],
    'wounded'
  );
  assert.ok(angle !== null && Math.abs(angle - Math.PI / 2) < 0.01);
});

test('rapid Morde/Lambe presses escalate voice volume monotonically and reset after cooldown window', async () => {
  const { computeEscalatingVoiceParams, VOICE_SPAM_WINDOW_MS } = await import('./audio');
  let state = { count: 0, lastTimestampMs: 0 };

  const p1 = computeEscalatingVoiceParams(state, 1000);
  state = p1.nextState;
  const p2 = computeEscalatingVoiceParams(state, 1250);
  state = p2.nextState;
  const p3 = computeEscalatingVoiceParams(state, 1500);
  state = p3.nextState;
  const p4 = computeEscalatingVoiceParams(state, 1750);
  state = p4.nextState;

  assert.equal(p1.nextState.count, 1);
  assert.equal(p4.nextState.count, 4);
  assert.ok(p2.gain > p1.gain, '2nd rapid press must be louder than 1st');
  assert.ok(p3.gain > p2.gain, '3rd rapid press must be louder than 2nd');
  assert.ok(p4.gain > p3.gain, '4th rapid press must be louder than 3rd');
  assert.ok(p4.playbackRate > p1.playbackRate, 'rapid spam should subtly raise pitch');

  // After pausing longer than spam window, count & volume reset cleanly
  const afterPause = computeEscalatingVoiceParams(state, 1750 + VOICE_SPAM_WINDOW_MS + 200);
  assert.equal(afterPause.nextState.count, 1);
  assert.equal(afterPause.gain, p1.gain);
});
