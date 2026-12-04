import type { FighterClips } from './animation-presets';

// Numbers 0–17 are on poses.webp, 18+ on motion.webp. Named drawings use footwork.webp.
export const brasaClips = {
  intro: [18,19,20,21,22,23,24,25,26,27,28,6,15,29,38,0],
  idle: [0],
  walk: ['walk-0','walk-1','walk-2','walk-3','walk-4','walk-5','walk-6','walk-7'],
  retreat: ['back-0','back-1','back-2','back-3','back-4','back-5'],
  'dash-forward': ['dash-0','dash-1','dash-2','dash-3'],
  'dash-back': ['retreat-0','retreat-1','retreat-2','retreat-3'],
  jump: [34,30,31,33,30],
  land: ['retreat-3','dash-3'],
  guard: [2,14],
  crouch: [34],
  dodge: [26],
  hit: [5],
  jab: [11,39,40,39,41],
  kick: [10,12,4,12,10,43],
  low: [34,35,36,37,34],
  'air-strike': [30,31,32,33],
  special: [15,7,16,8,17,29,38],
  ko: [5,'fall-0','fall-1','fall-2','fall-3'],
  win: [0,'salute','win'],
  loss: [0,'lost','kneel'],
  draw: [0,'salute'],
} as const satisfies FighterClips<string | number>;
