import { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronRight,
  Crosshair,
  Flame,
  Gamepad2,
  Lock,
  Map,
  Music,
  Play,
  Settings,
  Smartphone,
  Sparkles,
  Vibrate,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ALL_RELIC_IDS,
  CATHEDRAL_ART_URL,
  COUNCIL_ART_URL,
  MUSIC_TRACKS,
  RELIC_FAMILIES,
  RELICS,
  SANCTUARY_UPGRADES,
  STAGES,
} from '../game/data';
import { getUpgradeCost } from '../game/storage';
import type {
  MusicTrackId,
  PersistentRecord,
  PlayerPreferences,
  RelicFamily,
  SanctuaryUpgradeKey,
} from '../game/types';
import { CrimsonCrestIcon, FangIcon, HeartBloodIcon, SealDropIcon } from './GothicIcons';

interface TitleScreenProps {
  record: PersistentRecord;
  muted: boolean;
  musicTrack: MusicTrackId;
  onStartCampaign: (stageIndex?: number) => void;
  onToggleMute: () => void;
  onSelectMusicTrack: (track: MusicTrackId) => void;
  onCycleMusicTrack: () => void;
  onPurchaseUpgrade: (key: SanctuaryUpgradeKey) => void;
  onUpdatePreferences: (partial: Partial<PlayerPreferences>) => void;
}

type ModalKind = null | 'missions' | 'sanctuary' | 'grimoire' | 'options';
type GrimoireTab = 'missions' | 'relics' | 'hunt';

const EMBERS = [
  { left: '12%', delay: '0s', duration: '6.5s', size: '3px', color: '#FF9F9A' },
  { left: '26%', delay: '1.4s', duration: '7.2s', size: '2px', color: '#C89B3C' },
  { left: '44%', delay: '2.8s', duration: '5.8s', size: '3px', color: '#9E1B24' },
  { left: '61%', delay: '0.7s', duration: '6.9s', size: '2px', color: '#F5D68B' },
  { left: '78%', delay: '2.1s', duration: '7.5s', size: '3px', color: '#FF9F9A' },
  { left: '89%', delay: '3.3s', duration: '6.1s', size: '2px', color: '#C89B3C' },
];

export function TitleScreen({
  record,
  muted,
  musicTrack,
  onStartCampaign,
  onToggleMute,
  onSelectMusicTrack,
  onCycleMusicTrack,
  onPurchaseUpgrade,
  onUpdatePreferences,
}: TitleScreenProps) {
  const [activeModal, setActiveModal] = useState<ModalKind>(null);
  const [grimoireTab, setGrimoireTab] = useState<GrimoireTab>('missions');
  const [focusedMenuIdx, setFocusedMenuIdx] = useState(0);

  const continueStageIndex = Math.min(STAGES.length - 1, Math.max(0, record.highestStage - 1));
  const hasProgress = record.highestStage > 1 || record.clearedStages.length > 0;
  const activeTrackInfo = MUSIC_TRACKS[musicTrack];

  const menuActions = [
    {
      id: 'play',
      label: hasProgress ? `Continuar Campanha · Missão ${STAGES[continueStageIndex].roman}` : 'Jogar Campanha',
      sub: hasProgress
        ? STAGES[continueStageIndex].name
        : '8 Missões · História Completa',
      icon: Play,
      primary: true,
      dataStart: true,
      onClick: () => onStartCampaign(hasProgress ? continueStageIndex : 0),
    },
    {
      id: 'missions',
      label: 'Selecionar Missão',
      sub: `${record.clearedStages.length}/${STAGES.length} Concluídas · ${record.highestStage}/${STAGES.length} Desbloqueadas`,
      icon: Map,
      primary: false,
      dataStart: false,
      onClick: () => setActiveModal('missions'),
    },
    {
      id: 'sanctuary',
      label: 'Santuário de Sangue',
      sub: `${record.bloodEssence} Essência disponível para melhorias permanentes`,
      icon: Flame,
      primary: false,
      dataStart: false,
      onClick: () => setActiveModal('sanctuary'),
    },
    {
      id: 'grimoire',
      label: 'Grimório & Crônicas',
      sub: '8 Chefes · 12 Relíquias · 3 Pactos · Arte da Caçada',
      icon: BookOpen,
      primary: false,
      dataStart: false,
      onClick: () => {
        setGrimoireTab('missions');
        setActiveModal('grimoire');
      },
    },
    {
      id: 'options',
      label: 'Trilha & Opções',
      sub: `Música: ${activeTrackInfo.title} · Controles Mobile & Mira`,
      icon: Settings,
      primary: false,
      dataStart: false,
      onClick: () => setActiveModal('options'),
    },
  ];

  // Authentic console/PC keyboard navigation on Title Screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeModal) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setActiveModal(null);
        }
        return;
      }
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        e.preventDefault();
        setFocusedMenuIdx((i) => (i + 1) % menuActions.length);
      } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        setFocusedMenuIdx((i) => (i - 1 + menuActions.length) % menuActions.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        menuActions[focusedMenuIdx]?.onClick();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#0E090A] text-[#FFF8F7] flex flex-col justify-between select-none">
      {/* Full-Bleed Gothic Key Art Background */}
      <div
        className="absolute inset-0 bg-cover bg-center scale-[1.02]"
        style={{ backgroundImage: `url(${CATHEDRAL_ART_URL})` }}
        aria-hidden="true"
      />
      {/* Directional Atmospheric Scrim — Dramatic Left Focus for Game Menu */}
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#0B0607]/96 via-[#140C0D]/84 to-[#140E0E]/42"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#0B0607]/95 via-transparent to-[#0B0607]/70"
        aria-hidden="true"
      />

      {/* Subtle Rising Crimson & Gold Embers (CSS compositor only) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        {EMBERS.map((ember, idx) => (
          <span
            key={idx}
            className="animate-ember absolute bottom-0 rounded-full"
            style={{
              left: ember.left,
              width: ember.size,
              height: ember.size,
              backgroundColor: ember.color,
              animationDelay: ember.delay,
              animationDuration: ember.duration,
            }}
          />
        ))}
      </div>

      {/* Top Bar: Minimal Game Version Mark + Direct Soundtrack Switcher */}
      <header className="relative z-10 flex items-center justify-between gap-2 px-4 sm:px-8 pt-[max(14px,env(safe-area-inset-top))] pb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <CrimsonCrestIcon className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-[#C89B3C] font-semibold truncate">
              <span className="sm:hidden">8 Missões</span>
              <span className="hidden sm:inline">Edição Definitiva · 8 Missões</span>
            </div>
            <div className="text-[11px] text-[#C9A8A4] font-mono-tabular hidden sm:block">
              Crônicas de Lorde Vesper
            </div>
          </div>
        </div>

        {/* Immediate Soundtrack Switcher & Audio Mute */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            data-testid="soundtrack-quick-switch"
            onClick={onCycleMusicTrack}
            title="Alternar entre Morde & Lambe e Sombras Eternas"
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1A1112]/92 border border-[#5B3D3E] hover:border-[#C89B3C] text-left flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Music className="w-4 h-4 text-[#C89B3C] shrink-0" />
            <div className="leading-tight">
              <div className="text-[9px] uppercase tracking-[0.14em] text-[#B89795] hidden sm:block">
                Trilha Ativa · Trocar
              </div>
              <div className="text-xs font-semibold text-[#FFF8F7] max-w-[125px] sm:max-w-[165px] truncate">
                {activeTrackInfo.title}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
            className="min-w-[40px] min-h-[40px] rounded-lg bg-[#1A1112]/92 border border-[#5B3D3E] hover:border-[#C89B3C] flex items-center justify-center text-[#FFF8F7] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#FF9F9A]" /> : <Volume2 className="w-4 h-4 text-[#C89B3C]" />}
          </button>
        </div>
      </header>

      {/* Main Game Title & Vertical Command Menu */}
      <main className="relative z-10 flex-1 flex items-center px-5 sm:px-10 md:px-14 py-2 overflow-y-auto">
        <div className="w-full max-w-[500px] my-auto">
          {/* Game Logo Lockup */}
          <div className="mb-5 sm:mb-7">
            <h1 className="font-display text-5xl sm:text-6xl md:text-7xl font-bold tracking-tight text-[#FFF8F7] leading-[0.94] drop-shadow-[0_6px_20px_rgba(0,0,0,0.85)]">
              Morde <span className="text-[#D42636]">&amp;</span> Lambe
            </h1>
            <div className="mt-2.5 flex items-center gap-3">
              <div className="h-[2px] w-14 bg-gradient-to-r from-[#C89B3C] to-[#9E1B24]" />
              <p className="text-xs sm:text-sm text-[#E5CFCB] font-medium">
                Abra a ferida. Sele o sangue. Reconquiste a Lua Carmesim.
              </p>
            </div>
          </div>

          {/* Vertical Authentic Game Menu */}
          <nav aria-label="Menu Principal" className="flex flex-col gap-2">
            {menuActions.map((item, idx) => {
              const Icon = item.icon;
              const isFocused = focusedMenuIdx === idx;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-start={item.dataStart ? 'true' : undefined}
                  data-testid={`menu-${item.id}`}
                  onMouseEnter={() => setFocusedMenuIdx(idx)}
                  onFocus={() => setFocusedMenuIdx(idx)}
                  onClick={item.onClick}
                  className={`group relative w-full min-h-[50px] sm:min-h-[54px] px-4 py-2.5 rounded-lg text-left flex items-center justify-between gap-3 transition-all cursor-pointer border ${
                    item.primary
                      ? 'bg-gradient-to-r from-[#8E0B1D] via-[#7A0012] to-[#4A0912] border-[#C89B3C]/85 hover:border-[#F5D68B] shadow-[0_8px_28px_rgba(122,0,18,0.5)]'
                      : isFocused
                        ? 'bg-[#221416]/94 border-[#C89B3C]/70 translate-x-1'
                        : 'bg-[#150E0F]/86 border-[#3C292A]/85 hover:bg-[#221416]/94 hover:border-[#7A5452]'
                  }`}
                >
                  {/* Sharp gothic active left bar */}
                  <span
                    className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r transition-opacity ${
                      item.primary
                        ? 'bg-[#F5D68B] opacity-100'
                        : isFocused
                          ? 'bg-[#C89B3C] opacity-100'
                          : 'bg-[#9E1B24] opacity-0 group-hover:opacity-100'
                    }`}
                  />

                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 border ${
                        item.primary
                          ? 'bg-[#540410]/90 border-[#F5D68B]/50 text-[#FFF8F7]'
                          : 'bg-[#1D1314] border-[#4A3334] text-[#C89B3C]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`font-display text-lg sm:text-xl font-bold leading-tight truncate ${
                          item.primary ? 'text-[#FFF8F7]' : 'text-[#F5E7E5]'
                        }`}
                      >
                        {item.label}
                      </div>
                      <div
                        className={`text-[11px] sm:text-xs truncate ${
                          item.primary ? 'text-[#F5D68B]' : 'text-[#BCA19E]'
                        }`}
                      >
                        {item.sub}
                      </div>
                    </div>
                  </div>

                  <ChevronRight
                    className={`w-4 h-4 shrink-0 transition-transform ${
                      item.primary
                        ? 'text-[#F5D68B] group-hover:translate-x-0.5'
                        : 'text-[#8D6E6C] group-hover:text-[#C89B3C] group-hover:translate-x-0.5'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Compact Run Progress Footer Line */}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-tabular text-[#C9A8A4]">
            <span>
              Essência: <strong className="text-[#F5D68B]">{record.bloodEssence}</strong>
            </span>
            <span>
              Missões: <strong className="text-[#FFF8F7]">{record.clearedStages.length}/{STAGES.length}</strong>
            </span>
            {record.bestScore > 0 && (
              <span>
                Recorde: <strong className="text-[#FF9F9A]">{record.bestScore.toLocaleString('pt-BR')}</strong>
              </span>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Discrete Control Footer */}
      <footer className="relative z-10 px-4 sm:px-8 pb-[max(12px,env(safe-area-inset-bottom))] pt-1 flex items-center justify-between gap-3 text-[11px] text-[#A88B88]">
        <span className="hidden md:inline font-mono-tabular">
          WASD Mover · Esq/J Morder · Dir/K Lamber · Espaço Esquiva · Q Adaga · Controle Bluetooth Suportado
        </span>
        <span className="md:hidden font-mono-tabular truncate">
          Controles Touch Android · Mira Assistida
        </span>
        <span className="font-mono-tabular text-[#C89B3C]/90 whitespace-nowrap shrink-0">
          <span className="sm:hidden">v2.0</span>
          <span className="hidden sm:inline">v2.0 Definitiva</span>
        </span>
      </footer>

      {/* ==================== MODAL 1: MAPA DA CAMPANHA (8 MISSÕES) ==================== */}
      {activeModal === 'missions' && (
        <div
          className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-3 sm:p-6"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[88dvh] flex flex-col rounded-xl bg-[#160F10] border border-[#6E4A4B] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#3A2728] bg-[#1D1314]">
              <div>
                <div className="text-[11px] uppercase tracking-[0.2em] text-[#C89B3C] font-semibold">
                  Campanha Completa · 8 Atos
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF8F7]">
                  Mapa da Noite de Sangue
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Fechar mapa de missões"
                className="min-w-[40px] min-h-[40px] rounded-lg bg-[#271A1B] border border-[#4E3536] hover:border-[#C89B3C] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3">
              {STAGES.map((stage) => {
                const unlocked = stage.index < record.highestStage || stage.index === 0;
                const cleared = record.clearedStages.includes(stage.index);
                return (
                  <div
                    key={stage.index}
                    className={`rounded-lg border p-4 flex flex-col justify-between gap-3 ${
                      unlocked
                        ? 'bg-[#1D1415] border-[#52393A]'
                        : 'bg-[#130D0E] border-[#2C2021] opacity-65'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-mono-tabular uppercase tracking-wider text-[#C89B3C] font-bold">
                          Missão {stage.roman} / VIII
                        </span>
                        {cleared ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#72C8DF]">
                            <Check className="w-3.5 h-3.5" /> Concluída
                          </span>
                        ) : !unlocked ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#8E7270]">
                            <Lock className="w-3.5 h-3.5" /> Bloqueada
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#FF9F9A] font-semibold">Disponível</span>
                        )}
                      </div>
                      <h3 className="font-display text-xl font-bold text-[#FFF8F7] leading-tight">
                        {stage.name}
                      </h3>
                      <p className="text-xs text-[#C7AAA7] mt-1">{stage.story.chapterTitle}</p>
                      <p className="text-xs text-[#9E8280] mt-1.5">
                        Chefe: <strong className="text-[#F5D68B]">{stage.bossName}</strong> — {stage.bossTitle}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        setActiveModal(null);
                        onStartCampaign(stage.index);
                      }}
                      className={`w-full min-h-[42px] rounded-md text-xs font-bold uppercase tracking-wider transition-colors ${
                        unlocked
                          ? 'bg-[#7A0012] hover:bg-[#9E1B24] border border-[#C89B3C]/60 text-[#FFF8F7] cursor-pointer'
                          : 'bg-[#211819] border border-[#352627] text-[#6E5957] cursor-not-allowed'
                      }`}
                    >
                      {unlocked ? `Iniciar Missão ${stage.roman}` : `Vença a Missão ${STAGES[Math.max(0, stage.index - 1)].roman}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: SANTUÁRIO DE SANGUE ==================== */}
      {activeModal === 'sanctuary' && (
        <div
          className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-3 sm:p-6"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[88dvh] flex flex-col rounded-xl bg-[#160F10] border border-[#7A5638] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#3A2728] bg-[#1D1314]">
              <div>
                <div className="text-[11px] uppercase tracking-[0.2em] text-[#C89B3C] font-semibold">
                  Progressão Permanente
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF8F7]">
                  Santuário de Sangue
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <div className="px-3 py-1.5 rounded-lg bg-[#261718] border border-[#C89B3C]/70 text-right">
                  <div className="text-[10px] uppercase tracking-wider text-[#C7AAA7]">Essência</div>
                  <div
                    data-testid="sanctuary-essence"
                    className="font-mono-tabular text-lg font-bold text-[#F5D68B] leading-none"
                  >
                    {record.bloodEssence}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  aria-label="Fechar Santuário"
                  className="min-w-[40px] min-h-[40px] rounded-lg bg-[#271A1B] border border-[#4E3536] hover:border-[#C89B3C] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
              <p className="text-xs sm:text-sm text-[#D1B8B5]">
                Invista a <strong className="text-[#F5D68B]">Essência de Sangue</strong> obtida em cada partida para fortalecer Lorde Vesper permanentemente através das 8 missões.
              </p>

              {SANCTUARY_UPGRADES.map((up) => {
                const lvl = record.upgrades[up.key] ?? 0;
                const maxed = lvl >= up.maxLevel;
                const cost = getUpgradeCost(up.key, lvl);
                const canAfford = !maxed && record.bloodEssence >= cost;
                const accentBorder =
                  up.accent === 'crimson'
                    ? 'border-[#7A1C26]'
                    : up.accent === 'teal'
                      ? 'border-[#1E5C70]'
                      : 'border-[#7E6028]';

                return (
                  <div
                    key={up.key}
                    className={`rounded-lg bg-[#1D1415] border ${accentBorder} p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-lg sm:text-xl font-bold text-[#FFF8F7]">
                          {up.name}
                        </h3>
                        <span className="text-[11px] font-mono-tabular text-[#C89B3C]">
                          Nv. {lvl}/{up.maxLevel}
                        </span>
                      </div>
                      <p className="text-xs text-[#D5BDBA] mt-0.5">{up.effectPerLevel}</p>
                      <div className="flex items-center gap-1.5 mt-2">
                        {Array.from({ length: up.maxLevel }).map((_, i) => (
                          <span
                            key={i}
                            className={`h-2 w-7 rounded-sm ${
                              i < lvl
                                ? up.accent === 'teal'
                                  ? 'bg-[#72C8DF]'
                                  : up.accent === 'gold'
                                    ? 'bg-[#C89B3C]'
                                    : 'bg-[#D42636]'
                                : 'bg-[#332425]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`upgrade-${up.key}`}
                      disabled={!canAfford}
                      onClick={() => onPurchaseUpgrade(up.key)}
                      className={`min-h-[44px] sm:min-w-[148px] px-4 py-2 rounded-md text-xs font-bold uppercase tracking-wider transition-colors shrink-0 ${
                        maxed
                          ? 'bg-[#212D24] border border-[#3B5B44] text-[#9BD1A6] cursor-default'
                          : canAfford
                            ? 'bg-[#8A0B1C] hover:bg-[#A61729] border border-[#C89B3C] text-[#FFF8F7] cursor-pointer'
                            : 'bg-[#241A1B] border border-[#3B2B2C] text-[#7D6664] cursor-not-allowed'
                      }`}
                    >
                      {maxed ? 'Nível Máximo' : `Consagrar · ${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: GRIMÓRIO & CRÔNICAS ==================== */}
      {activeModal === 'grimoire' && (
        <div
          className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-3 sm:p-6"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[88dvh] flex flex-col rounded-xl bg-[#160F10] border border-[#6E4A4B] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header with Council Art Banner */}
            <div className="relative px-5 py-4 border-b border-[#3A2728] overflow-hidden">
              <div
                className="absolute inset-0 bg-cover bg-center opacity-25"
                style={{ backgroundImage: `url(${COUNCIL_ART_URL})` }}
                aria-hidden="true"
              />
              <div className="relative z-10 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.2em] text-[#C89B3C] font-semibold">
                    Arquivo do Conselho Carmesim
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF8F7]">
                    Grimório &amp; Crônicas
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  aria-label="Fechar Grimório"
                  className="min-w-[40px] min-h-[40px] rounded-lg bg-[#271A1B] border border-[#4E3536] hover:border-[#C89B3C] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Clean Segmented Tabs */}
              <div className="relative z-10 mt-3 flex flex-wrap gap-2">
                {(
                  [
                    ['missions', '8 Missões & Chefes'],
                    ['relics', '12 Relíquias & Pactos'],
                    ['hunt', 'Arte da Caçada'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setGrimoireTab(id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                      grimoireTab === id
                        ? 'bg-[#7A0012] border-[#C89B3C] text-[#FFF8F7]'
                        : 'bg-[#1D1314]/90 border-[#4A3334] text-[#C9ABA8] hover:text-[#FFF8F7]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab Content */}
            <div className="p-4 sm:p-5 overflow-y-auto">
              {grimoireTab === 'missions' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {STAGES.map((stage) => (
                    <div
                      key={stage.index}
                      className="rounded-lg bg-[#1D1415] border border-[#422E2F] p-3.5"
                    >
                      <div className="text-[11px] font-mono-tabular text-[#C89B3C] font-bold">
                        ATO {stage.roman} · {stage.name}
                      </div>
                      <div className="font-display text-lg font-bold text-[#FFF8F7] mt-0.5">
                        {stage.bossName} <span className="text-sm text-[#FF9F9A] font-normal">— {stage.bossTitle}</span>
                      </div>
                      <p className="text-xs text-[#CDB3B0] mt-1.5 leading-relaxed">
                        {stage.bossDescription}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {grimoireTab === 'relics' && (
                <div className="space-y-4">
                  {/* 3 Synergy Pacts */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {(['hemomancy', 'shadow', 'royalty'] as RelicFamily[]).map((fam) => {
                      const info = RELIC_FAMILIES[fam];
                      return (
                        <div
                          key={fam}
                          className="rounded-lg bg-[#1C1314] border border-[#4E3839] p-3"
                        >
                          <div
                            className="text-xs font-bold uppercase tracking-wider"
                            style={{ color: info.color }}
                          >
                            {info.name}
                          </div>
                          <p className="text-xs text-[#D1B8B5] mt-1 leading-snug">{info.bonusDesc}</p>
                        </div>
                      );
                    })}
                  </div>

                  {/* All 12 Relics */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {ALL_RELIC_IDS.map((rid) => {
                      const relic = RELICS[rid];
                      const fam = RELIC_FAMILIES[relic.family];
                      return (
                        <div
                          key={rid}
                          className="rounded-lg bg-[#1E1415] border border-[#422F30] p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-base font-bold text-[#FFF8F7]">
                              {relic.name}
                            </span>
                            <span
                              className="text-[10px] font-mono-tabular font-semibold"
                              style={{ color: fam.color }}
                            >
                              {relic.subtitle.split('·')[0]}
                            </span>
                          </div>
                          <p className="text-xs text-[#C9AEAB] mt-1 leading-snug">
                            {relic.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {grimoireTab === 'hunt' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-lg bg-[#201315] border border-[#6E1D27] p-4">
                    <div className="flex items-center gap-2 text-[#FF9F9A] font-display text-xl font-bold">
                      <FangIcon className="w-5 h-5" /> 1. Morder — Abrir Ferida
                    </div>
                    <p className="text-xs text-[#D5BDBA] mt-1.5 leading-relaxed">
                      Crave as presas em inimigos intactos para drenar Sangue e abrir uma <strong>Ferida Aberta</strong>. Evite morder escudos de Prata (halo branco) ou repetir mordida na mesma ferida, pois isso desperta Frenesi.
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#121D22] border border-[#1E5C70] p-4">
                    <div className="flex items-center gap-2 text-[#72C8DF] font-display text-xl font-bold">
                      <SealDropIcon className="w-5 h-5" /> 2. Lamber — Selar &amp; Dominar
                    </div>
                    <p className="text-xs text-[#D5BDBA] mt-1.5 leading-relaxed">
                      Lamba inimigos com Ferida Aberta para completar um <strong>Ciclo Perfeito</strong>: atordoa o alvo, gera Armadura Sombria e enche a Sede até liberar o <strong>Êxtase Carmesim</strong>. Também serve para absorver poças de sangue!
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#1E1712] border border-[#745624] p-4">
                    <div className="flex items-center gap-2 text-[#F5D68B] font-display text-xl font-bold">
                      <Sparkles className="w-5 h-5" /> Adaga de Sangue &amp; Passo Sombrio
                    </div>
                    <p className="text-xs text-[#D5BDBA] mt-1.5 leading-relaxed">
                      Use <strong>Adaga (Q)</strong> para estilhaçar Guardas de Prata à distância sem sofrer contra-ataque. Use <strong>Esquiva (Espaço)</strong> para atravessar projéteis e lanças com invulnerabilidade breve.
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#1D1418] border border-[#5A3648] p-4">
                    <div className="flex items-center gap-2 text-[#E5B8C8] font-display text-xl font-bold">
                      <HeartBloodIcon className="w-5 h-5" /> Fontes de Sangue &amp; Pactos
                    </div>
                    <p className="text-xs text-[#D5BDBA] mt-1.5 leading-relaxed">
                      Explore salas secundárias para encontrar <strong>Relíquias</strong> (combine 2 da mesma família para ativar um Pacto) e <strong>Fontes de Sangue</strong> (escolha entre cura total ou sacrifício por dano permanente).
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 4: TRILHA SONORA & OPÇÕES ==================== */}
      {activeModal === 'options' && (
        <div
          className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-3 sm:p-6"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-xl bg-[#160F10] border border-[#6E4A4B] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#3A2728] bg-[#1D1314]">
              <div>
                <div className="text-[11px] uppercase tracking-[0.2em] text-[#C89B3C] font-semibold">
                  Áudio, Android &amp; Acessibilidade
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF8F7]">
                  Trilha Sonora &amp; Opções
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Fechar opções"
                className="min-w-[40px] min-h-[40px] rounded-lg bg-[#271A1B] border border-[#4E3536] hover:border-[#C89B3C] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
              {/* Dual Soundtrack Selector */}
              <div>
                <div className="text-xs uppercase tracking-wider text-[#C89B3C] font-bold mb-2.5 flex items-center gap-2">
                  <Music className="w-4 h-4" /> Trilha Sonora (2 Opções)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(['morde_lambe', 'sombras_eternas'] as MusicTrackId[]).map((tid) => {
                    const track = MUSIC_TRACKS[tid];
                    const selected = musicTrack === tid;
                    return (
                      <button
                        key={tid}
                        type="button"
                        data-testid={`track-option-${tid}`}
                        onClick={() => onSelectMusicTrack(tid)}
                        className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#361117] border-[#C89B3C] text-[#FFF8F7]'
                            : 'bg-[#1D1415] border-[#422E2F] text-[#CDB3B0] hover:border-[#7A5554]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-lg font-bold">{track.title}</span>
                          {selected && <Check className="w-4 h-4 text-[#F5D68B]" />}
                        </div>
                        <div className="text-xs text-[#BCA19E] mt-0.5">{track.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Gameplay & Android Controls Preferences */}
              <div className="space-y-2.5">
                <div className="text-xs uppercase tracking-wider text-[#C89B3C] font-bold flex items-center gap-2">
                  <Gamepad2 className="w-4 h-4" /> Combate &amp; Mobile Android
                </div>

                <button
                  type="button"
                  onClick={onToggleMute}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-lg bg-[#1D1415] border border-[#422E2F] flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-sm font-medium">
                    {muted ? <VolumeX className="w-4 h-4 text-[#FF9F9A]" /> : <Volume2 className="w-4 h-4 text-[#C89B3C]" />}
                    Áudio Geral (Música &amp; Vozes)
                  </span>
                  <span className="text-xs font-mono-tabular font-bold text-[#F5D68B]">
                    {muted ? 'SILENCIADO' : 'ATIVO'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdatePreferences({ autoAim: !record.preferences.autoAim })}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-lg bg-[#1D1415] border border-[#422E2F] flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-sm font-medium">
                    <Crosshair className="w-4 h-4 text-[#72C8DF]" />
                    Mira Assistida Inteligente (Toque &amp; Teclado)
                  </span>
                  <span className="text-xs font-mono-tabular font-bold text-[#72C8DF]">
                    {record.preferences.autoAim ? 'ATIVADA' : 'MANUAL'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdatePreferences({ forceTouchControls: !record.preferences.forceTouchControls })
                  }
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-lg bg-[#1D1415] border border-[#422E2F] flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-sm font-medium">
                    <Smartphone className="w-4 h-4 text-[#C89B3C]" />
                    Controles Touch na Tela (Joystick Virtual)
                  </span>
                  <span className="text-xs font-mono-tabular font-bold text-[#F5D68B]">
                    {record.preferences.forceTouchControls ? 'SEMPRE ATIVO' : 'AUTOMÁTICO'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdatePreferences({ hapticsEnabled: !record.preferences.hapticsEnabled })
                  }
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-lg bg-[#1D1415] border border-[#422E2F] flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-sm font-medium">
                    <Vibrate className="w-4 h-4 text-[#FF9F9A]" />
                    Vibração Tátil (Android Haptics)
                  </span>
                  <span className="text-xs font-mono-tabular font-bold text-[#FF9F9A]">
                    {record.preferences.hapticsEnabled ? 'ATIVADA' : 'DESLIGADA'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
