import { FLOOR_Y, STAGE_W, WALL_W } from './constants';
import type { PlatformRect, StageDefinition } from './types';

const INNER_L = WALL_W;
const INNER_W = STAGE_W - WALL_W * 2;
const LEDGE_H = 22;

const GROUND: PlatformRect = {
  x: 0,
  y: FLOOR_Y,
  w: STAGE_W,
  h: 48,
  oneWay: false,
};

/**
 * 5 handcrafted single-screen Snow Bros–style layouts.
 * Vertical spacing is 102–108px so a single responsive jump (~136px arc) clears every tier cleanly.
 */
export const STAGES: StageDefinition[] = [
  {
    id: 1,
    name: 'Front Quad',
    playerStart: { x: 480, y: FLOOR_Y - 1 },
    platforms: [
      GROUND,
      // Tier 1 (bottom ledges with wide center drop)
      { x: INNER_L, y: 432, w: 292, h: LEDGE_H, oneWay: true },
      { x: INNER_L + INNER_W - 292, y: 432, w: 292, h: LEDGE_H, oneWay: true },
      // Tier 2 (long center bowling lane)
      { x: 204, y: 326, w: 552, h: LEDGE_H, oneWay: true },
      // Tier 3 (outer flank terraces)
      { x: INNER_L, y: 220, w: 274, h: LEDGE_H, oneWay: true },
      { x: INNER_L + INNER_W - 274, y: 220, w: 274, h: LEDGE_H, oneWay: true },
      // Tier 4 (top lookout)
      { x: 296, y: 118, w: 368, h: LEDGE_H, oneWay: true },
    ],
    spawns: [
      { kind: 'alarm', x: 150, y: 218, facing: 1 },
      { kind: 'alarm', x: 810, y: 218, facing: -1 },
      { kind: 'alarm', x: 400, y: 116, facing: 1 },
      { kind: 'alarm', x: 560, y: 116, facing: -1 },
      { kind: 'quiz', x: 480, y: 324, facing: 1 },
    ],
  },
  {
    id: 2,
    name: 'Twin Stairs',
    playerStart: { x: 140, y: FLOOR_Y - 1 },
    platforms: [
      GROUND,
      { x: 170, y: 432, w: 620, h: LEDGE_H, oneWay: true },
      { x: INNER_L, y: 326, w: 320, h: LEDGE_H, oneWay: true },
      { x: INNER_L + INNER_W - 320, y: 326, w: 320, h: LEDGE_H, oneWay: true },
      { x: 250, y: 220, w: 460, h: LEDGE_H, oneWay: true },
      { x: INNER_L + 40, y: 118, w: 230, h: LEDGE_H, oneWay: true },
      { x: INNER_L + INNER_W - 270, y: 118, w: 230, h: LEDGE_H, oneWay: true },
    ],
    spawns: [
      { kind: 'alarm', x: 180, y: 116, facing: 1 },
      { kind: 'alarm', x: 780, y: 116, facing: -1 },
      { kind: 'quiz', x: 380, y: 218, facing: 1 },
      { kind: 'quiz', x: 580, y: 218, facing: -1 },
      { kind: 'alarm', x: 190, y: 324, facing: 1 },
      { kind: 'alarm', x: 770, y: 324, facing: -1 },
    ],
  },
  {
    id: 3,
    name: 'Courtyard Bridge',
    playerStart: { x: 480, y: FLOOR_Y - 1 },
    platforms: [
      GROUND,
      { x: INNER_L, y: 432, w: 230, h: LEDGE_H, oneWay: true },
      { x: 365, y: 432, w: 230, h: LEDGE_H, oneWay: true },
      { x: INNER_L + INNER_W - 230, y: 432, w: 230, h: LEDGE_H, oneWay: true },
      { x: 148, y: 326, w: 664, h: LEDGE_H, oneWay: true },
      { x: INNER_L, y: 220, w: 260, h: LEDGE_H, oneWay: true },
      { x: INNER_L + INNER_W - 260, y: 220, w: 260, h: LEDGE_H, oneWay: true },
      { x: 270, y: 118, w: 420, h: LEDGE_H, oneWay: true },
    ],
    spawns: [
      { kind: 'sneaker', x: 370, y: 116, facing: 1 },
      { kind: 'sneaker', x: 590, y: 116, facing: -1 },
      { kind: 'quiz', x: 140, y: 218, facing: 1 },
      { kind: 'quiz', x: 820, y: 218, facing: -1 },
      { kind: 'alarm', x: 290, y: 324, facing: 1 },
      { kind: 'alarm', x: 670, y: 324, facing: -1 },
      { kind: 'alarm', x: 480, y: 324, facing: -1 },
    ],
  },
  {
    id: 4,
    name: 'Zig-Zag Terrace',
    playerStart: { x: 150, y: FLOOR_Y - 1 },
    platforms: [
      GROUND,
      // Alternating ramps for huge 4-floor bowling streaks!
      { x: 168, y: 432, w: INNER_W - 140, h: LEDGE_H, oneWay: true },
      { x: INNER_L, y: 326, w: INNER_W - 140, h: LEDGE_H, oneWay: true },
      { x: 168, y: 220, w: INNER_W - 140, h: LEDGE_H, oneWay: true },
      { x: INNER_L, y: 118, w: INNER_W - 140, h: LEDGE_H, oneWay: true },
    ],
    spawns: [
      { kind: 'alarm', x: 220, y: 116, facing: 1 },
      { kind: 'sneaker', x: 560, y: 116, facing: 1 },
      { kind: 'quiz', x: 740, y: 218, facing: -1 },
      { kind: 'alarm', x: 420, y: 218, facing: -1 },
      { kind: 'sneaker', x: 240, y: 324, facing: 1 },
      { kind: 'alarm', x: 580, y: 324, facing: -1 },
      { kind: 'quiz', x: 740, y: 430, facing: -1 },
    ],
  },
  {
    id: 5,
    name: 'Boss Balcony',
    playerStart: { x: 150, y: FLOOR_Y - 1 },
    platforms: [
      GROUND,
      { x: INNER_L, y: 432, w: 250, h: LEDGE_H, oneWay: true },
      { x: INNER_L + INNER_W - 250, y: 432, w: 250, h: LEDGE_H, oneWay: true },
      { x: 190, y: 326, w: 210, h: LEDGE_H, oneWay: true },
      { x: 560, y: 326, w: 210, h: LEDGE_H, oneWay: true },
      { x: INNER_L, y: 220, w: 220, h: LEDGE_H, oneWay: true },
      { x: INNER_L + INNER_W - 220, y: 220, w: 220, h: LEDGE_H, oneWay: true },
    ],
    spawns: [
      { kind: 'boss', x: 640, y: FLOOR_Y - 1, facing: -1 },
      { kind: 'alarm', x: 120, y: 218, facing: 1 },
      { kind: 'alarm', x: 840, y: 218, facing: -1 },
    ],
  },
];

export function getStageForNumber(stageNum: number): StageDefinition {
  const index = (Math.max(1, stageNum) - 1) % STAGES.length;
  return STAGES[index];
}
