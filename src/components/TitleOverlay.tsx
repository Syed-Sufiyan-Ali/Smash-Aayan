import { useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import { MessageSquare, MessageSquareOff, Volume2, VolumeX } from 'lucide-react';
import { audio } from '../game/audio';
import { DIFFICULTY_LIST, HERO_PHOTO_URL, TITLE_BOOP_LINES } from '../game/constants';
import type { DifficultyId } from '../game/types';

interface TitleOverlayProps {
  difficulty: DifficultyId;
  bestScore: number;
  sfxEnabled: boolean;
  voiceEnabled: boolean;
  onSelectDifficulty: (id: DifficultyId) => void;
  onStart: () => void;
  onToggleSfx: () => void;
  onToggleVoice: () => void;
}

export function TitleOverlay({
  difficulty,
  bestScore,
  sfxEnabled,
  voiceEnabled,
  onSelectDifficulty,
  onStart,
  onToggleSfx,
  onToggleVoice,
}: TitleOverlayProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [boopCount, setBoopCount] = useState(0);
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);

  // Cursor-tracking 3D spring tilt for the interactive face medallion
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rotateY = useSpring(useTransform(rawX, [-1, 1], [-14, 14]), {
    stiffness: 260,
    damping: 18,
  });
  const rotateX = useSpring(useTransform(rawY, [-1, 1], [12, -12]), {
    stiffness: 260,
    damping: 18,
  });
  const glintX = useSpring(useTransform(rawX, [-1, 1], [-46, 46]), {
    stiffness: 220,
    damping: 22,
  });

  // Subtle magnetic pull on the primary Start CTA
  const btnX = useMotionValue(0);
  const btnY = useMotionValue(0);
  const smoothBtnX = useSpring(btnX, { stiffness: 320, damping: 20 });
  const smoothBtnY = useSpring(btnY, { stiffness: 320, damping: 20 });

  const handleViewportMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    rawX.set(nx);
    rawY.set(ny);
  };

  const handleViewportLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  const handleBoopHero = () => {
    audio.unlock();
    const nextIdx = boopCount % TITLE_BOOP_LINES.length;
    const line = TITLE_BOOP_LINES[nextIdx];
    setBoopCount((c) => c + 1);
    setBubbleText(line);
    audio.playPop(boopCount % 8);
    audio.speak(line, { pitch: 1.06 + (boopCount % 3) * 0.08, rate: 1.22, force: true });

    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
    }
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubbleText(null);
    }, 1450);
  };

  const handleMagneticMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    btnX.set(dx * 0.14);
    btnY.set(dy * 0.18);
  };

  const handleMagneticLeave = () => {
    btnX.set(0);
    btnY.set(0);
  };

  const activeDiffLabel =
    DIFFICULTY_LIST.find((d) => d.id === difficulty)?.label ?? 'Classic';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.18 } }}
      onPointerMove={handleViewportMove}
      onPointerLeave={handleViewportLeave}
      className="fixed inset-0 z-20 flex flex-col items-center justify-between px-4 pb-6 pt-3 select-none"
    >
      {/* Top-right compact audio toggles aligned inside the sunny footpath band */}
      <div className="flex w-full max-w-6xl items-center justify-end gap-2">
        <button
          type="button"
          onClick={onToggleVoice}
          aria-label={voiceEnabled ? 'Mute voice catchphrases' : 'Enable voice catchphrases'}
          title={voiceEnabled ? 'Voice lines on' : 'Voice lines off'}
          className={`arcade-icon-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg ${
            voiceEnabled ? 'bg-[#FFFDF5] text-[#1A1D1A]' : 'bg-[#D7D2C1] text-[#5B5A52]'
          }`}
        >
          {voiceEnabled ? <MessageSquare className="h-4.5 w-4.5" /> : <MessageSquareOff className="h-4.5 w-4.5" />}
        </button>
        <button
          type="button"
          onClick={onToggleSfx}
          aria-label={sfxEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          title={sfxEnabled ? 'Sound effects on' : 'Sound effects off'}
          className={`arcade-icon-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg ${
            sfxEnabled ? 'bg-[#FFFDF5] text-[#1A1D1A]' : 'bg-[#D7D2C1] text-[#5B5A52]'
          }`}
        >
          {sfxEnabled ? <Volume2 className="h-4.5 w-4.5" /> : <VolumeX className="h-4.5 w-4.5" />}
        </button>
      </div>

      {/* Centered focal lockup with generous breathing room over live lawn */}
      <div className="flex flex-col items-center justify-center text-center [perspective:900px]">
        {/* Interactive spring-tilting vinyl face sticker */}
        <motion.div
          initial={{ scale: 0.65, y: 24, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 18, delay: 0.04 }}
          className="relative mb-3"
        >
          <AnimatePresence mode="wait">
            {bubbleText && (
              <motion.div
                key={`${bubbleText}-${boopCount}`}
                initial={{ opacity: 0, scale: 0.6, y: 12, rotate: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0, rotate: boopCount % 2 === 0 ? -3 : 3 }}
                exit={{ opacity: 0, scale: 0.85, y: -8, transition: { duration: 0.14 } }}
                transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                className="pointer-events-none absolute -top-13 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-xl border-[3px] border-[#1A1D1A] bg-[#FFFDF5] px-3.5 py-1.5 font-display text-base font-extrabold text-[#1A1D1A] shadow-[0_4px_0_#1A1D1A]"
              >
                {bubbleText}
                <span
                  aria-hidden="true"
                  className="absolute -bottom-2 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-r-[3px] border-b-[3px] border-[#1A1D1A] bg-[#FFFDF5]"
                />
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            type="button"
            onClick={handleBoopHero}
            style={{ rotateX, rotateY }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scaleX: 1.14, scaleY: 0.86 }}
            transition={{ type: 'spring', stiffness: 480, damping: 18 }}
            aria-label="Tap hero face for a sound check"
            className="group relative h-36 w-36 cursor-pointer rounded-full border-4 border-[#1A1D1A] bg-[#FFFDF5] p-2 shadow-[0_8px_0_#1A1D1A,0_18px_36px_rgba(18,26,10,0.4)] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#FFFDF5] sm:h-44 sm:w-44"
          >
            <div className="relative h-full w-full overflow-hidden rounded-full border-[3px] border-[#1A1D1A] bg-[#668937]">
              {!imgFailed ? (
                <img
                  src={HERO_PHOTO_URL}
                  alt="Smiling player in sunglasses raising both hands on sunny campus grass"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onError={() => setImgFailed(true)}
                  className="pointer-events-none absolute -top-[40%] -left-[90%] w-[245%] max-w-none origin-[57%_27.5%] -rotate-[10deg] contrast-[1.06] saturate-[1.1]"
                />
              ) : (
                <svg viewBox="0 0 120 120" className="h-full w-full bg-[#F6C422]" aria-hidden="true">
                  <circle cx="60" cy="64" r="38" fill="#C98A5B" stroke="#1A1D1A" strokeWidth="4" />
                  <rect x="27" y="47" width="28" height="17" rx="4" fill="#1A1D1A" />
                  <rect x="65" y="47" width="28" height="17" rx="4" fill="#1A1D1A" />
                  <rect x="55" y="53" width="10" height="4" fill="#1A1D1A" />
                  <path d="M46 78 Q60 90 74 78" fill="none" stroke="#1A1D1A" strokeWidth="4.5" strokeLinecap="round" />
                </svg>
              )}
              {/* Reactive glossy shine sliding across shades with pointer */}
              <motion.span
                aria-hidden="true"
                style={{ x: glintX }}
                className="pointer-events-none absolute -inset-y-6 left-1/3 w-10 rotate-[24deg] bg-white/25"
              />
            </div>
          </motion.button>
          <p className="hud-sub-shadow mt-2 text-xs font-semibold text-[#FFFDF5]">
            Tap face for a sound check
          </p>
        </motion.div>

        {/* Bespoke inline SVG arcade title lockup */}
        <motion.div
          initial={{ scale: 0.86, y: 18, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.11 }}
          className="w-full max-w-[490px] px-2"
        >
          <h1 className="sr-only">Wait A Min!</h1>
          <svg
            viewBox="0 0 560 116"
            className="h-auto w-full overflow-visible drop-shadow-[0_10px_18px_rgba(17,26,10,0.34)]"
            role="img"
            aria-label="Wait A Min!"
          >
            <g transform="rotate(-2.2 280 58)">
              {/* Hard extruded ink backdrop */}
              <text
                x="280"
                y="88"
                textAnchor="middle"
                fontFamily="'Bricolage Grotesque', system-ui, sans-serif"
                fontWeight="800"
                fontSize="82"
                letterSpacing="-2.5"
                fill="#1A1D1A"
                stroke="#1A1D1A"
                strokeWidth="18"
                strokeLinejoin="round"
                transform="translate(0 8)"
              >
                WAIT A MIN!
              </text>
              {/* Main stroke + sunny curb yellow fill */}
              <text
                x="280"
                y="88"
                textAnchor="middle"
                fontFamily="'Bricolage Grotesque', system-ui, sans-serif"
                fontWeight="800"
                fontSize="82"
                letterSpacing="-2.5"
                fill="#F6C422"
                stroke="#1A1D1A"
                strokeWidth="16"
                strokeLinejoin="round"
                paintOrder="stroke fill"
              >
                WAIT A MIN
                <tspan fill="#F05A28">!</tspan>
              </text>
              {/* Crisp upper shine stroke */}
              <text
                x="280"
                y="84"
                textAnchor="middle"
                fontFamily="'Bricolage Grotesque', system-ui, sans-serif"
                fontWeight="800"
                fontSize="82"
                letterSpacing="-2.5"
                fill="none"
                stroke="#FFFDF5"
                strokeWidth="2.4"
                opacity="0.72"
              >
                WAIT A MIN!
              </text>
            </g>
          </svg>
        </motion.div>

        {/* Functional 3-mode difficulty selector */}
        <motion.div
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 310, damping: 24, delay: 0.19 }}
          role="group"
          aria-label="Game speed"
          className="mt-3 inline-flex items-center gap-1 rounded-xl border-[3px] border-[#1A1D1A] bg-[#FFFDF5] p-1 shadow-[0_4px_0_#1A1D1A]"
        >
          {DIFFICULTY_LIST.map((preset) => {
            const active = preset.id === difficulty;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  audio.playClick();
                  onSelectDifficulty(preset.id);
                }}
                aria-pressed={active}
                className={`cursor-pointer whitespace-nowrap shrink-0 rounded-lg px-4 py-1.5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1A1D1A] ${
                  active
                    ? 'bg-[#1A1D1A] text-[#F6C422]'
                    : 'text-[#1A1D1A] hover:bg-[#EFEAD9]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </motion.div>

        {/* Single primary Start CTA with gentle magnetic attraction */}
        <motion.div
          initial={{ scale: 0.9, y: 16, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 20, delay: 0.25 }}
          className="mt-5"
        >
          <motion.button
            type="button"
            style={{ x: smoothBtnX, y: smoothBtnY }}
            onPointerMove={handleMagneticMove}
            onPointerLeave={handleMagneticLeave}
            onClick={onStart}
            className="arcade-btn cursor-pointer whitespace-nowrap shrink-0 rounded-2xl bg-[#F05A28] px-11 py-4 font-display text-2xl font-extrabold tracking-tight text-[#FFFDF5] hover:bg-[#F5693A]"
          >
            Start Game
          </motion.button>
        </motion.div>

        {/* Quiet unboxed best score readout */}
        {bestScore > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.32 }}
            className="hud-sub-shadow mt-3 flex items-center gap-2 text-sm font-bold text-[#FFFDF5]"
          >
            <span>Best</span>
            <span className="font-mono-num text-[#F6C422]">{bestScore.toLocaleString()}</span>
            <span aria-hidden="true">·</span>
            <span>{activeDiffLabel}</span>
          </motion.div>
        )}
      </div>

      {/* Single flat control-hint line at footer edge */}
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.34, duration: 0.24 }}
        className="hud-sub-shadow max-w-full text-center text-xs font-semibold text-[#FFFDF5]/95 sm:text-sm"
      >
        A/D Move · W/Space Jump · Click/J Water Gun · Push to Kick Bubbles · Esc Pause
      </motion.p>
    </motion.div>
  );
}
