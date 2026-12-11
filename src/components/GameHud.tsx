import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Droplets,
  Gamepad2,
  MessageSquare,
  MessageSquareOff,
  Pause,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { HudSnapshot } from '../game/types';

export type TouchControlKey = 'left' | 'right' | 'fire' | 'jump';

interface GameHudProps {
  hud: HudSnapshot;
  sfxEnabled: boolean;
  voiceEnabled: boolean;
  showTouchControls: boolean;
  onPause: () => void;
  onToggleSfx: () => void;
  onToggleVoice: () => void;
  onToggleTouchControls: () => void;
  onTouchControl: (control: TouchControlKey, pressed: boolean) => void;
  onTouchDrop: () => void;
}

function TouchArcadePad({
  onTouchControl,
  onTouchDrop,
}: {
  onTouchControl: (control: TouchControlKey, pressed: boolean) => void;
  onTouchDrop: () => void;
}) {
  const [activeDir, setActiveDir] = useState<'left' | 'right' | null>(null);
  const [firePressed, setFirePressed] = useState(false);
  const [jumpPressed, setJumpPressed] = useState(false);
  const [dropPressed, setDropPressed] = useState(false);

  const dpadRef = useRef<HTMLDivElement | null>(null);
  const dpadPointerId = useRef<number | null>(null);
  const firePointerId = useRef<number | null>(null);
  const jumpPointerId = useRef<number | null>(null);
  const dropTimerRef = useRef<number | null>(null);

  const applyDir = (next: 'left' | 'right' | null) => {
    setActiveDir(next);
    onTouchControl('left', next === 'left');
    onTouchControl('right', next === 'right');
  };

  const dirFromClientX = (clientX: number): 'left' | 'right' => {
    const rect = dpadRef.current?.getBoundingClientRect();
    if (!rect) return 'right';
    return clientX < rect.left + rect.width * 0.5 ? 'left' : 'right';
  };

  useEffect(() => {
    return () => {
      onTouchControl('left', false);
      onTouchControl('right', false);
      onTouchControl('fire', false);
      onTouchControl('jump', false);
      if (dropTimerRef.current !== null) {
        window.clearTimeout(dropTimerRef.current);
      }
    };
  }, [onTouchControl]);

  const handleDpadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    dpadPointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events without active capture
    }
    applyDir(dirFromClientX(e.clientX));
  };

  const handleDpadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dpadPointerId.current !== e.pointerId) return;
    e.preventDefault();
    applyDir(dirFromClientX(e.clientX));
  };

  const handleDpadUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dpadPointerId.current !== e.pointerId) return;
    dpadPointerId.current = null;
    applyDir(null);
  };

  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    firePointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    setFirePressed(true);
    onTouchControl('fire', true);
  };

  const handleFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== e.pointerId) return;
    firePointerId.current = null;
    setFirePressed(false);
    onTouchControl('fire', false);
  };

  const handleJumpDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    jumpPointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    setJumpPressed(true);
    onTouchControl('jump', true);
  };

  const handleJumpUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (jumpPointerId.current !== e.pointerId) return;
    jumpPointerId.current = null;
    setJumpPressed(false);
    onTouchControl('jump', false);
  };

  const handleDropDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setDropPressed(true);
    onTouchDrop();
    if (dropTimerRef.current !== null) {
      window.clearTimeout(dropTimerRef.current);
    }
    dropTimerRef.current = window.setTimeout(() => setDropPressed(false), 160);
  };

  const preventMenu = (e: React.MouseEvent) => e.preventDefault();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 16, transition: { duration: 0.14 } }}
      transition={{ type: 'spring', stiffness: 420, damping: 26 }}
      onContextMenu={preventMenu}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3.5 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-2 select-none touch-none sm:px-6 sm:pb-5"
    >
      {/* Left thumb slide rocker: smoothly swipe between Left and Right without lifting */}
      <div
        ref={dpadRef}
        onPointerDown={handleDpadDown}
        onPointerMove={handleDpadMove}
        onPointerUp={handleDpadUp}
        onPointerCancel={handleDpadUp}
        onLostPointerCapture={handleDpadUp}
        className="pointer-events-auto flex items-center gap-2.5 touch-none sm:gap-3.5"
      >
        <button
          type="button"
          tabIndex={-1}
          aria-label="Move left"
          className={`flex h-15 w-15 cursor-pointer items-center justify-center rounded-2xl border-[3px] border-[#1A1D1A] transition-transform duration-75 sm:h-16 sm:w-16 ${
            activeDir === 'left'
              ? 'translate-y-[4px] scale-95 bg-[#F6C422] text-[#1A1D1A] shadow-[0_1px_0_#1A1D1A]'
              : 'bg-[#FFFDF5]/92 text-[#1A1D1A] shadow-[0_5px_0_#1A1D1A]'
          }`}
        >
          <ArrowLeft className="h-7 w-7 stroke-[2.8]" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Move right"
          className={`flex h-15 w-15 cursor-pointer items-center justify-center rounded-2xl border-[3px] border-[#1A1D1A] transition-transform duration-75 sm:h-16 sm:w-16 ${
            activeDir === 'right'
              ? 'translate-y-[4px] scale-95 bg-[#F6C422] text-[#1A1D1A] shadow-[0_1px_0_#1A1D1A]'
              : 'bg-[#FFFDF5]/92 text-[#1A1D1A] shadow-[0_5px_0_#1A1D1A]'
          }`}
        >
          <ArrowRight className="h-7 w-7 stroke-[2.8]" />
        </button>
      </div>

      {/* Right thumb arcade action cluster: Drop tucked cleanly above Spray, Jump staggered slightly higher */}
      <div className="pointer-events-auto flex items-end gap-2.5 touch-none sm:gap-3.5">
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Drop down through ledge"
            onPointerDown={handleDropDown}
            onContextMenu={preventMenu}
            className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-[3px] border-[#1A1D1A] transition-transform duration-75 sm:h-12 sm:w-12 ${
              dropPressed
                ? 'translate-y-[3px] scale-92 bg-[#E6DFC8] text-[#1A1D1A] shadow-[0_1px_0_#1A1D1A]'
                : 'bg-[#FFFDF5]/90 text-[#1A1D1A] shadow-[0_4px_0_#1A1D1A]'
            }`}
          >
            <ArrowDown className="h-5 w-5 stroke-[2.8]" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Spray water gun or kick bubble"
            onPointerDown={handleFireDown}
            onPointerUp={handleFireUp}
            onPointerCancel={handleFireUp}
            onLostPointerCapture={handleFireUp}
            onContextMenu={preventMenu}
            className={`flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-full border-[3px] border-[#1A1D1A] transition-transform duration-75 sm:h-[70px] sm:w-[70px] ${
              firePressed
                ? 'translate-y-[4px] scale-94 bg-[#0EA5E9] text-[#FFFDF5] shadow-[0_1px_0_#1A1D1A]'
                : 'bg-[#38BDF8] text-[#1A1D1A] shadow-[0_5px_0_#1A1D1A]'
            }`}
          >
            <Droplets className="h-6 w-6 stroke-[2.6]" />
            <span className="mt-0.5 text-[10px] font-extrabold tracking-tight uppercase leading-none">
              Spray
            </span>
          </button>
        </div>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Jump"
          onPointerDown={handleJumpDown}
          onPointerUp={handleJumpUp}
          onPointerCancel={handleJumpUp}
          onLostPointerCapture={handleJumpUp}
          onContextMenu={preventMenu}
          className={`mb-2 flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-full border-[3px] border-[#1A1D1A] transition-transform duration-75 sm:h-[70px] sm:w-[70px] ${
            jumpPressed
              ? 'translate-y-[4px] scale-94 bg-[#E5A910] text-[#1A1D1A] shadow-[0_1px_0_#1A1D1A]'
              : 'bg-[#F6C422] text-[#1A1D1A] shadow-[0_5px_0_#1A1D1A]'
          }`}
        >
          <ArrowUp className="h-6 w-6 stroke-[2.8]" />
          <span className="mt-0.5 text-[10px] font-extrabold tracking-tight uppercase leading-none">
            Jump
          </span>
        </button>
      </div>
    </motion.div>
  );
}

export function GameHud({
  hud,
  sfxEnabled,
  voiceEnabled,
  showTouchControls,
  onPause,
  onToggleSfx,
  onToggleVoice,
  onToggleTouchControls,
  onTouchControl,
  onTouchDrop,
}: GameHudProps) {
  const boosts = [
    hud.speedBoost > 0 ? `SPD +${hud.speedBoost}` : null,
    hud.powerBoost > 0 ? `PWR +${hud.powerBoost}` : null,
    hud.rangeBoost > 0 ? `RNG +${hud.rangeBoost}` : null,
  ].filter(Boolean);

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex h-[52px] items-center justify-between px-3 select-none sm:h-[62px] sm:px-6">
        {/* Left: Lives hearts + active upgrade readouts as quiet unboxed text */}
        <div className="flex items-center gap-3 sm:gap-4">
          <div
            className="flex items-center gap-1"
            aria-label={`Lives: ${hud.lives} of ${hud.maxLives}`}
          >
            {Array.from({ length: hud.maxLives }).map((_, idx) => {
              const filled = idx < hud.lives;
              return (
                <svg
                  key={idx}
                  viewBox="0 0 24 24"
                  className={`h-5 w-5 transition-transform duration-150 sm:h-6 sm:w-6 ${
                    filled ? 'scale-100' : 'scale-90 opacity-40'
                  }`}
                  aria-hidden="true"
                >
                  <path
                    d="M12 20.6 4.1 12.9a4.8 4.8 0 0 1 0-6.9 4.9 4.9 0 0 1 6.9 0L12 7l1-1a4.9 4.9 0 0 1 6.9 0 4.8 4.8 0 0 1 0 6.9L12 20.6Z"
                    fill={filled ? '#E13D3D' : '#C9C1A6'}
                    stroke="#1A1D1A"
                    strokeWidth="2.3"
                    strokeLinejoin="round"
                  />
                </svg>
              );
            })}
          </div>

          {boosts.length > 0 && (
            <span className="hidden font-mono-num text-xs font-bold whitespace-nowrap text-[#0369A1] md:inline">
              {boosts.join(' · ')}
            </span>
          )}
        </div>

        {/* Center: Score + Stage readout */}
        <div className="flex items-baseline gap-2 sm:gap-3.5">
          <span className="font-mono-num text-xl font-bold leading-none text-[#1A1D1A] sm:text-3xl">
            {hud.score.toLocaleString()}
          </span>
          <span className="text-xs font-bold whitespace-nowrap text-[#4B493F] sm:text-sm">
            Stage {hud.stage}
            <span className="hidden md:inline"> · {hud.stageName}</span>
          </span>
        </div>

        {/* Right: On-screen pad, Audio & Pause controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onToggleTouchControls}
            aria-label={showTouchControls ? 'Hide on-screen buttons' : 'Show on-screen buttons'}
            aria-pressed={showTouchControls}
            title={showTouchControls ? 'On-screen controls on' : 'On-screen controls off'}
            className={`arcade-icon-btn flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg sm:h-10 sm:w-10 ${
              showTouchControls ? 'bg-[#38BDF8] text-[#1A1D1A]' : 'bg-[#FFFDF5] text-[#1A1D1A]'
            }`}
          >
            <Gamepad2 className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={onToggleVoice}
            aria-label={voiceEnabled ? 'Mute voice catchphrases' : 'Enable voice catchphrases'}
            title={voiceEnabled ? 'Voice lines on' : 'Voice lines off'}
            className={`arcade-icon-btn flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg sm:h-10 sm:w-10 ${
              voiceEnabled ? 'bg-[#FFFDF5] text-[#1A1D1A]' : 'bg-[#CFC9B6] text-[#5B5A52]'
            }`}
          >
            {voiceEnabled ? <MessageSquare className="h-4.5 w-4.5" /> : <MessageSquareOff className="h-4.5 w-4.5" />}
          </button>
          <button
            type="button"
            onClick={onToggleSfx}
            aria-label={sfxEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            title={sfxEnabled ? 'Sound effects on' : 'Sound effects off'}
            className={`arcade-icon-btn flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg sm:h-10 sm:w-10 ${
              sfxEnabled ? 'bg-[#FFFDF5] text-[#1A1D1A]' : 'bg-[#CFC9B6] text-[#5B5A52]'
            }`}
          >
            {sfxEnabled ? <Volume2 className="h-4.5 w-4.5" /> : <VolumeX className="h-4.5 w-4.5" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            title="Pause (Esc)"
            className="arcade-icon-btn flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[#F6C422] text-[#1A1D1A] sm:h-10 sm:w-10"
          >
            <Pause className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>

      {/* Transient Stage intro / Stage Clear banner */}
      <AnimatePresence>
        {hud.bannerTitle && hud.phase === 'PLAYING' && (
          <motion.div
            key={`${hud.bannerTitle}-${hud.bannerSub}`}
            initial={{ opacity: 0, y: -14, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.92, transition: { duration: 0.18 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            className="pointer-events-none fixed inset-x-0 top-[76px] z-10 flex flex-col items-center text-center select-none sm:top-[92px]"
          >
            <span className="hud-text-shadow font-display text-3xl font-extrabold tracking-tight text-[#F6C422] sm:text-4xl">
              {hud.bannerTitle}
            </span>
            {hud.bannerSub && (
              <span className="hud-text-shadow mt-0.5 text-sm font-bold text-[#FFFDF5] sm:text-base">
                {hud.bannerSub}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Responsive multi-touch arcade buttons */}
      <AnimatePresence>
        {showTouchControls && hud.phase === 'PLAYING' && (
          <TouchArcadePad onTouchControl={onTouchControl} onTouchDrop={onTouchDrop} />
        )}
      </AnimatePresence>
    </>
  );
}
