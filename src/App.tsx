import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { MobileControls } from './components/MobileControls';
import {
  OutcomeModal,
  PauseModal,
  RelicDraftModal,
  ShrineChoiceModal,
  StoryIntroModal,
} from './components/Overlays';
import { TitleScreen } from './components/TitleScreen';
import { gameAudio } from './game/audio';
import { MordeLambeEngine } from './game/engine';
import {
  loadPersistentRecord,
  purchaseSanctuaryUpgrade,
  recordCompletedRun,
  savePreferences,
  unlockClearedStage,
} from './game/storage';
import type {
  GamePhase,
  HudSnapshot,
  MusicTrackId,
  PersistentRecord,
  PlayerPreferences,
  RelicId,
  RunMetrics,
  SanctuaryUpgradeKey,
} from './game/types';

function detectTouchViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    window.innerWidth < 900 ||
    'ontouchstart' in window
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MordeLambeEngine | null>(null);
  const lastStartStageRef = useRef<number>(0);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [muted, setMuted] = useState<boolean>(() => gameAudio.isMuted());
  const [record, setRecord] = useState<PersistentRecord>(() => loadPersistentRecord());
  const [musicTrack, setMusicTrack] = useState<MusicTrackId>(() => gameAudio.getCurrentTrack());
  const [isTouchViewport, setIsTouchViewport] = useState<boolean>(() => detectTouchViewport());

  const [storyStageIndex, setStoryStageIndex] = useState<number | null>(null);
  const [draftState, setDraftState] = useState<{ choices: RelicId[]; nextStageIndex: number } | null>(null);
  const [shrineState, setShrineState] = useState<{ hp: number; maxHp: number } | null>(null);
  const [outcomeState, setOutcomeState] = useState<{ victory: boolean; metrics: RunMetrics } | null>(null);

  const recordRef = useRef(record);
  recordRef.current = record;

  // Keep touch viewport flag synced on resize / orientation change (Android portrait <-> landscape)
  useEffect(() => {
    const onResize = () => setIsTouchViewport(detectTouchViewport());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // Sync audio track listener & saved track preference
  useEffect(() => {
    const unsub = gameAudio.onTrackChange((track) => setMusicTrack(track));
    if (record.preferences.musicTrack && record.preferences.musicTrack !== gameAudio.getCurrentTrack()) {
      gameAudio.setMusicTrack(record.preferences.musicTrack, false);
    }
    return unsub;
  }, [record.preferences.musicTrack]);

  // Sync body[data-state] for clean game shell semantics & verification
  useEffect(() => {
    const mapped =
      phase === 'victory' || phase === 'gameover'
        ? 'gameover'
        : phase === 'relic_draft' || phase === 'story_intro' || phase === 'shrine_choice'
          ? 'paused'
          : phase;
    document.body.dataset.state = mapped;
  }, [phase]);

  // Mount Canvas2D engine once (strictly decoupled from React HUD re-renders)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new MordeLambeEngine(canvas, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onPhaseChange: (nextPhase) => {
        setPhase(nextPhase);
      },
      onStoryIntro: (stageIdx) => {
        setStoryStageIndex(stageIdx);
      },
      onRelicDraft: (choices, nextStageIndex) => {
        setDraftState({ choices, nextStageIndex });
      },
      onShrineChoice: (hp, maxHp) => {
        setShrineState({ hp, maxHp });
      },
      onStageCleared: (stageIdx) => {
        const updated = unlockClearedStage(stageIdx);
        setRecord(updated);
      },
      onRunEnded: (victory, metrics) => {
        const updated = recordCompletedRun(metrics, victory);
        setRecord(updated);
        setOutcomeState({ victory, metrics });
      },
    });

    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const currentRec = recordRef.current;
      engine.startNewRun(0, currentRec.upgrades, currentRec.preferences, true);
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStartCampaign = useCallback((stageIndex = 0) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    lastStartStageRef.current = stageIndex;
    setOutcomeState(null);
    setDraftState(null);
    setShrineState(null);
    setStoryStageIndex(null);
    const currentRec = recordRef.current;
    engineRef.current?.startNewRun(stageIndex, currentRec.upgrades, currentRec.preferences, false);
    canvasRef.current?.focus();
  }, []);

  const handleRestartCurrentRun = useCallback(() => {
    handleStartCampaign(lastStartStageRef.current);
  }, [handleStartCampaign]);

  const handleBeginAfterStory = useCallback(() => {
    setStoryStageIndex(null);
    engineRef.current?.beginStageAfterStory();
    canvasRef.current?.focus();
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = gameAudio.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleSelectMusicTrack = useCallback((track: MusicTrackId) => {
    gameAudio.setMusicTrack(track, true);
    const updated = savePreferences({ musicTrack: track });
    setRecord(updated);
  }, []);

  const handleCycleMusicTrack = useCallback(() => {
    const next = gameAudio.cycleMusicTrack();
    const updated = savePreferences({ musicTrack: next });
    setRecord(updated);
  }, []);

  const handlePurchaseUpgrade = useCallback((key: SanctuaryUpgradeKey) => {
    const res = purchaseSanctuaryUpgrade(key);
    if (res.ok) {
      setRecord(res.record);
      gameAudio.playRelicPickup();
    }
  }, []);

  const handleUpdatePreferences = useCallback((partial: Partial<PlayerPreferences>) => {
    const updated = savePreferences(partial);
    setRecord(updated);
    engineRef.current?.updatePreferences(updated.preferences);
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setOutcomeState(null);
    setDraftState(null);
    setShrineState(null);
    setStoryStageIndex(null);
    engineRef.current?.setPhase('title');
  }, []);

  const handleSelectRelic = useCallback((relicId: RelicId) => {
    setDraftState(null);
    engineRef.current?.chooseDraftRelicAndAdvance(relicId);
    canvasRef.current?.focus();
  }, []);

  const handleShrineChoice = useCallback((choice: 'heal' | 'pact' | 'leave') => {
    setShrineState(null);
    engineRef.current?.chooseShrineOption(choice);
    canvasRef.current?.focus();
  }, []);

  const handleAction = useCallback((action: 'bite' | 'lick' | 'dash' | 'dart') => {
    engineRef.current?.triggerActionFromUi(action);
  }, []);

  const handleVirtualMove = useCallback((dx: number, dy: number) => {
    engineRef.current?.setVirtualMove(dx, dy);
  }, []);

  const showTouchControls = isTouchViewport || record.preferences.forceTouchControls;

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#140E0E]">
      {/* Isolated live Canvas2D dungeon viewport */}
      <div className="absolute inset-0 touch-game-layer">
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          tabIndex={0}
          className="block w-full h-full outline-none cursor-crosshair touch-game-layer"
        />
      </div>

      {/* Game-First Title Screen Shell */}
      {phase === 'title' && (
        <div className="absolute inset-0 z-30">
          <TitleScreen
            record={record}
            muted={muted}
            musicTrack={musicTrack}
            onStartCampaign={handleStartCampaign}
            onToggleMute={handleToggleMute}
            onSelectMusicTrack={handleSelectMusicTrack}
            onCycleMusicTrack={handleCycleMusicTrack}
            onPurchaseUpgrade={handlePurchaseUpgrade}
            onUpdatePreferences={handleUpdatePreferences}
          />
        </div>
      )}

      {/* World-Matched Perimeter HUD during Active Gameplay */}
      {phase !== 'title' && hud && (
        <GameHud
          hud={hud}
          muted={muted}
          musicTrack={musicTrack}
          showTouchControls={showTouchControls}
          onToggleMute={handleToggleMute}
          onCycleMusicTrack={handleCycleMusicTrack}
          onTogglePause={handleTogglePause}
          onRestart={handleRestartCurrentRun}
          onAction={handleAction}
        />
      )}

      {/* Android / Mobile Multi-Touch Virtual Joystick & Ergonomic Action Arc */}
      {phase === 'playing' && hud && showTouchControls && (
        <MobileControls
          hud={hud}
          onMoveVector={handleVirtualMove}
          onAction={handleAction}
        />
      )}

      {/* Narrative Mission Briefing Modal (8 Acts) */}
      {phase === 'story_intro' && storyStageIndex !== null && (
        <StoryIntroModal stageIndex={storyStageIndex} onContinue={handleBeginAfterStory} />
      )}

      {/* Blood Shrine Interactive Event Modal */}
      {phase === 'shrine_choice' && shrineState && (
        <ShrineChoiceModal
          hp={shrineState.hp}
          maxHp={shrineState.maxHp}
          onChoose={handleShrineChoice}
        />
      )}

      {/* Pause Modal */}
      {phase === 'paused' && (
        <PauseModal
          musicTrack={musicTrack}
          preferences={record.preferences}
          onSelectMusicTrack={handleSelectMusicTrack}
          onUpdatePreferences={handleUpdatePreferences}
          onResume={handleTogglePause}
          onRestart={handleRestartCurrentRun}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {/* Post-Boss Relic Draft Modal */}
      {phase === 'relic_draft' && draftState && hud && (
        <RelicDraftModal
          choices={draftState.choices}
          ownedRelics={hud.relics}
          nextStageIndex={draftState.nextStageIndex}
          onSelect={handleSelectRelic}
        />
      )}

      {/* Victory / Defeat Outcome Modal */}
      {(phase === 'gameover' || phase === 'victory') && outcomeState && (
        <OutcomeModal
          victory={outcomeState.victory}
          metrics={outcomeState.metrics}
          onPlayAgain={handleRestartCurrentRun}
          onReturnTitle={handleReturnTitle}
        />
      )}
    </div>
  );
}
