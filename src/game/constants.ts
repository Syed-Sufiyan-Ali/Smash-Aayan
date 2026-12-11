import type { DifficultyConfig, DifficultyId } from './types';

export const HERO_PHOTO_URL =
  '/assets/aistudio/WhatsApp_Image_2026-12-07_at_1.26.16_PM_8c0abf0c.jpeg';

/**
 * Calibrated normalized face crop from the attached 1200x1600 photo.
 */
export const FACE_CROP = {
  cx: 0.606,
  cy: 0.264,
  radiusX: 0.145,
  counterRotateRad: -0.31,
};

export const SHRUG_CROP = {
  cx: 0.562,
  cy: 0.278,
  radiusX: 0.235,
  counterRotateRad: -0.17,
};

/** Fixed virtual arcade stage dimensions for tight, deterministic platform jumps. */
export const STAGE_W = 960;
export const STAGE_H = 580;
export const WALL_W = 28;
export const FLOOR_Y = 540;
export const TOP_HUD_DESKTOP = 62;
export const TOP_HUD_MOBILE = 52;

export const GRAVITY = 1520;
export const MAX_FALL_SPEED = 760;
export const MAX_SOAK = 4;

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  chill: {
    id: 'chill',
    label: 'Chill',
    startLives: 4,
    enemySpeedScale: 0.84,
    thawDuration: 4.8,
    scoreFactor: 0.85,
  },
  classic: {
    id: 'classic',
    label: 'Classic',
    startLives: 3,
    enemySpeedScale: 1.0,
    thawDuration: 3.9,
    scoreFactor: 1.0,
  },
  chaos: {
    id: 'chaos',
    label: 'Chaos',
    startLives: 3,
    enemySpeedScale: 1.18,
    thawDuration: 3.1,
    scoreFactor: 1.3,
  },
};

export const DIFFICULTY_LIST: DifficultyConfig[] = [
  DIFFICULTIES.chill,
  DIFFICULTIES.classic,
  DIFFICULTIES.chaos,
];

export const FREEZE_LINES = ['Soaked!', 'Wrapped!', 'Bubble time!', 'Wait a min!', 'Trapped!'];

export const KICK_LINES = ['See ya!', 'Send it!', 'Boom!', 'Roll out!', 'Later bro!'];

export const STRIKE_LINES = ['Strike!', 'Sheesh!', 'Too smooth!', 'Clean sweep!', 'Main character!'];

export const WIPEOUT_LINES = ['Absolute cinema!', 'All soaked!', 'Too easy!', 'Lawn cleared!'];

export const HURT_LINES = ['Hey!', 'Watch the shades!', 'Oof!', 'Not cool!'];

export const TITLE_BOOP_LINES = [
  'Wait a min!',
  'Water gun loaded!',
  'Ready to soak!',
  'Watch the shades!',
  'Snow Bros mode!',
  'Bubble strike!',
];

export function getRankForStage(score: number, stage: number): { title: string; note: string } {
  if (stage >= 6 || score >= 20000) {
    return {
      title: 'Absolute Cinema',
      note: 'Full courtyard soaked and the Mega Bell couldn’t stop the splash.',
    };
  }
  if (stage >= 4 || score >= 11000) {
    return {
      title: 'Hydro Legend',
      note: 'Crisp bubble bowling chains all the way down the terrace.',
    };
  }
  if (stage >= 3 || score >= 5500) {
    return {
      title: 'Soaker Boss',
      note: 'Great platform hops and clean multi-KO kicks.',
    };
  }
  if (stage >= 2 || score >= 2000) {
    return {
      title: 'Bubble Rookie',
      note: 'Kick one giant bubble across a whole floor for massive points.',
    };
  }
  return {
    title: 'Splash Warmup',
    note: 'Fill enemies with 4 squirts, then walk in or fire to kick the ball!',
  };
}

export const PALETTE = {
  skyTop: '#7EC8F2',
  skyMid: '#B8E5FA',
  skyHorizon: '#F4F4D8',
  wallBrick: '#D9CBB0',
  wallBrickShade: '#C4B394',
  grassTop: '#7DB544',
  grassHighlight: '#A3D962',
  grassDark: '#4D7B23',
  curbYellow: '#F6C422',
  curbYellowShade: '#D7A312',
  curbBlack: '#222521',
  waterCore: '#38BDF8',
  waterLight: '#E0F7FF',
  waterDeep: '#0284C7',
  ink: '#1A1D1A',
  cream: '#FFFDF5',
  orange: '#F05A28',
  gold: '#F6C422',
  crimson: '#E13D3D',
  sneakerBlue: '#2563EB',
  emerald: '#16A34A',
};
