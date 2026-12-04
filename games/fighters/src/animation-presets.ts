import labels from '../animation-presets.json';
import type { Move } from './combat';

export type AnimationPreset = keyof typeof labels;
export function numberedClips(pivots: Record<AnimationPreset, readonly number[]>) {
  return Object.fromEntries(Object.entries(pivots).map(([action, points]) => [
    action, points.map((_, index) => action + '/' + String(index + 1).padStart(2, '0')),
  ])) as Record<AnimationPreset, string[]>;
}

export const movePreset = {
  punch: 'jab', kick: 'kick', low: 'low', air: 'air-strike', special: 'special',
} as const satisfies Record<Move, AnimationPreset>;
