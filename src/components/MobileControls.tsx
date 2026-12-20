import { useCallback, useRef, useState } from 'react';
import { Sparkles, Wind } from 'lucide-react';
import { computeJoystickVector } from '../game/combat';
import type { HudSnapshot } from '../game/types';
import { FangIcon, SealDropIcon } from './GothicIcons';

interface MobileControlsProps {
  hud: HudSnapshot;
  onMoveVector: (dx: number, dy: number) => void;
  onAction: (action: 'bite' | 'lick' | 'dash' | 'dart') => void;
}

const JOYSTICK_MAX_RADIUS = 46;

export function MobileControls({ hud, onMoveVector, onAction }: MobileControlsProps) {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);

  const [stickUi, setStickUi] = useState<{
    active: boolean;
    originX: number;
    originY: number;
    knobX: number;
    knobY: number;
  }>({
    active: false,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
  });

  const handleStickDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerId.current !== null) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      activePointerId.current = e.pointerId;
      const rect = e.currentTarget.getBoundingClientRect();
      const ox = e.clientX - rect.left;
      const oy = e.clientY - rect.top;
      originRef.current = { x: ox, y: oy };
      setStickUi({
        active: true,
        originX: ox,
        originY: oy,
        knobX: 0,
        knobY: 0,
      });
    },
    []
  );

  const handleStickMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerId.current !== e.pointerId || !originRef.current) return;
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const dx = e.clientX - rect.left - originRef.current.x;
      const dy = e.clientY - rect.top - originRef.current.y;
      const vec = computeJoystickVector(dx, dy, JOYSTICK_MAX_RADIUS, 0.14);
      onMoveVector(vec.x, vec.y);
      setStickUi((prev) => ({
        ...prev,
        knobX: vec.knobX,
        knobY: vec.knobY,
      }));
    },
    [onMoveVector]
  );

  const releaseStick = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerId.current !== e.pointerId) return;
      e.preventDefault();
      activePointerId.current = null;
      originRef.current = null;
      onMoveVector(0, 0);
      setStickUi({
        active: false,
        originX: 0,
        originY: 0,
        knobX: 0,
        knobY: 0,
      });
    },
    [onMoveVector]
  );

  const handleActionPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    action: 'bite' | 'lick' | 'dash' | 'dart'
  ) => {
    e.preventDefault();
    e.stopPropagation();
    onAction(action);
  };

  return (
    <div
      data-testid="mobile-controls"
      className="fixed inset-x-0 bottom-0 z-30 pointer-events-none select-none touch-game-layer pb-[max(12px,env(safe-area-inset-bottom))] px-3 sm:px-5"
    >
      <div className="flex items-end justify-between gap-2 w-full">
        {/* LEFT THUMB ZONE: Floating Dynamic Virtual Joystick */}
        <div
          ref={zoneRef}
          role="application"
          aria-label="Joystick Virtual de Movimento"
          onPointerDown={handleStickDown}
          onPointerMove={handleStickMove}
          onPointerUp={releaseStick}
          onPointerCancel={releaseStick}
          className="relative w-[46%] max-w-[210px] h-[176px] pointer-events-auto touch-game-layer flex items-end justify-start"
        >
          {/* Subtle resting anchor ring when thumb is lifted */}
          {!stickUi.active && (
            <div className="ml-3 mb-3 w-[108px] h-[108px] rounded-full border-2 border-[#6B504E]/75 bg-[#1B1212]/65 flex items-center justify-center shadow-lg">
              <div className="w-11 h-11 rounded-full bg-[#3A2426]/85 border border-[#C89B3C]/65 flex items-center justify-center">
                <span className="text-[10px] font-mono-tabular text-[#E5CFCB] font-semibold">
                  MOVER
                </span>
              </div>
            </div>
          )}

          {/* Active floating ring following exact touch origin */}
          {stickUi.active && (
            <div
              className="absolute w-[112px] h-[112px] rounded-full border-2 border-[#C89B3C]/85 bg-[#1B1212]/72 pointer-events-none"
              style={{
                left: `${stickUi.originX - 56}px`,
                top: `${stickUi.originY - 56}px`,
              }}
            >
              <div
                className="absolute left-1/2 top-1/2 w-12 h-12 -ml-6 -mt-6 rounded-full bg-[#9E1B24] border-2 border-[#FFF8F7]/80 shadow-lg"
                style={{
                  transform: `translate(${stickUi.knobX}px, ${stickUi.knobY}px)`,
                }}
              />
            </div>
          )}
        </div>

        {/* RIGHT THUMB ZONE: Ergonomic Gothic Action Arc */}
        <div className="relative w-[194px] h-[176px] pointer-events-auto touch-game-layer shrink-0">
          {/* ADAGA (Top-Left of arc) */}
          <button
            type="button"
            aria-label="Lançar Adaga de Sangue"
            onPointerDown={(e) => handleActionPointerDown(e, 'dart')}
            className={`absolute left-1 top-3 w-[56px] h-[56px] rounded-full border-2 flex flex-col items-center justify-center shadow-xl active:scale-95 transition-transform cursor-pointer ${
              hud.dartReady
                ? 'bg-[#2A1A1A]/95 border-[#C89B3C] text-[#F5D68B]'
                : 'bg-[#191111]/85 border-[#3E2E2E] text-[#7A6361]'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span className="text-[9px] font-mono-tabular font-bold mt-0.5">ADAGA</span>
          </button>

          {/* ESQUIVAR (Top-Right of arc) */}
          <button
            type="button"
            aria-label="Esquivar Passo Sombrio"
            onPointerDown={(e) => handleActionPointerDown(e, 'dash')}
            className={`absolute right-2 top-0 w-[60px] h-[60px] rounded-full border-2 flex flex-col items-center justify-center shadow-xl active:scale-95 transition-transform cursor-pointer ${
              hud.dashReady
                ? 'bg-[#1D252C]/95 border-[#72C8DF]/80 text-[#FFF8F7]'
                : 'bg-[#191111]/85 border-[#3E2E2E] text-[#7A6361]'
            }`}
          >
            <Wind className="w-4 h-4 text-[#72C8DF]" />
            <span className="text-[9px] font-mono-tabular font-bold mt-0.5">ESQUIVA</span>
          </button>

          {/* 2. LAMBER (Lower-Left primary thumb button) */}
          <button
            type="button"
            aria-label="Lamber Ferida"
            onPointerDown={(e) => handleActionPointerDown(e, 'lick')}
            className={`absolute left-0 bottom-3 w-[76px] h-[76px] rounded-full border-2 flex flex-col items-center justify-center shadow-2xl active:scale-95 transition-transform cursor-pointer ${
              hud.hasNearbyWounded
                ? 'bg-[#005871] border-[#9EE6FA] text-[#FFF8F7] animate-pulse-subtle'
                : hud.lickReady
                  ? 'bg-[#003F52]/95 border-[#72C8DF] text-[#FFF8F7]'
                  : 'bg-[#1C1414]/88 border-[#3E2E2E] text-[#8D706E]'
            }`}
          >
            <SealDropIcon className="w-6 h-6" />
            <span className="text-[10px] font-mono-tabular font-bold tracking-tight mt-0.5">
              LAMBER
            </span>
          </button>

          {/* 1. MORDER (Lower-Right primary thumb anchor) */}
          <button
            type="button"
            aria-label="Morder Alvo"
            onPointerDown={(e) => handleActionPointerDown(e, 'bite')}
            className={`absolute right-1 bottom-2 w-[82px] h-[82px] rounded-full border-2 flex flex-col items-center justify-center shadow-2xl active:scale-95 transition-transform cursor-pointer ${
              hud.hasNearbySilver
                ? 'bg-[#3D2224]/95 border-[#DCE6EE]/70 text-[#DCE6EE]'
                : hud.biteReady
                  ? 'bg-[#8A0819] border-[#FF9F9A] text-[#FFF8F7]'
                  : 'bg-[#2A1D1D]/90 border-[#4A3837] text-[#8D706E]'
            }`}
          >
            <FangIcon className="w-6 h-6" />
            <span className="text-[11px] font-mono-tabular font-bold tracking-tight mt-0.5">
              {hud.hasNearbySilver ? 'PRATA!' : 'MORDER'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
