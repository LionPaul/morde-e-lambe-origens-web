import { useEffect } from 'react';
import {
  Check,
  Crosshair,
  Crown,
  Droplets,
  Flame,
  Home,
  Music,
  Play,
  RotateCcw,
  Skull,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { MUSIC_TRACKS, RELIC_FAMILIES, RELICS, STAGES } from '../game/data';
import type {
  MusicTrackId,
  PlayerPreferences,
  RelicId,
  RunMetrics,
} from '../game/types';

/* ==================== 1. STORY INTRO MODAL (8 MISSIONS) ==================== */
interface StoryIntroModalProps {
  stageIndex: number;
  onContinue: () => void;
}

export function StoryIntroModal({ stageIndex, onContinue }: StoryIntroModalProps) {
  const stage = STAGES[Math.max(0, Math.min(STAGES.length - 1, stageIndex))];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onContinue]);

  return (
    <div className="fixed inset-0 z-40 bg-black/82 flex items-center justify-center p-3 sm:p-6">
      <div
        data-testid="story-intro-modal"
        className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-xl bg-[#160E10] border border-[#8E5B45] shadow-2xl p-5 sm:p-7 text-[#FFF8F7]"
      >
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-[#C89B3C] font-bold">
          <span>Missão {stage.roman} de VIII</span>
          <span>{stage.name}</span>
        </div>

        <h2 className="mt-1.5 font-display text-2xl sm:text-4xl font-bold text-[#FFF8F7] leading-tight">
          {stage.story.chapterTitle}
        </h2>

        <div className="mt-3 pt-3 border-t border-[#3B2628]">
          <div className="text-xs font-bold text-[#FF9F9A] uppercase tracking-wider">
            {stage.story.speaker}{' '}
            <span className="text-[#BCA19E] font-normal normal-case">
              — {stage.story.speakerTitle}
            </span>
          </div>

          <div className="mt-2.5 space-y-2.5 text-sm sm:text-[15px] text-[#EAD6D3] leading-relaxed">
            {stage.story.dialogue.map((line, i) => (
              <p key={i}>“{line}”</p>
            ))}
          </div>
        </div>

        <div className="mt-4 rounded-lg bg-[#1F1416] border border-[#4E3335] p-3.5 space-y-1.5">
          <div className="text-xs font-mono-tabular uppercase tracking-wider text-[#F5D68B] font-bold">
            Objetivo da Missão
          </div>
          <p className="text-xs sm:text-sm text-[#FFF8F7]">{stage.story.objective}</p>
          <p className="text-xs text-[#C7AAA7]">
            Alvo Principal: <strong className="text-[#FF9F9A]">{stage.bossName}</strong> — {stage.bossTitle}
          </p>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            data-testid="story-begin-btn"
            onClick={onContinue}
            className="w-full sm:w-auto min-h-[48px] px-7 py-2.5 rounded-lg bg-gradient-to-r from-[#8E0B1D] to-[#6B0010] hover:from-[#A61729] hover:to-[#820819] border border-[#C89B3C] font-display text-xl font-bold text-[#FFF8F7] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Adentrar Câmara
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== 2. BLOOD SHRINE CHOICE MODAL ==================== */
interface ShrineChoiceModalProps {
  hp: number;
  maxHp: number;
  onChoose: (choice: 'heal' | 'pact' | 'leave') => void;
}

export function ShrineChoiceModal({ hp, maxHp, onChoose }: ShrineChoiceModalProps) {
  const canSafelyPact = hp > 9;

  return (
    <div className="fixed inset-0 z-40 bg-black/82 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-xl bg-[#150F12] border border-[#1E6C84] shadow-2xl p-5 sm:p-6 text-[#FFF8F7]">
        <div className="text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-[#72C8DF] font-bold">
          Santuário Oculto na Masmorra
        </div>
        <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#FFF8F7]">
          Fonte de Sangue Ancestral
        </h2>
        <p className="mt-1.5 text-xs sm:text-sm text-[#D1B8B5]">
          Sangue antigo pulsa sobre a bacia de mármore. Escolha sua dádiva (Sangue atual:{' '}
          <strong className="text-[#FF9F9A]">
            {Math.ceil(hp)}/{maxHp}
          </strong>
          ).
        </p>

        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            onClick={() => onChoose('heal')}
            className="w-full p-3.5 rounded-lg bg-[#1A262C] hover:bg-[#22343D] border border-[#72C8DF]/75 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 font-display text-lg font-bold text-[#9EE6FA]">
              <Droplets className="w-4 h-4" /> Beber da Fonte
            </div>
            <p className="text-xs text-[#D8E7EC] mt-0.5">
              Restaura +12 Sangue e concede +3 Armadura Sombria imediatamente.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onChoose('pact')}
            className="w-full p-3.5 rounded-lg bg-[#2B1317] hover:bg-[#3A191F] border border-[#C89B3C]/80 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 font-display text-lg font-bold text-[#F5D68B]">
              <Flame className="w-4 h-4" /> Selar Pacto de Sangue
            </div>
            <p className="text-xs text-[#E5CFCB] mt-0.5">
              Sacrifica 5 Sangue para ganhar <strong>+2 Dano Permanente</strong> em Mordidas &amp; Selos e encher toda a Sede.
              {!canSafelyPact && ' (Atenção: Sangue baixo!)'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onChoose('leave')}
            className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#1D1415] hover:bg-[#281C1E] border border-[#4A3536] text-xs font-semibold text-[#C7AAA7] cursor-pointer"
          >
            Deixar a Fonte e Seguir Adiante
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== 3. PAUSE MODAL ==================== */
interface PauseModalProps {
  musicTrack: MusicTrackId;
  preferences: PlayerPreferences;
  onSelectMusicTrack: (track: MusicTrackId) => void;
  onUpdatePreferences: (partial: Partial<PlayerPreferences>) => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({
  musicTrack,
  preferences,
  onSelectMusicTrack,
  onUpdatePreferences,
  onResume,
  onRestart,
  onReturnTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl bg-[#160F10] border border-[#6E4A4B] shadow-2xl p-5 sm:p-6 text-[#FFF8F7]">
        <div className="text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-[#C89B3C] font-bold">
          Caçada Suspensa
        </div>
        <h2 className="mt-1 font-display text-3xl font-bold text-[#FFF8F7]">Jogo Pausado</h2>

        {/* Soundtrack Quick Switch inside Pause */}
        <div className="mt-4">
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#C7AAA7] mb-1.5 flex items-center gap-1.5">
            <Music className="w-3.5 h-3.5 text-[#C89B3C]" /> Trilha Sonora
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['morde_lambe', 'sombras_eternas'] as MusicTrackId[]).map((tid) => {
              const info = MUSIC_TRACKS[tid];
              const active = musicTrack === tid;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => onSelectMusicTrack(tid)}
                  className={`min-h-[42px] px-2.5 py-2 rounded-lg border text-xs font-bold flex items-center justify-between gap-1 cursor-pointer ${
                    active
                      ? 'bg-[#361117] border-[#C89B3C] text-[#F5D68B]'
                      : 'bg-[#1D1415] border-[#422E2F] text-[#C7AAA7]'
                  }`}
                >
                  <span className="truncate">{info.title}</span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Gameplay Toggles */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onUpdatePreferences({ autoAim: !preferences.autoAim })}
            className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#1D1415] border border-[#422E2F] text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#72C8DF]" />
            Mira: {preferences.autoAim ? 'Assistida' : 'Manual'}
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdatePreferences({ forceTouchControls: !preferences.forceTouchControls })
            }
            className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#1D1415] border border-[#422E2F] text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#C89B3C]" />
            Touch: {preferences.forceTouchControls ? 'Ligado' : 'Auto'}
          </button>
        </div>

        {/* Primary Pause Actions */}
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[46px] rounded-lg bg-[#7A0012] hover:bg-[#9E1B24] border border-[#C89B3C] font-display text-xl font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" /> Retomar Caçada
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full min-h-[44px] rounded-lg bg-[#221617] hover:bg-[#2E1E20] border border-[#52393A] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Reiniciar Missão
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full min-h-[44px] rounded-lg bg-[#1B1213] hover:bg-[#271A1B] border border-[#422E2F] text-sm font-semibold text-[#D1B8B5] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" /> Menu &amp; Santuário
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== 4. RELIC DRAFT MODAL (WITH SYNERGY PACTS) ==================== */
interface RelicDraftModalProps {
  choices: RelicId[];
  ownedRelics: RelicId[];
  nextStageIndex: number;
  onSelect: (relicId: RelicId) => void;
}

export function RelicDraftModal({
  choices,
  ownedRelics,
  nextStageIndex,
  onSelect,
}: RelicDraftModalProps) {
  const nextStage = STAGES[Math.min(STAGES.length - 1, nextStageIndex)];

  return (
    <div className="fixed inset-0 z-40 bg-black/84 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[90dvh] overflow-y-auto rounded-xl bg-[#160F10] border border-[#C89B3C]/80 shadow-2xl p-5 sm:p-6 text-[#FFF8F7]">
        <div className="text-center">
          <div className="text-[11px] font-mono-tabular uppercase tracking-[0.22em] text-[#F5D68B] font-bold">
            Chefe Derrotado · Espólio de Sangue
          </div>
          <h2 className="mt-1 font-display text-2xl sm:text-4xl font-bold text-[#FFF8F7]">
            Escolha uma Relíquia Ancestral
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#D1B8B5]">
            Em seguida: <strong className="text-[#FFF8F7]">Missão {nextStage.roman} — {nextStage.name}</strong>. Combine 2 relíquias da mesma família para ativar um Pacto.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          {choices.map((rid) => {
            const relic = RELICS[rid];
            const fam = RELIC_FAMILIES[relic.family];
            const currentFamCount = ownedRelics.filter((o) => RELICS[o].family === relic.family).length;
            const willActivateSynergy = currentFamCount === 1;

            return (
              <button
                key={rid}
                type="button"
                onClick={() => onSelect(rid)}
                className="group rounded-xl bg-[#1E1415] hover:bg-[#2B191B] border border-[#5A3E3F] hover:border-[#C89B3C] p-4 text-left flex flex-col justify-between gap-3 transition-all cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular font-bold">
                    <span style={{ color: fam.color }}>{fam.name}</span>
                    <span className="text-[#BCA19E]">{currentFamCount + 1}/2</span>
                  </div>
                  <h3 className="mt-1 font-display text-xl font-bold text-[#FFF8F7] group-hover:text-[#F5D68B]">
                    {relic.name}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#D8C1BE] leading-relaxed">
                    {relic.description}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#382627]">
                  {willActivateSynergy ? (
                    <div className="text-[11px] font-bold text-[#F5D68B] flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> Ativa {fam.name}!
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#A88D8A]">{fam.bonusDesc}</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ==================== 5. OUTCOME MODAL (VICTORY / DEFEAT) ==================== */
interface OutcomeModalProps {
  victory: boolean;
  metrics: RunMetrics;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export function OutcomeModal({
  victory,
  metrics,
  onPlayAgain,
  onReturnTitle,
}: OutcomeModalProps) {
  const stage = STAGES[Math.min(STAGES.length - 1, metrics.stageIndex)];

  return (
    <div className="fixed inset-0 z-40 bg-black/84 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-xl bg-[#160F10] border border-[#8E4A4B] shadow-2xl p-5 sm:p-7 text-[#FFF8F7]">
        <div className="flex items-center gap-3">
          <div
            className={`w-12 h-12 rounded-lg flex items-center justify-center border shrink-0 ${
              victory
                ? 'bg-[#3C2B10] border-[#C89B3C] text-[#F5D68B]'
                : 'bg-[#361116] border-[#9E1B24] text-[#FF9F9A]'
            }`}
          >
            {victory ? <Crown className="w-6 h-6" /> : <Skull className="w-6 h-6" />}
          </div>
          <div>
            <div className="text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-[#C89B3C] font-bold">
              {victory ? 'Campanha Concluída · 8/8 Missões' : `Tombado na Missão ${stage.roman} · ${stage.name}`}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold leading-none mt-0.5">
              {victory ? 'Soberano da Lua de Sangue' : 'O Sangue Cessou'}
            </h2>
          </div>
        </div>

        <p className="mt-3 text-xs sm:text-sm text-[#DFC8C5] leading-relaxed">
          {victory
            ? STAGES[STAGES.length - 1].story.victoryNote
            : metrics.causeOfDeath || 'As forças da Inquisição encerraram esta investida. Use sua Essência no Santuário para retornar mais letal.'}
        </p>

        {/* Stats Grid */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-lg bg-[#1F1415] border border-[#422E2F] p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#B69A97]">Pontuação</div>
            <div className="font-mono-tabular text-lg font-bold text-[#FFF8F7]">
              {metrics.score.toLocaleString('pt-BR')}
            </div>
          </div>
          <div className="rounded-lg bg-[#231912] border border-[#7E6028] p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#C89B3C]">Essência</div>
            <div className="font-mono-tabular text-lg font-bold text-[#F5D68B]">
              +{metrics.essenceEarned}
            </div>
          </div>
          <div className="rounded-lg bg-[#1F1415] border border-[#422E2F] p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#B69A97]">Chefes</div>
            <div className="font-mono-tabular text-lg font-bold text-[#FF9F9A]">
              {metrics.bossesDefeated}/{STAGES.length}
            </div>
          </div>
          <div className="rounded-lg bg-[#1F1415] border border-[#422E2F] p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#B69A97]">Ciclos Perf.</div>
            <div className="font-mono-tabular text-lg font-bold text-[#72C8DF]">
              {metrics.perfectCycles}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 min-h-[48px] rounded-lg bg-[#7A0012] hover:bg-[#9E1B24] border border-[#C89B3C] font-display text-xl font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Jogar Novamente
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="flex-1 min-h-[48px] rounded-lg bg-[#221617] hover:bg-[#2F1F21] border border-[#52393A] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" /> Santuário &amp; Menu
          </button>
        </div>
      </div>
    </div>
  );
}
