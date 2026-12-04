import { MOVES, type Fighter } from './combat';

const firstPose = { standing: 0, crouching: 7, airborne: 14 } as const;

// Each stance has the same seven beats. Two frames of follow-through let
// the nearly free weapon pass the open fingertips before simulation resumes.
export function castChargeBeat(age: number) {
  const release = MOVES.special.startup;
  if (age >= release - 2) return 5;
  const progress = age / release;
  if (progress >= .72) return 4;
  if (progress >= .46) return 3;
  if (progress >= .30) return 2;
  if (progress >= .13) return 1;
  return 0;
}

export function castFrame(stance: Fighter['specialStance'], age: number) {
  return firstPose[stance] + (age >= MOVES.special.startup + 8 ? 6 : castChargeBeat(age));
}
