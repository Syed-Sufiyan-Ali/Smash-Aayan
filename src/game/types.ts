export type GamePhase = 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type DifficultyId = 'chill' | 'classic' | 'chaos';

export type EnemyKind = 'alarm' | 'quiz' | 'sneaker' | 'boss';

export type EnemyBubbleState = 'free' | 'bubbled' | 'rolling';

export type PickupKind = 'speed' | 'power' | 'range' | 'coin' | 'chai';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  startLives: number;
  enemySpeedScale: number;
  thawDuration: number;
  scoreFactor: number;
}

export interface PlatformRect {
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay: boolean;
}

export interface StageSpawn {
  kind: EnemyKind;
  x: number;
  y: number;
  facing: -1 | 1;
}

export interface StageDefinition {
  id: number;
  name: string;
  playerStart: { x: number; y: number };
  platforms: PlatformRect[];
  spawns: StageSpawn[];
}

export interface PlayerEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: -1 | 1;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dropThroughTimer: number;
  fireCooldown: number;
  fireRecoil: number;
  kickAnimTimer: number;
  pushTimer: number;
  pushTargetId: number | null;
  invulnTimer: number;
  hitFlash: number;
  walkPhase: number;
  squashX: number;
  squashY: number;
  lives: number;
  maxLives: number;
  speedBoost: number; // 0..2 stacks
  powerBoost: number; // 0..2 stacks
  rangeBoost: number; // 0..2 stacks
  shrugTimer: number;
}

export interface WaterShot {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  power: number;
  life: number;
  maxLife: number;
  wobble: number;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: -1 | 1;
  onGround: boolean;
  hp: number;
  maxHp: number;
  soak: number; // 0..4
  thawTimer: number;
  state: EnemyBubbleState;
  rollBounces: number;
  rollChain: number;
  rollSpin: number;
  aiTimer: number;
  windupTimer: number;
  hitFlash: number;
  wobblePhase: number;
  squashX: number;
  squashY: number;
  rideCooldown: number;
}

export interface PickupEntity {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  onGround: boolean;
  age: number;
  maxAge: number;
  bobPhase: number;
}

export interface SplashParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  size: number;
  rotation: number;
  vRot: number;
  life: number;
  maxLife: number;
  color: string;
  stroke: string;
  shape: 'drop' | 'bubble' | 'star' | 'puff';
}

export interface SpeechPop {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  tone: 'cream' | 'aqua' | 'gold' | 'alert';
  age: number;
  maxAge: number;
  tilt: number;
}

export interface RunStats {
  score: number;
  bestScore: number;
  isNewBest: boolean;
  stage: number;
  kos: number;
  bestStrike: number;
  rankTitle: string;
  rankNote: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  stage: number;
  stageName: string;
  lives: number;
  maxLives: number;
  speedBoost: number;
  powerBoost: number;
  rangeBoost: number;
  isTouchDevice: boolean;
  bannerTitle: string | null;
  bannerSub: string | null;
  lastStats: RunStats;
}
