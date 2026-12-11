import { audio } from './audio';
import {
  DIFFICULTIES,
  FACE_CROP,
  FLOOR_Y,
  FREEZE_LINES,
  GRAVITY,
  HERO_PHOTO_URL,
  HURT_LINES,
  KICK_LINES,
  MAX_FALL_SPEED,
  MAX_SOAK,
  PALETTE,
  SHRUG_CROP,
  STAGE_H,
  STAGE_W,
  STRIKE_LINES,
  TOP_HUD_DESKTOP,
  TOP_HUD_MOBILE,
  WALL_W,
  WIPEOUT_LINES,
  getRankForStage,
} from './constants';
import { bakeFaceSticker, renderGameFrame, type Cloud } from './renderer';
import { getStageForNumber } from './stages';
import type {
  DifficultyConfig,
  DifficultyId,
  EnemyEntity,
  EnemyKind,
  GamePhase,
  HudSnapshot,
  PickupEntity,
  PickupKind,
  PlatformRect,
  PlayerEntity,
  RunStats,
  SpeechPop,
  SplashParticle,
  StageDefinition,
  WaterShot,
} from './types';

const MAX_SHOTS = 48;
const MAX_PARTICLES = 170;
const BEST_SCORE_PREFIX = 'waitamin_soaker_best_v1_';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function pickRandom<T>(arr: readonly T[], exclude?: string): T {
  if (arr.length <= 1) return arr[0];
  let choice = arr[Math.floor(Math.random() * arr.length)];
  if (exclude && String(choice) === exclude) {
    choice = arr[(arr.indexOf(choice) + 1) % arr.length];
  }
  return choice;
}

function loadBest(diff: DifficultyId): number {
  try {
    const raw = localStorage.getItem(`${BEST_SCORE_PREFIX}${diff}`);
    const n = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function saveBest(diff: DifficultyId, score: number): void {
  try {
    localStorage.setItem(`${BEST_SCORE_PREFIX}${diff}`, String(score));
  } catch {
    // Ignore storage error
  }
}

export class SoakerBrosEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudChange: (snapshot: HudSnapshot) => void;

  private rafId = 0;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;
  private scale = 1;
  private offsetX = 0;
  private offsetY = TOP_HUD_DESKTOP;
  private isTouchDevice = false;
  private hasSeenTouch = false;
  private touchControlsVisible = false;

  private faceSticker: HTMLCanvasElement;
  private shrugSticker: HTMLCanvasElement;
  private photoImage: HTMLImageElement | null = null;

  private phase: GamePhase = 'TITLE';
  private difficultyId: DifficultyId = 'classic';
  private config: DifficultyConfig = DIFFICULTIES.classic;
  private stageNumber = 1;
  private stageDef: StageDefinition = getStageForNumber(1);
  private platforms: PlatformRect[] = this.stageDef.platforms;
  private stageClearTimer = 0;
  private bannerTitle: string | null = null;
  private bannerSub: string | null = null;
  private bannerTimer = 0;

  private score = 0;
  private bestScore = loadBest('classic');
  private isNewBest = false;
  private kos = 0;
  private bestStrike = 0;
  private lastSpoken = '';
  private lastStats: RunStats;
  private bossMinionTimer = 3.6;

  private player: PlayerEntity;
  private enemies: EnemyEntity[] = [];
  private shots: WaterShot[] = [];
  private pickups: PickupEntity[] = [];
  private particles: SplashParticle[] = [];
  private speeches: SpeechPop[] = [];
  private clouds: Cloud[];
  private nextId = 1;

  private hitstopTimer = 0;
  private shakeTrauma = 0;
  private flashAlpha = 0;
  private flashColor = '#FFFFFF';
  private lastHudPush = 0;

  private heldKeys = new Set<string>();
  private pointerFiring = false;
  private touchLeft = false;
  private touchRight = false;
  private touchFire = false;
  private touchJump = false;
  private fireJustPressed = false;
  private demoTimer = 0;
  private demoDir: -1 | 1 = 1;

  constructor(canvas: HTMLCanvasElement, onHudChange: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Could not initialize 2D context.');
    this.ctx = ctx;
    this.onHudChange = onHudChange;

    this.faceSticker = document.createElement('canvas');
    this.shrugSticker = document.createElement('canvas');
    this.player = this.createPlayer();

    for (let i = 0; i < MAX_SHOTS; i++) {
      this.shots.push({
        active: false,
        fromPlayer: true,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 10,
        power: 1,
        life: 0,
        maxLife: 0.4,
        wobble: 0,
      });
    }
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        gravity: 380,
        size: 6,
        rotation: 0,
        vRot: 0,
        life: 0,
        maxLife: 0.4,
        color: PALETTE.waterCore,
        stroke: PALETTE.ink,
        shape: 'drop',
      });
    }
    this.clouds = [
      { x: 110, y: 78, scale: 1.0, speed: 12 },
      { x: 430, y: 54, scale: 1.25, speed: 9 },
      { x: 780, y: 88, scale: 0.85, speed: 15 },
    ];

    this.lastStats = this.buildRunStats();
    this.detectTouch();
    this.rebakeStickers();
    this.loadPhoto();
    this.setupTitleDemo();
    this.resize();
    this.bindEvents();
    this.pushHud(true);

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private detectTouch(): void {
    if (typeof window === 'undefined') return;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const noHover = window.matchMedia?.('(hover: none)').matches ?? false;
    const touchPoints = (navigator.maxTouchPoints ?? 0) > 0;
    const narrowViewport = window.innerWidth < 900;
    this.isTouchDevice = this.hasSeenTouch || coarse || noHover || touchPoints || narrowViewport;
  }

  private createPlayer(): PlayerEntity {
    return {
      x: STAGE_W * 0.5,
      y: FLOOR_Y - 58,
      vx: 0,
      vy: 0,
      w: 36,
      h: 58,
      facing: 1,
      onGround: true,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      dropThroughTimer: 0,
      fireCooldown: 0,
      fireRecoil: 0,
      kickAnimTimer: 0,
      pushTimer: 0,
      pushTargetId: null,
      invulnTimer: 0,
      hitFlash: 0,
      walkPhase: 0,
      squashX: 1,
      squashY: 1,
      lives: this.config.startLives,
      maxLives: Math.max(4, this.config.startLives),
      speedBoost: 0,
      powerBoost: 0,
      rangeBoost: 0,
      shrugTimer: 0,
    };
  }

  private rebakeStickers(): void {
    bakeFaceSticker(this.faceSticker, 160, this.photoImage, FACE_CROP, PALETTE.cream, 7);
    bakeFaceSticker(this.shrugSticker, 192, this.photoImage, SHRUG_CROP, PALETTE.gold, 9);
  }

  private loadPhoto(): void {
    const img = new Image();
    img.onload = () => {
      this.photoImage = img;
      this.rebakeStickers();
    };
    img.onerror = () => {
      this.photoImage = null;
      this.rebakeStickers();
    };
    img.src = HERO_PHOTO_URL;
  }

  private setupTitleDemo(): void {
    this.stageDef = getStageForNumber(1);
    this.platforms = this.stageDef.platforms;
    this.player = this.createPlayer();
    this.player.x = 180;
    this.player.y = FLOOR_Y - this.player.h;
    this.enemies = [];
    this.pickups = [];
    this.speeches = [];
    for (const s of this.shots) s.active = false;
  }

  public setDifficulty(id: DifficultyId): void {
    this.difficultyId = id;
    this.config = DIFFICULTIES[id];
    this.bestScore = loadBest(id);
    this.pushHud(true);
  }

  public startGame(): void {
    audio.unlock();
    audio.playClick();
    audio.stopSpeech();

    this.config = DIFFICULTIES[this.difficultyId];
    this.bestScore = loadBest(this.difficultyId);
    this.phase = 'PLAYING';
    this.score = 0;
    this.isNewBest = false;
    this.kos = 0;
    this.bestStrike = 0;
    this.stageNumber = 1;
    this.hitstopTimer = 0;
    this.shakeTrauma = 0;
    this.flashAlpha = 0;
    this.clearInputs();

    this.player = this.createPlayer();
    this.loadStage(1, true);
    this.pushHud(true);
  }

  private loadStage(num: number, announce: boolean): void {
    this.stageNumber = num;
    this.stageDef = getStageForNumber(num);
    this.platforms = this.stageDef.platforms;
    this.stageClearTimer = 0;
    this.bossMinionTimer = 3.6;
    this.enemies = [];
    this.pickups = [];
    this.speeches = [];
    for (const s of this.shots) s.active = false;

    this.player.x = this.stageDef.playerStart.x - this.player.w * 0.5;
    this.player.y = this.stageDef.playerStart.y - this.player.h;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = true;
    this.player.invulnTimer = 1.3;
    this.player.shrugTimer = 0;
    this.player.facing = this.stageDef.playerStart.x > STAGE_W * 0.5 ? -1 : 1;

    for (const sp of this.stageDef.spawns) {
      this.spawnEnemy(sp.kind, sp.x, sp.y, sp.facing);
    }

    if (announce) {
      const loop = Math.floor((num - 1) / 5);
      this.showBanner(loop > 0 ? `Stage ${num} · Remix` : `Stage ${num}`, this.stageDef.name, 1.75);
      if (this.stageDef.spawns.some((s) => s.kind === 'boss')) {
        audio.speak('Boss time! Kick bubbles at the bell!', { force: true, pitch: 1.06 });
      }
    }
  }

  private spawnEnemy(kind: EnemyKind, footX: number, footY: number, facing: -1 | 1): void {
    const isBoss = kind === 'boss';
    const w = isBoss ? 86 : 40;
    const h = isBoss ? 86 : 42;
    const bossHp = 18 + Math.floor((this.stageNumber - 1) / 5) * 6;
    this.enemies.push({
      id: this.nextId++,
      kind,
      x: footX - w * 0.5,
      y: footY - h,
      vx: 0,
      vy: 0,
      w,
      h,
      facing,
      onGround: false,
      hp: isBoss ? bossHp : 1,
      maxHp: isBoss ? bossHp : 1,
      soak: 0,
      thawTimer: 0,
      state: 'free',
      rollBounces: 0,
      rollChain: 0,
      rollSpin: 0,
      aiTimer: 1.1 + Math.random() * 1.4,
      windupTimer: 0,
      hitFlash: 0,
      wobblePhase: Math.random() * Math.PI * 2,
      squashX: 1,
      squashY: 1,
      rideCooldown: 0,
    });
  }

  private showBanner(title: string, sub: string | null, duration: number): void {
    this.bannerTitle = title;
    this.bannerSub = sub;
    this.bannerTimer = duration;
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.clearInputs();
      audio.stopSpeech();
      audio.playClick();
      this.pushHud(true);
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTimestamp = performance.now();
      audio.playClick();
      this.pushHud(true);
    }
  }

  public returnToTitle(): void {
    audio.stopSpeech();
    audio.playClick();
    this.clearInputs();
    this.phase = 'TITLE';
    this.bannerTitle = null;
    this.bannerSub = null;
    this.setupTitleDemo();
    this.pushHud(true);
  }

  public setTouchControl(control: 'left' | 'right' | 'fire' | 'jump', pressed: boolean): void {
    if (pressed) audio.unlock();
    if (control === 'left') this.touchLeft = pressed;
    else if (control === 'right') this.touchRight = pressed;
    else if (control === 'jump') {
      if (pressed && !this.touchJump && this.phase === 'PLAYING') {
        this.player.jumpBufferTimer = 0.13;
      }
      this.touchJump = pressed;
    } else {
      if (pressed && !this.touchFire) this.fireJustPressed = true;
      this.touchFire = pressed;
    }
  }

  public triggerTouchDrop(): void {
    if (this.phase !== 'PLAYING') return;
    audio.unlock();
    if (this.player.onGround && this.player.y + this.player.h < FLOOR_Y - 4) {
      this.player.dropThroughTimer = 0.24;
      this.player.onGround = false;
      this.player.vy = 140;
      this.player.y += 4;
    }
  }

  public setTouchControlsVisible(visible: boolean): void {
    if (this.touchControlsVisible === visible) return;
    this.touchControlsVisible = visible;
    this.resize();
  }

  private clearInputs(): void {
    this.heldKeys.clear();
    this.pointerFiring = false;
    this.touchLeft = false;
    this.touchRight = false;
    this.touchFire = false;
    this.touchJump = false;
    this.fireJustPressed = false;
  }

  private buildRunStats(): RunStats {
    const rank = getRankForStage(this.score, this.stageNumber);
    return {
      score: this.score,
      bestScore: this.bestScore,
      isNewBest: this.isNewBest,
      stage: this.stageNumber,
      kos: this.kos,
      bestStrike: this.bestStrike,
      rankTitle: rank.title,
      rankNote: rank.note,
    };
  }

  private pushHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 70) return;
    this.lastHudPush = now;
    this.onHudChange({
      phase: this.phase,
      score: this.score,
      bestScore: this.bestScore,
      isNewBest: this.isNewBest,
      stage: this.stageNumber,
      stageName: this.stageDef.name,
      lives: this.player.lives,
      maxLives: this.player.maxLives,
      speedBoost: this.player.speedBoost,
      powerBoost: this.player.powerBoost,
      rangeBoost: this.player.rangeBoost,
      isTouchDevice: this.isTouchDevice,
      bannerTitle: this.bannerTitle,
      bannerSub: this.bannerSub,
      lastStats: this.lastStats,
    });
  }

  private addScore(points: number): void {
    this.score += Math.round(points * this.config.scoreFactor);
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.isNewBest = true;
      saveBest(this.difficultyId, this.bestScore);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('touchstart', this.handleFirstTouch, { passive: true });
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    audio.stopSpeech();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('touchstart', this.handleFirstTouch);
  }

  private handleFirstTouch = (): void => {
    if (this.hasSeenTouch) return;
    this.hasSeenTouch = true;
    const prev = this.isTouchDevice;
    this.detectTouch();
    if (prev !== this.isTouchDevice) {
      this.resize();
      this.pushHud(true);
    }
  };

  private handleResize = (): void => {
    const prev = this.isTouchDevice;
    this.detectTouch();
    this.resize();
    if (prev !== this.isTouchDevice) {
      this.pushHud(true);
    }
  };

  private handleBlur = (): void => {
    this.clearInputs();
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      audio.stopSpeech();
      this.pushHud(true);
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat && (this.phase === 'PLAYING' || this.phase === 'PAUSED')) {
        e.preventDefault();
        this.togglePause();
      }
      return;
    }
    if (this.phase !== 'PLAYING') return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    const wasHeld = this.heldKeys.has(e.code);
    this.heldKeys.add(e.code);
    if (wasHeld) return;

    audio.unlock();
    if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space' || e.code === 'KeyK') {
      const down = this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown');
      if (down && this.player.onGround && this.player.y + this.player.h < FLOOR_Y - 4) {
        this.player.dropThroughTimer = 0.24;
        this.player.onGround = false;
        this.player.vy = 140;
        this.player.y += 4;
      } else {
        this.player.jumpBufferTimer = 0.13;
      }
    }
    if (e.code === 'KeyJ' || e.code === 'KeyZ' || e.code === 'KeyF' || e.code === 'KeyX') {
      this.fireJustPressed = true;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'PLAYING' || e.pointerType === 'touch' || e.button !== 0) return;
    e.preventDefault();
    audio.unlock();
    const rect = this.canvas.getBoundingClientRect();
    const stageX = (e.clientX - rect.left - this.offsetX) / this.scale;
    this.player.facing = stageX < this.player.x + this.player.w * 0.5 ? -1 : 1;
    this.pointerFiring = true;
    this.fireJustPressed = true;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.button === 0) this.pointerFiring = false;
  };

  private resize(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect() ?? {
      width: window.innerWidth,
      height: window.innerHeight,
    };
    this.viewW = Math.max(320, Math.round(rect.width));
    this.viewH = Math.max(400, Math.round(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;

    const topHud = this.viewW < 640 ? TOP_HUD_MOBILE : TOP_HUD_DESKTOP;
    const reserveBottom =
      this.touchControlsVisible && (this.viewH > this.viewW * 0.85 || this.viewH < 660) ? 104 : 0;
    const availH = Math.max(220, this.viewH - topHud - reserveBottom);
    this.scale = Math.min(this.viewW / STAGE_W, availH / STAGE_H);
    this.offsetX = Math.round((this.viewW - STAGE_W * this.scale) * 0.5);
    this.offsetY = Math.round(topHud + (availH - STAGE_H * this.scale) * 0.5);
  }

  private loop = (now: number): void => {
    const dt = clamp((now - this.lastTimestamp) / 1000, 0, 0.05);
    this.lastTimestamp = now;
    this.update(dt);
    renderGameFrame(this.ctx, {
      phase: this.phase,
      viewW: this.viewW,
      viewH: this.viewH,
      dpr: this.dpr,
      scale: this.scale,
      offsetX: this.offsetX,
      offsetY: this.offsetY,
      elapsedTime: this.elapsedTime,
      shakeTrauma: this.shakeTrauma,
      flashAlpha: this.flashAlpha,
      flashColor: this.flashColor,
      clouds: this.clouds,
      platforms: this.platforms,
      player: this.player,
      enemies: this.enemies,
      shots: this.shots,
      pickups: this.pickups,
      particles: this.particles,
      speeches: this.speeches,
      faceSticker: this.faceSticker,
      shrugSticker: this.shrugSticker,
    });
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.elapsedTime += dt;
    for (const cl of this.clouds) {
      cl.x += cl.speed * dt;
      if (cl.x > STAGE_W + 140) cl.x = -140;
    }
    if (this.phase === 'PAUSED') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.4);
      return;
    }
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.8);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.0);

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerTitle = null;
        this.bannerSub = null;
        this.pushHud(true);
      }
    }

    if (this.phase === 'TITLE') {
      this.updateTitleDemo(dt);
      this.updateShots(dt);
      this.updateParticles(dt);
      return;
    }

    if (this.phase === 'PLAYING') {
      this.updatePlayer(dt);
      this.updateShots(dt);
      this.updateEnemies(dt);
      this.updatePickups(dt);
      this.updateStageProgress(dt);
      this.pushHud(false);
    }

    this.fireJustPressed = false;
    this.updateParticles(dt);
    this.speeches = this.speeches.filter((s) => {
      s.age += dt;
      s.y += s.vy * dt;
      s.vy *= Math.pow(0.24, dt);
      return s.age < s.maxAge;
    });
  }

  private updateTitleDemo(dt: number): void {
    const p = this.player;
    this.demoTimer += dt;
    p.facing = this.demoDir;
    p.vx = this.demoDir * 175;
    p.walkPhase += dt * 11;
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.fireRecoil = Math.max(0, p.fireRecoil - dt * 9);
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    if (p.x < WALL_W + 50) this.demoDir = 1;
    if (p.x + p.w > STAGE_W - WALL_W - 50) this.demoDir = -1;
    if (p.onGround && Math.sin(this.demoTimer * 2.4) > 0.94) {
      p.vy = -600;
      p.onGround = false;
    }
    if (p.fireCooldown <= 0 && Math.cos(this.demoTimer * 1.9) > 0.45) {
      this.spawnWaterShot(false);
      p.fireCooldown = 0.26;
    }
    this.applyBodyPhysics(p, dt, false);
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.fireRecoil = Math.max(0, p.fireRecoil - dt * 10);
    p.kickAnimTimer = Math.max(0, p.kickAnimTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt * 6);
    p.dropThroughTimer = Math.max(0, p.dropThroughTimer - dt);
    p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    p.shrugTimer = Math.max(0, p.shrugTimer - dt);
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 15);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 15);
    p.coyoteTimer = p.onGround ? 0.11 : Math.max(0, p.coyoteTimer - dt);

    const left = this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') || this.touchLeft;
    const right = this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') || this.touchRight;
    const dir = (right ? 1 : 0) - (left ? 1 : 0);

    const maxSpeed = 282 + p.speedBoost * 46;
    p.vx += (dir * maxSpeed - p.vx) * Math.min(1, dt * (p.onGround ? 19 : 13));
    if (dir !== 0) {
      p.facing = dir as -1 | 1;
      if (p.onGround) p.walkPhase += dt * (11 + p.speedBoost * 2.2);
    } else if (Math.abs(p.vx) < 8) {
      p.vx = 0;
    }

    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      p.vy = -630;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.squashX = 0.8;
      p.squashY = 1.24;
      this.spawnBurst(p.x + p.w * 0.5, p.y + p.h, 5, 'puff', [PALETTE.cream], 90, 120);
      audio.playJump();
    }

    const jumpHeld =
      this.heldKeys.has('KeyW') ||
      this.heldKeys.has('ArrowUp') ||
      this.heldKeys.has('Space') ||
      this.heldKeys.has('KeyK') ||
      this.touchJump;
    if (!jumpHeld && p.vy < -260) {
      p.vy += GRAVITY * 0.72 * dt;
    }

    const wasGround = p.onGround;
    this.applyBodyPhysics(p, dt, p.dropThroughTimer > 0);
    if (!wasGround && p.onGround) {
      p.squashX = 1.2;
      p.squashY = 0.82;
    }

    const kickCandidate = this.findAdjacentBubble();
    const fireHeld =
      this.pointerFiring ||
      this.touchFire ||
      this.heldKeys.has('KeyJ') ||
      this.heldKeys.has('KeyZ') ||
      this.heldKeys.has('KeyF') ||
      this.heldKeys.has('KeyX');

    if (this.fireJustPressed && kickCandidate) {
      this.kickBubble(kickCandidate, p.facing);
    } else if (fireHeld && p.fireCooldown <= 0 && this.stageClearTimer <= 0) {
      this.spawnWaterShot(true);
      p.fireCooldown = Math.max(0.11, 0.165 - p.speedBoost * 0.014);
    }

    let pushed = false;
    for (const e of this.enemies) {
      if (e.state !== 'bubbled') continue;
      e.rideCooldown = Math.max(0, e.rideCooldown - dt);
      const bCx = e.x + e.w * 0.5;
      const bCy = e.y + e.h * 0.5;
      const bR = 28;
      const pCx = p.x + p.w * 0.5;
      const pBottom = p.y + p.h;
      if (Math.abs(pCx - bCx) >= p.w * 0.48 + bR - 2 || pBottom <= bCy - bR + 2 || p.y >= bCy + bR - 4) {
        continue;
      }

      if (p.vy >= 0 && pBottom - p.vy * dt <= bCy - bR + 14 && e.rideCooldown <= 0) {
        p.y = bCy - bR - p.h;
        p.vy = -515;
        p.onGround = false;
        p.squashX = 0.82;
        p.squashY = 1.22;
        e.squashX = 1.28;
        e.squashY = 0.74;
        e.rideCooldown = 0.14;
        audio.playBounce();
        continue;
      }

      const pushDir: -1 | 1 = pCx < bCx ? 1 : -1;
      p.x = pushDir === 1 ? bCx - bR - p.w * 0.96 : bCx + bR - p.w * 0.04;
      if (dir === pushDir) {
        pushed = true;
        e.x = clamp(e.x + pushDir * 75 * dt, WALL_W, STAGE_W - WALL_W - e.w);
        if (p.pushTargetId === e.id) {
          p.pushTimer += dt;
          if (p.pushTimer >= 0.13) {
            this.kickBubble(e, pushDir);
            p.pushTimer = 0;
            p.pushTargetId = null;
          }
        } else {
          p.pushTargetId = e.id;
          p.pushTimer = 0;
        }
      }
    }
    if (!pushed) {
      p.pushTimer = 0;
      p.pushTargetId = null;
    }
  }

  private findAdjacentBubble(): EnemyEntity | null {
    const pCx = this.player.x + this.player.w * 0.5;
    const pCy = this.player.y + this.player.h * 0.52;
    let best: EnemyEntity | null = null;
    let bestDist = 72;
    for (const e of this.enemies) {
      if (e.state !== 'bubbled') continue;
      const dx = e.x + e.w * 0.5 - pCx;
      const dy = Math.abs(e.y + e.h * 0.5 - pCy);
      if (dy < 46 && dx * this.player.facing > -14) {
        const d = Math.hypot(dx, dy);
        if (d < bestDist) {
          bestDist = d;
          best = e;
        }
      }
    }
    return best;
  }

  private kickBubble(bubble: EnemyEntity, dir: -1 | 1): void {
    bubble.state = 'rolling';
    bubble.facing = dir;
    bubble.vx = dir * 585;
    bubble.vy = -95;
    bubble.rollBounces = 0;
    bubble.rollChain = 0;
    bubble.squashX = 1.32;
    bubble.squashY = 0.72;

    this.player.kickAnimTimer = 0.22;
    this.player.squashX = 1.24;
    this.player.squashY = 0.84;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.34);
    this.hitstopTimer = 0.032;

    const cx = bubble.x + bubble.w * 0.5;
    const cy = bubble.y + bubble.h * 0.5;
    this.spawnBurst(cx, cy, 12, 'drop', [PALETTE.waterCore, PALETTE.waterLight, PALETTE.cream], 280, 420);
    const line = pickRandom(KICK_LINES, this.lastSpoken);
    this.lastSpoken = line;
    this.addSpeech(cx, cy - 34, line, undefined, 'aqua');
    audio.playKick();
    audio.speak(line, { cooldownMs: 1100, pitch: 1.16 });
  }

  private spawnWaterShot(playSound: boolean): void {
    const s = this.shots.find((item) => !item.active);
    if (!s) return;
    const p = this.player;
    s.active = true;
    s.fromPlayer = true;
    s.x = p.x + p.w * 0.5 + p.facing * 32;
    s.y = p.y + 34;
    s.vx = p.facing * (458 + p.rangeBoost * 82);
    s.vy = -92 + (Math.random() - 0.5) * 32;
    s.radius = p.powerBoost > 0 ? 12.5 : 10.5;
    s.power = 1 + p.powerBoost;
    s.life = 0;
    s.maxLife = 0.37 * (1 + p.rangeBoost * 0.26);
    s.wobble = Math.random() * Math.PI * 2;
    p.fireRecoil = 1;
    this.spawnBurst(s.x, s.y, 3, 'drop', [PALETTE.waterLight, PALETTE.waterCore], 130, 320);
    if (playSound) audio.playSquirt();
  }

  private spawnEnemySteam(enemy: EnemyEntity): void {
    const s = this.shots.find((item) => !item.active);
    if (!s) return;
    s.active = true;
    s.fromPlayer = false;
    s.x = enemy.x + enemy.w * 0.5 + enemy.facing * 24;
    s.y = enemy.y + enemy.h * 0.48;
    s.vx = enemy.facing * 260 * this.config.enemySpeedScale;
    s.vy = 0;
    s.radius = 10;
    s.power = 1;
    s.life = 0;
    s.maxLife = 1.65;
    s.wobble = 0;
  }

  private applyBodyPhysics(
    b: { x: number; y: number; vx: number; vy: number; w: number; h: number; onGround: boolean },
    dt: number,
    ignoreOneWay: boolean
  ): { hitWall: -1 | 0 | 1 } {
    let hitWall: -1 | 0 | 1 = 0;
    b.x += b.vx * dt;
    if (b.x < WALL_W) {
      b.x = WALL_W;
      hitWall = -1;
    } else if (b.x + b.w > STAGE_W - WALL_W) {
      b.x = STAGE_W - WALL_W - b.w;
      hitWall = 1;
    }

    const prevBottom = b.y + b.h;
    b.vy = Math.min(MAX_FALL_SPEED, b.vy + GRAVITY * dt);
    b.y += b.vy * dt;
    b.onGround = false;

    if (b.vy >= 0) {
      const currBottom = b.y + b.h;
      for (const plat of this.platforms) {
        if (plat.oneWay && ignoreOneWay) continue;
        if (b.x + b.w - 6 <= plat.x || b.x + 6 >= plat.x + plat.w) continue;
        if (prevBottom <= plat.y + 10 && currBottom >= plat.y) {
          b.y = plat.y - b.h;
          b.vy = 0;
          b.onGround = true;
          break;
        }
      }
    }
    if (b.y < 12) {
      b.y = 12;
      if (b.vy < 0) b.vy = 0;
    }
    if (b.y + b.h > FLOOR_Y) {
      b.y = FLOOR_Y - b.h;
      b.vy = 0;
      b.onGround = true;
    }
    return { hitWall };
  }

  private updateShots(dt: number): void {
    const p = this.player;
    for (const s of this.shots) {
      if (!s.active) continue;
      s.life += dt;
      s.wobble += dt * 22;
      if (s.fromPlayer) s.vy += 490 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      if (s.life >= s.maxLife || s.x < WALL_W + 4 || s.x > STAGE_W - WALL_W - 4 || s.y > FLOOR_Y - 2) {
        s.active = false;
        this.spawnBurst(
          clamp(s.x, WALL_W + 6, STAGE_W - WALL_W - 6),
          Math.min(s.y, FLOOR_Y - 4),
          3,
          s.fromPlayer ? 'drop' : 'puff',
          s.fromPlayer ? [PALETTE.waterCore, PALETTE.waterLight] : ['#FCA5A5', PALETTE.cream],
          110,
          360
        );
        continue;
      }
      if (this.phase !== 'PLAYING') continue;

      if (s.fromPlayer) {
        let snuffed = false;
        for (const other of this.shots) {
          if (!other.active || other.fromPlayer) continue;
          if (Math.hypot(other.x - s.x, other.y - s.y) < s.radius + other.radius + 3) {
            other.active = false;
            s.active = false;
            snuffed = true;
            this.addScore(50);
            this.spawnBurst(other.x, other.y, 7, 'bubble', [PALETTE.waterLight, PALETTE.cream], 140, -60);
            audio.playBounce();
            break;
          }
        }
        if (snuffed) continue;

        for (const e of this.enemies) {
          if (e.state === 'rolling') continue;
          if (Math.hypot(e.x + e.w * 0.5 - s.x, e.y + e.h * 0.5 - s.y) <= Math.max(e.w, e.h) * 0.54 + s.radius) {
            s.active = false;
            this.hitEnemyWithWater(e, s.power, s.vx >= 0 ? 1 : -1);
            break;
          }
        }
      } else if (Math.hypot(p.x + p.w * 0.5 - s.x, p.y + p.h * 0.52 - s.y) < 18 + s.radius) {
        s.active = false;
        this.damagePlayer(s.x);
      }
    }
  }

  private hitEnemyWithWater(e: EnemyEntity, power: number, pushDir: -1 | 1): void {
    const cx = e.x + e.w * 0.5;
    const cy = e.y + e.h * 0.5;
    e.hitFlash = 1;
    e.squashX = 1.24;
    e.squashY = 0.8;
    this.spawnBurst(cx, cy, 5, 'drop', [PALETTE.waterCore, PALETTE.waterLight], 170, 380);

    if (e.kind === 'boss') {
      e.hp -= 0.45 * power;
      audio.playBubbleSwell(1);
      if (e.hp <= 0) this.defeatBoss(e);
      return;
    }

    if (e.state === 'bubbled') {
      e.thawTimer = this.config.thawDuration + 1.4;
      e.x = clamp(e.x + pushDir * 6, WALL_W, STAGE_W - WALL_W - e.w);
      audio.playBounce();
      return;
    }

    e.soak = Math.min(MAX_SOAK, e.soak + power);
    e.thawTimer = this.config.thawDuration;
    e.windupTimer = 0;
    e.x = clamp(e.x + pushDir * 8, WALL_W, STAGE_W - WALL_W - e.w);
    this.addScore(25);
    audio.playBubbleSwell(e.soak);

    if (e.soak >= MAX_SOAK) {
      e.state = 'bubbled';
      e.vx = 0;
      e.thawTimer = this.config.thawDuration + 1.6;
      e.squashX = 1.32;
      e.squashY = 0.72;
      this.spawnBurst(cx, cy, 12, 'bubble', [PALETTE.waterLight, PALETTE.waterCore, PALETTE.cream], 185, -80);
      if (Math.random() < 0.42) {
        const line = pickRandom(FREEZE_LINES, this.lastSpoken);
        this.lastSpoken = line;
        this.addSpeech(cx, cy - 34, line, 'Kick!', 'aqua');
        audio.speak(line, { cooldownMs: 1400 });
      }
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const pCx = p.x + p.w * 0.5;
    const pCy = p.y + p.h * 0.5;
    const speedMul =
      this.config.enemySpeedScale * (1 + Math.min(0.45, Math.floor((this.stageNumber - 1) / 5) * 0.12));

    const boss = this.enemies.find((e) => e.kind === 'boss');
    if (boss) {
      this.bossMinionTimer -= dt;
      if (this.bossMinionTimer <= 0 && this.enemies.length < 5) {
        const side: -1 | 1 = Math.random() < 0.5 ? -1 : 1;
        this.spawnEnemy('alarm', clamp(boss.x + boss.w * 0.5 + side * 48, 80, STAGE_W - 80), boss.y + 40, side);
        const m = this.enemies[this.enemies.length - 1];
        m.vy = -380;
        m.vx = side * 140;
        this.bossMinionTimer = 3.4;
      }
    }

    const toRemove = new Set<number>();
    for (const e of this.enemies) {
      if (toRemove.has(e.id)) continue;
      e.hitFlash = Math.max(0, e.hitFlash - dt * 6.5);
      e.squashX += (1 - e.squashX) * Math.min(1, dt * 13);
      e.squashY += (1 - e.squashY) * Math.min(1, dt * 13);
      e.wobblePhase += dt * (e.kind === 'alarm' ? 14 : 9);

      if (e.state === 'rolling') {
        this.stepRollingBubble(e, dt, toRemove);
        continue;
      }
      if (e.state === 'bubbled') {
        e.vx *= Math.pow(0.01, dt);
        this.applyBodyPhysics(e, dt, false);
        e.thawTimer -= dt;
        if (e.thawTimer <= 0) {
          e.state = 'free';
          e.soak = 2;
          e.thawTimer = this.config.thawDuration * 0.7;
        }
        continue;
      }
      if (e.soak > 0) {
        e.thawTimer -= dt;
        if (e.thawTimer <= 0) {
          e.soak = Math.max(0, e.soak - 1);
          e.thawTimer = this.config.thawDuration * 0.72;
        }
      }

      if (e.kind === 'boss') {
        e.aiTimer -= dt;
        if (e.onGround) {
          e.facing = pCx < e.x + e.w * 0.5 ? -1 : 1;
          e.vx = e.facing * 112 * speedMul;
          if (e.aiTimer <= 0) {
            e.vy = -660;
            e.onGround = false;
            e.aiTimer = 1.95 + Math.random() * 1.1;
          }
        }
        const wasG = e.onGround;
        const { hitWall } = this.applyBodyPhysics(e, dt, false);
        if (hitWall !== 0) e.facing = hitWall === -1 ? 1 : -1;
        if (!wasG && e.onGround) {
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35);
          audio.playMemeBoom(0.45);
        }
      } else if (e.soak >= 2) {
        e.vx = 0;
        this.applyBodyPhysics(e, dt, false);
      } else {
        const baseSpd = e.kind === 'quiz' ? 114 : e.kind === 'sneaker' ? 98 : 124;
        if (e.windupTimer > 0) {
          e.vx = 0;
          e.windupTimer -= dt;
          if (e.windupTimer <= 0) {
            this.spawnEnemySteam(e);
            e.aiTimer = 2.5 + Math.random() * 1.3;
          }
        } else {
          e.vx = e.facing * baseSpd * speedMul * (e.soak === 1 ? 0.5 : 1);
          e.aiTimer -= dt;
          if (e.kind === 'sneaker' && e.onGround && e.aiTimer <= 0) {
            if (Math.abs(pCy - (e.y + e.h * 0.5)) < 48) {
              e.facing = pCx < e.x + e.w * 0.5 ? -1 : 1;
              e.windupTimer = 0.62;
              e.vx = 0;
            } else {
              e.aiTimer = 1.1;
            }
          } else if (e.onGround && e.aiTimer <= 0) {
            if (pCy < e.y - 38 || (e.kind === 'quiz' && Math.random() < 0.72)) {
              e.vy = e.kind === 'quiz' ? -645 : -615;
              e.onGround = false;
            }
            if (Math.random() < 0.55) e.facing = pCx < e.x + e.w * 0.5 ? -1 : 1;
            e.aiTimer = e.kind === 'quiz' ? 1.15 + Math.random() * 0.9 : 1.7 + Math.random() * 1.4;
          }
        }
        const { hitWall } = this.applyBodyPhysics(e, dt, false);
        if (hitWall !== 0) e.facing = hitWall === -1 ? 1 : -1;
      }

      if (e.soak < 2 && this.stageClearTimer <= 0) {
        const pad = e.kind === 'boss' ? 14 : 9;
        if (
          Math.abs(pCx - (e.x + e.w * 0.5)) < (p.w + e.w) * 0.5 - pad &&
          Math.abs(pCy - (e.y + e.h * 0.5)) < (p.h + e.h) * 0.5 - pad
        ) {
          this.damagePlayer(e.x + e.w * 0.5);
        }
      }
    }
    if (toRemove.size > 0) this.enemies = this.enemies.filter((e) => !toRemove.has(e.id));
  }

  private stepRollingBubble(e: EnemyEntity, dt: number, toRemove: Set<number>): void {
    e.vx = e.facing * 585;
    e.rollSpin += e.facing * dt * 18;
    const { hitWall } = this.applyBodyPhysics(e, dt, false);

    if (hitWall !== 0) {
      e.facing = hitWall === -1 ? 1 : -1;
      e.vx = e.facing * 585;
      e.squashX = 0.76;
      e.squashY = 1.24;
      e.rollBounces += e.y + e.h >= FLOOR_Y - 6 ? 2 : 0.4;
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.25);
      audio.playBounce();
      if (e.rollBounces >= 3.8) {
        this.burstRollingBubble(e, toRemove);
        return;
      }
    }

    if (Math.random() < 0.6) {
      this.spawnBurst(e.x + e.w * 0.5, e.y + e.h - 4, 1, 'bubble', [PALETTE.waterLight, PALETTE.waterCore], 65, -40);
    }

    const cx = e.x + e.w * 0.5;
    const cy = e.y + e.h * 0.5;
    for (const o of this.enemies) {
      if (o.id === e.id || toRemove.has(o.id)) continue;
      const oCx = o.x + o.w * 0.5;
      const oCy = o.y + o.h * 0.5;
      if (Math.hypot(oCx - cx, oCy - cy) > 28 + Math.max(o.w, o.h) * 0.5) continue;

      if (o.kind === 'boss') {
        o.hp -= 5;
        o.hitFlash = 1;
        o.vy = -260;
        this.hitstopTimer = 0.068;
        this.shakeTrauma = 0.92;
        this.flashAlpha = 0.22;
        this.flashColor = PALETTE.gold;
        this.addScore(600);
        this.addSpeech(oCx, o.y - 12, 'CRIT SPLASH!', '-5 HP', 'gold');
        audio.playMemeBoom(0.95);
        this.burstRollingBubble(e, toRemove);
        if (o.hp <= 0) this.defeatBoss(o, toRemove);
        return;
      }

      if (o.state === 'bubbled') {
        o.state = 'rolling';
        o.facing = e.facing;
        o.vx = o.facing * 585;
        o.vy = -120;
        o.rollChain = e.rollChain + 1;
        audio.playKick();
        continue;
      }

      toRemove.add(o.id);
      this.kos += 1;
      e.rollChain += 1;
      const chain = e.rollChain + 1;
      if (chain > this.bestStrike) this.bestStrike = chain;
      const pts = 500 * chain;
      this.addScore(pts);
      this.hitstopTimer = 0.036;
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.42);
      this.spawnBurst(oCx, oCy, 14, 'star', [PALETTE.gold, PALETTE.waterLight, PALETTE.orange], 310, 320);
      this.spawnPickup(oCx, oCy, chain >= 2);
      audio.playStrike(chain);
      const line = pickRandom(STRIKE_LINES, this.lastSpoken);
      this.lastSpoken = line;
      this.addSpeech(oCx, oCy - 26, chain >= 2 ? `${line} ×${chain}` : line, `+${pts}`, 'gold');
      if (chain >= 2) audio.speak(line, { cooldownMs: 950, pitch: 1.16 });
    }
  }

  private burstRollingBubble(e: EnemyEntity, toRemove: Set<number>): void {
    toRemove.add(e.id);
    this.kos += 1;
    if (e.rollChain + 1 > this.bestStrike) this.bestStrike = e.rollChain + 1;
    this.addScore(400);
    const cx = e.x + e.w * 0.5;
    const cy = e.y + e.h * 0.5;
    this.spawnBurst(cx, cy, 18, 'bubble', [PALETTE.waterLight, PALETTE.waterCore, PALETTE.cream], 280, 120);
    this.spawnPickup(cx, cy, true);
    audio.playBubbleBurst();
  }

  private defeatBoss(boss: EnemyEntity, toRemove?: Set<number>): void {
    if (toRemove) toRemove.add(boss.id);
    for (const m of this.enemies) {
      if (m.id === boss.id) continue;
      if (toRemove) toRemove.add(m.id);
      this.spawnBurst(m.x + m.w * 0.5, m.y + m.h * 0.5, 10, 'star', [PALETTE.gold, PALETTE.waterLight], 250, 260);
    }
    if (!toRemove) this.enemies = [];
    this.kos += 1;
    this.addScore(3500);
    this.hitstopTimer = 0.085;
    this.shakeTrauma = 1;
    this.flashAlpha = 0.34;
    this.flashColor = PALETTE.gold;
    this.spawnBurst(boss.x + boss.w * 0.5, boss.y + boss.h * 0.5, 34, 'star', [PALETTE.gold, PALETTE.orange, PALETTE.waterLight], 420, 240);
    this.addSpeech(boss.x + boss.w * 0.5, boss.y, 'ABSOLUTE CINEMA!', '+3,500', 'gold');
    audio.playStageClear();
    audio.speak('Absolute cinema! Boss soaked!', { force: true, pitch: 1.18 });
  }

  private spawnPickup(x: number, y: number, allowFlask: boolean): void {
    const roll = Math.random();
    let kind: PickupKind = 'coin';
    if (allowFlask && roll < 0.44) {
      const f = Math.random();
      kind = f < 0.34 ? 'speed' : f < 0.68 ? 'power' : 'range';
    } else if (this.player.lives < this.player.maxLives && roll < 0.52) {
      kind = 'chai';
    }
    this.pickups.push({
      id: this.nextId++,
      kind,
      x: clamp(x, WALL_W + 20, STAGE_W - WALL_W - 20),
      y: y - 10,
      vx: (Math.random() - 0.5) * 180,
      vy: -310,
      radius: 16,
      onGround: false,
      age: 0,
      maxAge: 10,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    const pCx = p.x + p.w * 0.5;
    const pCy = p.y + p.h * 0.52;
    const kept: PickupEntity[] = [];

    for (const item of this.pickups) {
      item.age += dt;
      if (item.age >= item.maxAge) continue;
      const box = {
        x: item.x - item.radius,
        y: item.y - item.radius,
        vx: item.vx,
        vy: item.vy,
        w: item.radius * 2,
        h: item.radius * 2,
        onGround: item.onGround,
      };
      this.applyBodyPhysics(box, dt, false);
      item.x = box.x + item.radius;
      item.y = box.y + item.radius;
      item.vx = box.onGround ? box.vx * Math.pow(0.02, dt) : box.vx;
      item.vy = box.vy;
      item.onGround = box.onGround;

      if (Math.hypot(pCx - item.x, pCy - item.y) < item.radius + 26) {
        if (item.kind === 'speed') {
          p.speedBoost = Math.min(2, p.speedBoost + 1);
          this.addScore(300);
          this.addSpeech(item.x, item.y - 20, 'SPEED UP!', 'Faster runs', 'gold');
          audio.playPickup(true);
        } else if (item.kind === 'power') {
          p.powerBoost = Math.min(2, p.powerBoost + 1);
          this.addScore(300);
          this.addSpeech(item.x, item.y - 20, 'TURBO SOAK!', '2× bubbles', 'aqua');
          audio.playPickup(true);
        } else if (item.kind === 'range') {
          p.rangeBoost = Math.min(2, p.rangeBoost + 1);
          this.addScore(300);
          this.addSpeech(item.x, item.y - 20, 'LONG STREAM!', 'Extra range', 'gold');
          audio.playPickup(true);
        } else if (item.kind === 'chai') {
          p.lives = Math.min(p.maxLives, p.lives + 1);
          this.addSpeech(item.x, item.y - 20, 'CHAI +1 LIFE!', undefined, 'cream');
          audio.playPickup(true);
        } else {
          this.addScore(250);
          this.addSpeech(item.x, item.y - 18, '+250', undefined, 'gold');
          audio.playPickup(false);
        }
        this.spawnBurst(item.x, item.y, 9, 'star', [PALETTE.gold, PALETTE.cream], 190, 200);
        this.pushHud(true);
        continue;
      }
      kept.push(item);
    }
    this.pickups = kept;
  }

  private updateStageProgress(dt: number): void {
    if (this.enemies.length > 0) return;
    if (this.stageClearTimer <= 0) {
      this.stageClearTimer = 1.95;
      this.player.shrugTimer = 1.95;
      const rawBonus = 800 * this.stageNumber;
      const shownBonus = Math.round(rawBonus * this.config.scoreFactor);
      this.addScore(rawBonus);
      this.showBanner(`Stage ${this.stageNumber} Clear!`, `+${shownBonus.toLocaleString()} Bonus`, 1.85);
      audio.playStageClear();
      audio.speak(pickRandom(WIPEOUT_LINES), { pitch: 1.15, rate: 1.2, cooldownMs: 600 });
      this.spawnBurst(this.player.x + this.player.w * 0.5, this.player.y, 22, 'star', [PALETTE.gold, PALETTE.waterLight, PALETTE.orange], 360, 280);
      this.pushHud(true);
      return;
    }
    this.stageClearTimer -= dt;
    if (this.stageClearTimer <= 0) {
      this.loadStage(this.stageNumber + 1, true);
      this.pushHud(true);
    }
  }

  private damagePlayer(sourceX: number): void {
    const p = this.player;
    if (p.invulnTimer > 0) return;
    p.lives -= 1;
    p.invulnTimer = 2.0;
    p.hitFlash = 1;
    p.vx = (p.x + p.w * 0.5 < sourceX ? -1 : 1) * 280;
    p.vy = -380;
    p.onGround = false;
    p.squashX = 1.3;
    p.squashY = 0.72;
    this.hitstopTimer = 0.065;
    this.shakeTrauma = 0.85;
    this.flashAlpha = 0.28;
    this.flashColor = PALETTE.crimson;
    this.spawnBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 14, 'star', [PALETTE.crimson, PALETTE.cream], 250, 320);

    const line = pickRandom(HURT_LINES, this.lastSpoken);
    this.lastSpoken = line;
    this.addSpeech(p.x + p.w * 0.5, p.y - 16, line, undefined, 'alert');
    audio.playHurt();
    audio.speak(line, { pitch: 0.9, rate: 1.2, force: true });

    if (p.lives <= 0) {
      this.phase = 'GAME_OVER';
      this.clearInputs();
      if (this.isNewBest || this.score > this.bestScore) {
        this.bestScore = Math.max(this.bestScore, this.score);
        this.isNewBest = true;
        saveBest(this.difficultyId, this.bestScore);
      }
      this.lastStats = this.buildRunStats();
      audio.playGameOver(this.isNewBest);
      audio.speak(
        this.isNewBest ? 'New high score! Hydro legend!' : 'Game over! Run it back!',
        { force: true, pitch: this.isNewBest ? 1.18 : 0.98 }
      );
    }
    this.pushHud(true);
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    shape: SplashParticle['shape'],
    colors: string[],
    speed: number,
    gravity: number
  ): void {
    let n = 0;
    for (let i = 0; i < this.particles.length && n < count; i++) {
      const pt = this.particles[i];
      if (pt.active) continue;
      pt.active = true;
      const a = (Math.PI * 2 * n) / count + (Math.random() - 0.5) * 0.65;
      const spd = speed * (0.35 + Math.random() * 0.72);
      pt.x = x;
      pt.y = y;
      pt.vx = Math.cos(a) * spd;
      pt.vy = Math.sin(a) * spd - (gravity > 0 ? 75 : 25);
      pt.gravity = gravity;
      pt.size = shape === 'bubble' ? 5 + Math.random() * 6 : 4.5 + Math.random() * 5.5;
      pt.rotation = Math.random() * Math.PI * 2;
      pt.vRot = (Math.random() - 0.5) * 12;
      pt.life = 0;
      pt.maxLife = shape === 'bubble' ? 0.45 + Math.random() * 0.25 : 0.28 + Math.random() * 0.22;
      pt.color = colors[n % colors.length];
      pt.stroke = PALETTE.ink;
      pt.shape = shape;
      n += 1;
    }
  }

  private addSpeech(
    x: number,
    y: number,
    text: string,
    subtext: string | undefined,
    tone: SpeechPop['tone']
  ): void {
    this.speeches.push({
      id: this.nextId++,
      x: clamp(x, WALL_W + 84, STAGE_W - WALL_W - 84),
      y: clamp(y, 44, FLOOR_Y - 40),
      vy: -42,
      text,
      subtext,
      tone,
      age: 0,
      maxAge: tone === 'gold' ? 1.05 : 0.76,
      tilt: (Math.random() - 0.5) * 0.14,
    });
    if (this.speeches.length > 5) this.speeches.shift();
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.active = false;
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rotation += pt.vRot * dt;
    }
  }
}
