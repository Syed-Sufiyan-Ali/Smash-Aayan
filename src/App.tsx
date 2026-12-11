import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { GameHud, type TouchControlKey } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/GameModals';
import { TitleOverlay } from './components/TitleOverlay';
import { audio } from './game/audio';
import { DIFFICULTIES, getRankForStage } from './game/constants';
import { SoakerBrosEngine } from './game/engine';
import type { DifficultyId, HudSnapshot } from './game/types';

const INITIAL_RANK = getRankForStage(0, 1);

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE',
  score: 0,
  bestScore: 0,
  isNewBest: false,
  stage: 1,
  stageName: 'Front Quad',
  lives: DIFFICULTIES.classic.startLives,
  maxLives: 4,
  speedBoost: 0,
  powerBoost: 0,
  rangeBoost: 0,
  isTouchDevice: false,
  bannerTitle: null,
  bannerSub: null,
  lastStats: {
    score: 0,
    bestScore: 0,
    isNewBest: false,
    stage: 1,
    kos: 0,
    bestStrike: 0,
    rankTitle: INITIAL_RANK.title,
    rankNote: INITIAL_RANK.note,
  },
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SoakerBrosEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [difficulty, setDifficulty] = useState<DifficultyId>('classic');
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => audio.isSfxEnabled());
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => audio.isVoiceEnabled());
  const [touchPadOverride, setTouchPadOverride] = useState<boolean | null>(() => {
    try {
      const saved = localStorage.getItem('waitamin_touch_pad_v1');
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      // Ignore storage access errors
    }
    return null;
  });

  const showTouchControls = touchPadOverride !== null ? touchPadOverride : hud.isTouchDevice;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new SoakerBrosEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setTouchControlsVisible(showTouchControls);
  }, [showTouchControls]);

  const handleSelectDifficulty = useCallback((id: DifficultyId) => {
    setDifficulty(id);
    engineRef.current?.setDifficulty(id);
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const handlePauseToggle = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleReturnToTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleToggleSfx = useCallback(() => {
    setSfxEnabled(audio.toggleSfx());
  }, []);

  const handleToggleVoice = useCallback(() => {
    setVoiceEnabled(audio.toggleVoice());
  }, []);

  const handleToggleTouchControls = useCallback(() => {
    audio.playClick();
    setTouchPadOverride((prev) => {
      const current = prev !== null ? prev : hud.isTouchDevice;
      const next = !current;
      try {
        localStorage.setItem('waitamin_touch_pad_v1', next ? '1' : '0');
      } catch {
        // Ignore
      }
      return next;
    });
  }, [hud.isTouchDevice]);

  const handleTouchControl = useCallback((control: TouchControlKey, pressed: boolean) => {
    engineRef.current?.setTouchControl(control, pressed);
  }, []);

  const handleTouchDrop = useCallback(() => {
    engineRef.current?.triggerTouchDrop();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code !== 'Enter' && e.code !== 'Space') return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'BUTTON' || activeTag === 'A') return;
      if (hud.phase === 'TITLE' || hud.phase === 'GAME_OVER') {
        e.preventDefault();
        engineRef.current?.startGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#7EC8F2]">
      <div className="absolute inset-0">
        <canvas ref={canvasRef} className="block h-full w-full cursor-pointer touch-none" />
      </div>

      {hud.phase !== 'TITLE' && (
        <GameHud
          hud={hud}
          sfxEnabled={sfxEnabled}
          voiceEnabled={voiceEnabled}
          showTouchControls={showTouchControls}
          onPause={handlePauseToggle}
          onToggleSfx={handleToggleSfx}
          onToggleVoice={handleToggleVoice}
          onToggleTouchControls={handleToggleTouchControls}
          onTouchControl={handleTouchControl}
          onTouchDrop={handleTouchDrop}
        />
      )}

      <AnimatePresence>
        {hud.phase === 'TITLE' && (
          <TitleOverlay
            difficulty={difficulty}
            bestScore={hud.bestScore}
            sfxEnabled={sfxEnabled}
            voiceEnabled={voiceEnabled}
            onSelectDifficulty={handleSelectDifficulty}
            onStart={handleStart}
            onToggleSfx={handleToggleSfx}
            onToggleVoice={handleToggleVoice}
          />
        )}

        {hud.phase === 'PAUSED' && (
          <PauseModal
            onResume={handlePauseToggle}
            onRestart={handleStart}
            onTitle={handleReturnToTitle}
          />
        )}

        {hud.phase === 'GAME_OVER' && (
          <GameOverModal
            stats={hud.lastStats}
            difficulty={difficulty}
            onPlayAgain={handleStart}
            onTitle={handleReturnToTitle}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
