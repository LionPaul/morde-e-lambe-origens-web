import { useEffect, useRef, useState } from 'react';
import { Music, Pause, RotateCcw, Sparkles, Volume2, VolumeX, Wind } from 'lucide-react';
import { MUSIC_TRACKS, RELIC_FAMILIES } from '../game/data';
import type { HudSnapshot, MusicTrackId } from '../game/types';
import {
  ArmorShieldIcon,
  BloodDropSocket,
  FangIcon,
  HeartBloodIcon,
  SealDropIcon,
} from './GothicIcons';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  musicTrack: MusicTrackId;
  showTouchControls: boolean;
  onToggleMute: () => void;
  onCycleMusicTrack: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onAction: (action: 'bite' | 'lick' | 'dash' | 'dart') => void;
}

export function GameHud({
  hud,
  muted,
  musicTrack,
  showTouchControls,
  onToggleMute,
  onCycleMusicTrack,
  onTogglePause,
  onRestart,
  onAction,
}: GameHudProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const [ghostHpPct, setGhostHpPct] = useState(hpPct);
  const prevHpPctRef = useRef(hpPct);

  useEffect(() => {
    if (hpPct < prevHpPctRef.current) {
      const timer = window.setTimeout(() => {
        setGhostHpPct(hpPct);
      }, 280);
      prevHpPctRef.current = hpPct;
      return () => window.clearTimeout(timer);
    }
    setGhostHpPct(hpPct);
    prevHpPctRef.current = hpPct;
  }, [hpPct]);

  const activeSynergies = hud.activeSynergies.filter((s) => s.active);
  const trackTitle = MUSIC_TRACKS[musicTrack].title;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between select-none">
      {/* ==================== TOP PERIMETER STRIP ==================== */}
      <div className="w-full px-2 sm:px-4 pt-[max(6px,env(safe-area-inset-top))]">
        <div className="flex items-start justify-between gap-2">
          {/* LEFT: Vitals (Sangue, Sede, Armadura) */}
          <div className="pointer-events-auto rounded-lg bg-[#160F10]/92 border border-[#4D3636] px-2.5 sm:px-3.5 py-1.5 sm:py-2 shadow-lg min-w-[162px] sm:min-w-[238px]">
            {/* HP Row */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <HeartBloodIcon className="w-4 h-4 shrink-0" />
              <div className="flex-1 min-w-[82px]">
                <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-tabular leading-none mb-1">
                  <span className="text-[#E5CFCB] font-semibold">SANGUE</span>
                  <span className="text-[#FFF8F7] font-bold">
                    {Math.ceil(hud.hp)}/{hud.maxHp}
                  </span>
                </div>
                <div className="relative h-2 sm:h-2.5 w-full rounded-sm bg-[#271819] overflow-hidden border border-[#563B3B]">
                  <div
                    className="absolute inset-y-0 left-0 bg-[#F5D68B]/75 transition-all duration-300"
                    style={{ width: `${ghostHpPct}%` }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#7A0012] to-[#D42636] transition-all duration-150"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Sede & Armadura Compact Row */}
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-0.5" title="Sede (encher ativa Êxtase Carmesim)">
                {Array.from({ length: hud.maxThirst }).map((_, idx) => (
                  <BloodDropSocket
                    key={idx}
                    filled={idx < hud.thirst}
                    ecstasy={hud.ecstasyActive}
                  />
                ))}
                {hud.ecstasyActive && (
                  <span className="ml-1 text-[10px] font-mono-tabular font-bold text-[#FFD166] animate-pulse">
                    ÊXTASE
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 text-[11px] font-mono-tabular text-[#9EE6FA] font-bold">
                <ArmorShieldIcon className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {hud.armor}/{hud.maxArmor}
                </span>
              </div>
            </div>

            {/* Compact Mission info on Mobile (< md) */}
            <div className="md:hidden mt-1 pt-1 border-t border-[#362425] flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
              <span className="text-[#C89B3C] font-bold truncate max-w-[115px]">
                {hud.stageRoman}/{hud.totalStages} · {hud.stageName}
              </span>
              <span className="text-[#F5D68B] shrink-0">{hud.score} pts</span>
            </div>
          </div>

          {/* CENTER (Desktop md+): Mission Title, Score, Essence & Active Synergies */}
          <div className="hidden md:flex flex-col items-center gap-1 max-w-[420px]">
            <div className="rounded-lg bg-[#160F10]/92 border border-[#4D3636] px-4 py-1.5 shadow-lg text-center">
              <div className="flex items-center justify-center gap-2.5 text-xs">
                <span className="font-mono-tabular font-bold text-[#C89B3C]">
                  MISSÃO {hud.stageRoman} / VIII
                </span>
                <span className="text-[#6E4D4E]">·</span>
                <span className="font-display text-base font-bold text-[#FFF8F7] leading-none">
                  {hud.stageName}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-center gap-3 text-[11px] font-mono-tabular text-[#D2B9B6]">
                <span>
                  Pontos: <strong className="text-[#FFF8F7]">{hud.score.toLocaleString('pt-BR')}</strong>
                </span>
                <span>
                  Essência: <strong className="text-[#F5D68B]">+{hud.essenceEarned}</strong>
                </span>
                {hud.currentStreak >= 2 && (
                  <span className="text-[#72C8DF] font-bold">Combo ×{hud.currentStreak}</span>
                )}
              </div>
            </div>

            {activeSynergies.length > 0 && (
              <div className="flex items-center gap-2 text-[10px] font-mono-tabular bg-[#1A1112]/90 border border-[#5B4138] px-2.5 py-0.5 rounded">
                {activeSynergies.map((syn) => (
                  <span
                    key={syn.family}
                    style={{ color: RELIC_FAMILIES[syn.family].color }}
                    className="font-bold"
                  >
                    ★ {syn.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT: Minimap + Touch-Friendly Action Controls */}
          <div className="pointer-events-auto flex items-start gap-1.5 sm:gap-2">
            {/* Compact Minimap */}
            <div
              aria-label="Minimapa da masmorra"
              className="rounded-lg bg-[#160F10]/92 border border-[#4D3636] p-1.5 shadow-lg"
            >
              <MiniMap rooms={hud.minimapRooms} />
            </div>

            {/* Utility Buttons */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-1">
              <button
                type="button"
                onClick={onCycleMusicTrack}
                title={`Trilha: ${trackTitle} (clique para alternar)`}
                aria-label={`Trocar trilha sonora (atual: ${trackTitle})`}
                className="min-w-[38px] min-h-[38px] rounded-lg bg-[#160F10]/92 border border-[#4D3636] hover:border-[#C89B3C] flex items-center justify-center text-[#C89B3C] cursor-pointer"
              >
                <Music className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                title="Silenciar / Ativar áudio (M)"
                aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
                className="min-w-[38px] min-h-[38px] rounded-lg bg-[#160F10]/92 border border-[#4D3636] hover:border-[#C89B3C] flex items-center justify-center text-[#FFF8F7] cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4 text-[#FF9F9A]" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onTogglePause}
                title="Pausar (P / Esc)"
                aria-label="Pausar jogo"
                className="min-w-[38px] min-h-[38px] rounded-lg bg-[#160F10]/92 border border-[#4D3636] hover:border-[#C89B3C] flex items-center justify-center text-[#FFF8F7] cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onRestart}
                title="Reiniciar Missão (R)"
                aria-label="Reiniciar partida"
                className="min-w-[38px] min-h-[38px] rounded-lg bg-[#160F10]/92 border border-[#4D3636] hover:border-[#FF9F9A] flex items-center justify-center text-[#E5CFCB] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* ==================== BOSS HP BAR (DESKTOP & MOBILE!) ==================== */}
        {hud.boss && (
          <div className="mt-1.5 sm:mt-2 mx-auto w-full max-w-xl rounded-lg bg-[#180E10]/94 border border-[#8E1B28] px-3 py-1.5 shadow-xl">
            <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-display font-bold text-sm sm:text-base text-[#FFF8F7] truncate">
                  {hud.boss.name}
                </span>
                <span className="hidden sm:inline text-[#C9A8A4] truncate">
                  — {hud.boss.title}
                </span>
                {hud.boss.phase === 2 && (
                  <span className="text-[10px] font-mono-tabular font-bold text-[#F5D68B] uppercase shrink-0">
                    FASE II
                  </span>
                )}
              </div>

              <span
                className={`text-[10px] sm:text-[11px] font-mono-tabular font-bold shrink-0 ${
                  hud.boss.woundState === 'wounded'
                    ? 'text-[#72C8DF]'
                    : hud.boss.woundState === 'silver_guard'
                      ? 'text-[#DCE6EE]'
                      : 'text-[#FF9F9A]'
                }`}
              >
                {hud.boss.woundState === 'wounded'
                  ? 'FERIDA · LAMBA!'
                  : hud.boss.woundState === 'silver_guard'
                    ? 'PRATA · NÃO MORDA!'
                    : 'INTACTO · MORDA'}
              </span>
            </div>

            <div className="mt-1 h-2 sm:h-2.5 w-full rounded-sm bg-[#2C1417] overflow-hidden border border-[#6E262E]">
              <div
                className="h-full bg-gradient-to-r from-[#8E0B1D] via-[#C61A2B] to-[#F25C66] transition-all duration-150"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%`,
                }}
              />
            </div>

            <div className="mt-0.5 flex items-center justify-between text-[10px] font-mono-tabular text-[#D4B8B5]">
              <span className="truncate">{hud.boss.intentText}</span>
              <span className="shrink-0 ml-2">
                {Math.ceil(hud.boss.hp)}/{hud.boss.maxHp}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ==================== STAGE TRANSITION BANNER (UPPER-CENTER, NEVER OVERLAPS VESPER OR CONTROLS) ==================== */}
      {hud.stageTransitionBanner && (
        <div className="fixed top-[98px] sm:top-[96px] inset-x-0 z-20 flex justify-center px-4 pointer-events-none">
          <div className="px-4 sm:px-5 py-1.5 sm:py-2 rounded-lg bg-[#160D0F]/94 border border-[#C89B3C]/80 shadow-2xl text-center">
            <div className="font-display text-base sm:text-xl font-bold text-[#F5D68B]">
              {hud.stageTransitionBanner}
            </div>
          </div>
        </div>
      )}

      {/* ==================== BOTTOM PERIMETER (DESKTOP ONLY) ==================== */}
      {!showTouchControls ? (
        <div className="w-full px-4 pb-3 flex flex-col items-center gap-1.5">
          {hud.nearbyPrompt && (
            <div className="px-3.5 py-1 rounded-md bg-[#1D1214]/95 border border-[#C89B3C]/70 text-xs font-semibold text-[#F5D68B] shadow-lg">
              {hud.nearbyPrompt}
            </div>
          )}

          <div className="pointer-events-auto flex items-center justify-between gap-3 w-full max-w-5xl rounded-lg bg-[#160F10]/92 border border-[#4D3636] px-3 py-1.5 shadow-lg">
            {/* Action Buttons */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onAction('bite')}
                className={`px-3 py-1.5 rounded-md border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  hud.hasNearbySilver
                    ? 'bg-[#362022] border-[#DCE6EE]/60 text-[#DCE6EE]'
                    : hud.biteReady
                      ? 'bg-[#7A0012] border-[#FF9F9A]/70 text-[#FFF8F7]'
                      : 'bg-[#231819] border-[#3F2E2F] text-[#8E7370]'
                }`}
              >
                <FangIcon className="w-3.5 h-3.5 shrink-0" />
                <span>1. Morder</span>
                <kbd className="text-[10px] font-mono-tabular opacity-75">[Esq/J]</kbd>
              </button>

              <button
                type="button"
                onClick={() => onAction('lick')}
                className={`px-3 py-1.5 rounded-md border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  hud.hasNearbyWounded
                    ? 'bg-[#005871] border-[#9EE6FA] text-[#FFF8F7]'
                    : hud.lickReady
                      ? 'bg-[#003F52] border-[#72C8DF]/70 text-[#FFF8F7]'
                      : 'bg-[#231819] border-[#3F2E2F] text-[#8E7370]'
                }`}
              >
                <SealDropIcon className="w-3.5 h-3.5 shrink-0" />
                <span>2. Lamber</span>
                <kbd className="text-[10px] font-mono-tabular opacity-75">[Dir/K]</kbd>
              </button>

              <button
                type="button"
                onClick={() => onAction('dash')}
                className={`px-2.5 py-1.5 rounded-md border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  hud.dashReady
                    ? 'bg-[#1D252C] border-[#72C8DF]/50 text-[#FFF8F7]'
                    : 'bg-[#1E1516] border-[#39292A] text-[#7D6664]'
                }`}
              >
                <Wind className="w-3.5 h-3.5 text-[#72C8DF] shrink-0" />
                <span>Esquiva</span>
                <kbd className="text-[10px] font-mono-tabular opacity-75">[Espaço]</kbd>
              </button>

              <button
                type="button"
                onClick={() => onAction('dart')}
                className={`px-2.5 py-1.5 rounded-md border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  hud.dartReady
                    ? 'bg-[#2A1B1A] border-[#C89B3C]/70 text-[#F5D68B]'
                    : 'bg-[#1E1516] border-[#39292A] text-[#7D6664]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Adaga</span>
                <kbd className="text-[10px] font-mono-tabular opacity-75">[Q]</kbd>
              </button>
            </div>

            {/* Right Chronicle & Counters */}
            <div className="flex items-center gap-3 text-[11px] font-mono-tabular text-[#D1B8B5] min-w-0">
              <span className="truncate max-w-[260px] text-[#E5CFCB]">{hud.chronicleLine}</span>
              <span className="shrink-0 text-[#72C8DF]">Ciclos: {hud.perfectCycles}</span>
              <span className="shrink-0 text-[#F5D68B]">Relíquias: {hud.relics.length}</span>
            </div>
          </div>
        </div>
      ) : (
        /* MOBILE: Keep bottom clean for MobileControls; show slim prompt comfortably above ESQUIVA button */
        hud.nearbyPrompt && (
          <div className="fixed inset-x-0 bottom-[206px] flex justify-center px-3 pointer-events-none">
            <div className="px-3 py-1 rounded-md bg-[#1A1112]/94 border border-[#C89B3C]/75 text-[11px] font-semibold text-[#F5D68B] shadow-lg text-center">
              {hud.nearbyPrompt}
            </div>
          </div>
        )
      )}
    </div>
  );
}

function MiniMap({ rooms }: { rooms: HudSnapshot['minimapRooms'] }) {
  if (rooms.length === 0) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const r of rooms) {
    if (!r.visited && !r.adjacentVisited) continue;
    minX = Math.min(minX, r.gx);
    maxX = Math.max(maxX, r.gx);
    minY = Math.min(minY, r.gy);
    maxY = Math.max(maxY, r.gy);
  }
  if (!Number.isFinite(minX)) return null;

  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;
  const cell = 11;
  const gap = 2;

  return (
    <div
      className="relative"
      style={{
        width: `${cols * cell + (cols - 1) * gap}px`,
        height: `${rows * cell + (rows - 1) * gap}px`,
      }}
    >
      {rooms.map((r) => {
        if (!r.visited && !r.adjacentVisited) return null;
        const left = (r.gx - minX) * (cell + gap);
        const top = (r.gy - minY) * (cell + gap);

        let bg = '#3A2A2B';
        if (r.kind === 'boss') bg = '#B5172A';
        else if (r.kind === 'relic') bg = '#C89B3C';
        else if (r.kind === 'shrine') bg = '#007C9E';
        else if (r.cleared) bg = '#6E5252';
        else if (!r.visited) bg = '#271D1E';

        return (
          <div
            key={r.id}
            style={{
              left: `${left}px`,
              top: `${top}px`,
              width: `${cell}px`,
              height: `${cell}px`,
              backgroundColor: bg,
            }}
            className={`absolute rounded-[2px] ${
              r.current ? 'ring-2 ring-[#FFF8F7]' : 'border border-black/40'
            }`}
          />
        );
      })}
    </div>
  );
}
