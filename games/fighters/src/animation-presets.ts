import labels from '../animation-presets.json';
import type { Move } from './combat';

export type AnimationPreset = keyof typeof labels;
export type FighterClips<T> = Record<AnimationPreset, readonly [T, ...T[]]>;

export const movePreset = {
  punch: 'jab', kick: 'kick', low: 'low', air: 'air-strike', special: 'special',
} as const satisfies Record<Move, AnimationPreset>;
