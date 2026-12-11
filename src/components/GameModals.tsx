import { useState } from 'react';
import { motion } from 'motion/react';
import { audio } from '../game/audio';
import { HERO_PHOTO_URL, WIPEOUT_LINES } from '../game/constants';
import type { DifficultyId, RunStats } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ onResume, onRestart, onTitle }: PauseModalProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.14 } }}
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#141D0C]/55 px-4 select-none"
    >
      <motion.div
        initial={{ scale: 0.88, y: 18, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.92, y: 10, opacity: 0, transition: { duration: 0.12 } }}
        transition={{ type: 'spring', stiffness: 380, damping: 24 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-heading"
        className="comic-card w-full max-w-sm rounded-2xl p-6 text-center"
      >
        <h2 id="pause-heading" className="font-display text-3xl font-extrabold tracking-tight text-[#1A1D1A]">
          Paused
        </h2>
        <p className="mt-1.5 text-sm text-[#4D4C44]">
          Refilling the water tank.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="arcade-btn w-full cursor-pointer whitespace-nowrap rounded-xl bg-[#F05A28] px-6 py-3 font-display text-lg font-extrabold text-[#FFFDF5] hover:bg-[#F5693A]"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="arcade-btn w-full cursor-pointer whitespace-nowrap rounded-xl bg-[#F6C422] px-6 py-2.5 font-display text-base font-extrabold text-[#1A1D1A] hover:bg-[#FAD046]"
          >
            Restart
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="arcade-btn w-full cursor-pointer whitespace-nowrap rounded-xl bg-[#EFEAD9] px-6 py-2.5 font-display text-base font-bold text-[#1A1D1A] hover:bg-[#E5DEC8]"
          >
            Back to Title
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

interface GameOverModalProps {
  stats: RunStats;
  difficulty: DifficultyId;
  onPlayAgain: () => void;
  onTitle: () => void;
}

export function GameOverModal({
  stats,
  difficulty,
  onPlayAgain,
  onTitle,
}: GameOverModalProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const handleStampTap = () => {
    const line = WIPEOUT_LINES[Math.floor(Math.random() * WIPEOUT_LINES.length)];
    audio.playStrike(4);
    audio.speak(line, { pitch: 1.14, rate: 1.24, force: true });
  };

  const statItems = [
    { label: 'Stage', value: String(stats.stage) },
    { label: 'Soaked', value: String(stats.kos) },
    { label: 'Best strike', value: stats.bestStrike > 0 ? `×${stats.bestStrike}` : '—' },
  ];

  const diffLabel = difficulty.charAt(0).toUpperCase() + difficulty.slice(1);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.14 } }}
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#141D0C]/58 px-4 select-none"
    >
      <motion.div
        initial={{ scale: 0.84, y: 24, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.92, y: 10, opacity: 0, transition: { duration: 0.12 } }}
        transition={{ type: 'spring', stiffness: 360, damping: 23 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-heading"
        className="comic-card w-full max-w-md rounded-2xl p-6 text-center sm:p-7"
      >
        <div className="flex flex-col items-center">
          <motion.button
            type="button"
            onClick={handleStampTap}
            whileHover={{ scale: 1.07, rotate: -4 }}
            whileTap={{ scaleX: 1.16, scaleY: 0.84 }}
            transition={{ type: 'spring', stiffness: 460, damping: 18 }}
            aria-label="Play a celebration line"
            className="h-20 w-20 cursor-pointer overflow-hidden rounded-full border-[3px] border-[#1A1D1A] bg-[#38BDF8] p-1 shadow-[0_4px_0_#1A1D1A]"
          >
            <div className="relative h-full w-full overflow-hidden rounded-full border-2 border-[#1A1D1A] bg-[#668937]">
              {!imgFailed ? (
                <img
                  src={HERO_PHOTO_URL}
                  alt="Player sunglasses portrait"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onError={() => setImgFailed(true)}
                  className="pointer-events-none absolute -top-[40%] -left-[90%] w-[245%] max-w-none origin-[57%_27.5%] -rotate-[10deg]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#F6C422] font-display text-xl font-extrabold text-[#1A1D1A]">
                  !
                </div>
              )}
            </div>
          </motion.button>

          <h2 id="gameover-heading" className="mt-3 font-display text-3xl font-extrabold tracking-tight text-[#1A1D1A] text-balance">
            {stats.rankTitle}
          </h2>
          <p className="mt-1 max-w-xs text-sm text-[#4D4C44]">
            {stats.rankNote}
          </p>
        </div>

        <motion.div
          initial={{ scale: 0.88, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 360, damping: 20, delay: 0.08 }}
          className="mt-5 border-y border-[#1A1D1A]/15 py-4"
        >
          <div className="font-mono-num text-5xl font-bold leading-none text-[#1A1D1A]">
            {stats.score.toLocaleString()}
          </div>
          <div className="mt-2 flex items-center justify-center gap-2 text-xs font-semibold text-[#55544B]">
            {stats.isNewBest ? (
              <span className="font-bold text-[#D94718]">New best</span>
            ) : (
              <span>Best {stats.bestScore.toLocaleString()}</span>
            )}
            <span aria-hidden="true">·</span>
            <span>{diffLabel}</span>
          </div>
        </motion.div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {statItems.map((item, idx) => (
            <motion.div
              key={item.label}
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 340, damping: 22, delay: 0.14 + idx * 0.05 }}
              className="flex flex-col items-center py-1"
            >
              <span className="font-mono-num text-2xl font-bold text-[#1A1D1A]">
                {item.value}
              </span>
              <span className="mt-0.5 text-xs text-[#55544B] whitespace-nowrap">
                {item.label}
              </span>
            </motion.div>
          ))}
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onTitle}
            className="arcade-btn flex-1 cursor-pointer whitespace-nowrap rounded-xl bg-[#EFEAD9] px-4 py-3 font-display text-base font-bold text-[#1A1D1A] hover:bg-[#E5DEC8]"
          >
            Title
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="arcade-btn flex-[2] cursor-pointer whitespace-nowrap rounded-xl bg-[#F05A28] px-6 py-3 font-display text-lg font-extrabold text-[#FFFDF5] hover:bg-[#F5693A]"
          >
            Play Again
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
