import { paintBrasa, preloadBrasa } from './brasa';
import { niloClips, paintNilo, preloadNilo } from './nilo';
import type { Character } from './combat';

import type { AnimationPreset } from './animation-presets';
import { brasaClips } from './brasa-clips';

type FighterArt = {
  preload: typeof preloadBrasa;
  paint: typeof paintBrasa;
  presets: Record<AnimationPreset, readonly (number | string)[]>;
};

export const fighterArt = {
  brasa: { preload: preloadBrasa, paint: paintBrasa, presets: brasaClips },
  nilo: { preload: preloadNilo, paint: paintNilo, presets: niloClips },
} satisfies Record<Character, FighterArt>;
