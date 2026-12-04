import type Phaser from 'phaser';
import { INTRO_FRAMES, MOVES, type Fighter } from './combat';

const BASE = 'brasa-cels';
const MOTION = 'brasa-motion';
const BASE_COUNT = 18;
const FRAME_WIDTH = 450;
const FRAME_HEIGHT = 384;
const FLOOR = 366;
const HIP_AXIS = 210;
const SCALE = 0.56;

const pose = {
  ready: 0, walk: 1, guard: 2, punch: 3, kick: 4, hurt: 5,
  salute: 6, coil: 7, release: 8, step: 9, kneeUp: 10, windup: 11,
  chamber: 12, sweep: 13, lowGuard: 14, kindle: 15, thrust: 16, follow: 17,
  runStart: 18, slide: 26, brake: 27, fold: 28, palm: 29,
  airRise: 30, airChamber: 31, airKick: 32, airFold: 33,
  squat: 34, coilLow: 35, sweepLow: 36, lowRecover: 37,
  jabReady: 38, jabHalf: 39, jabFull: 40, jabRecover: 41,
  walkReach: 42, walkDown: 43, walkPass: 44, walkUp: 45,
} as const;

const walkCycle = [pose.walkReach, pose.walkDown, pose.walkPass, pose.walkUp];
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };

type Actor = { sprite: Phaser.GameObjects.Image; previousX: number; stride: number; lastTick: number };
const actors = new WeakMap<Phaser.GameObjects.Graphics, Actor>();

export function preloadBrasa(scene: Phaser.Scene) {
  const art = import.meta.env.BASE_URL + 'art/brasa/';
  scene.load.spritesheet(BASE, art + 'poses.webp', { frameWidth: FRAME_WIDTH, frameHeight: FRAME_HEIGHT });
  scene.load.atlas(MOTION, art + 'motion.webp', art + 'motion.json');
}

function actorFor(graphics: Phaser.GameObjects.Graphics, x: number): Actor {
  let actor = actors.get(graphics);
  if (!actor) {
    const sprite = graphics.scene.add.image(0, 0, BASE, pose.ready).setDepth(5);
    sprite.setOrigin(HIP_AXIS / FRAME_WIDTH, FLOOR / FRAME_HEIGHT);
    actor = { sprite, previousX: x, stride: 0, lastTick: -1 };
    actors.set(graphics, actor);
    graphics.once('destroy', () => sprite.destroy());
  }
  return actor;
}

// Translation is visual only. The two segments meet with approximately matching velocity.
export function brasaEntryOffset(progress: number) {
  const t = clamp(progress);
  if (t < 0.46) return -406 + 355 * t / 0.46;
  const slide = clamp((t - 0.46) / 0.134);
  return -51 * (1 - slide) ** 2;
}

function introFrame(t: number) {
  if (t < 0.46) return pose.runStart + Math.floor(t * INTRO_FRAMES / 3.5) % 8;
  if (t < 0.55) return pose.slide;
  if (t < 0.62) return pose.brake;
  if (t < 0.68) return pose.fold;
  if (t < 0.74) return pose.salute;
  if (t < 0.86) return pose.kindle;
  if (t < 0.91) return pose.palm;
  if (t < 0.96) return pose.jabReady;
  return pose.ready;
}

function attackFrame(f: Fighter): number {
  const move = f.move!;
  const { startup, active, recovery } = MOVES[move];
  const sinceContact = f.age - startup;
  const rest = sinceContact - active;
  switch (move) {
    case 'air':
      if (f.age < startup * .5) return pose.airRise;
      if (sinceContact < 0) return pose.airChamber;
      if (rest < 2) return pose.airKick;
      return pose.airFold;
    case 'low':
      if (f.age < startup * .43) return pose.squat;
      if (sinceContact < 0) return pose.coilLow;
      if (rest < 3) return pose.sweepLow;
      if (rest < recovery * .65) return pose.lowRecover;
      return pose.squat;
    case 'punch':
      if (f.age < startup * .38) return pose.windup;
      if (sinceContact < 0) return pose.jabHalf;
      if (rest < 1) return pose.jabFull;
      if (rest < recovery * .5) return pose.jabHalf;
      return pose.jabRecover;
    case 'kick':
      if (f.age < startup * .43) return pose.kneeUp;
      if (sinceContact < 0) return pose.chamber;
      if (rest < 4) return pose.kick;
      if (rest < recovery * .57) return pose.chamber;
      if (rest < recovery * .8) return pose.kneeUp;
      return pose.walkDown;
    case 'special':
      if (f.age < startup * .21) return pose.kindle;
      if (sinceContact < -5) return pose.coil;
      if (sinceContact < 0) return pose.thrust;
      if (rest < 9) return pose.release;
      if (rest < recovery * .72) return pose.follow;
      if (rest < recovery * .9) return pose.palm;
      return pose.jabReady;
  }
}

function bodyFrame(f: Fighter, stride: number, intro: number | null) {
  if (intro !== null) return introFrame(intro);
  if (f.stun > 0) return f.block ? pose.guard : pose.hurt;
  if (f.move) return attackFrame(f);
  if (f.dodge > 0) return pose.slide;
  if (f.y > 0) return f.vy > 2 ? pose.airRise : pose.airFold;
  if (f.crouch) return f.block ? pose.lowGuard : pose.squat;
  if (f.walking) return walkCycle[Math.floor(stride) % walkCycle.length]!;
  return f.block ? pose.guard : pose.ready;
}

function paintEmbers(
  g: Phaser.GameObjects.Graphics, x: number, y: number, clock: number, power: number, releasing: boolean,
) {
  if (power <= 0) return;
  for (let i = 0; i < 8; i++) {
    const phase = (clock * .037 + i / 8) % 1;
    const angle = i * 2.4 - phase * 1.6;
    const travel = releasing ? phase : 1 - phase;
    const distance = 5 + travel * (releasing ? 44 : 26) * power;
    const px = x + Math.cos(angle) * distance;
    const py = y + Math.sin(angle) * distance - phase * 9;
    const size = (1.6 + 2.5 * Math.sin(phase * Math.PI)) * power;
    g.fillStyle(i % 3 === 0 ? 0xffd66c : 0xff652a, power * (.9 - phase * .5));
    g.fillTriangle(px, py - size * 1.8, px - size * .65, py + size * .5, px + size, py);
  }
}

function effects(g: Phaser.GameObjects.Graphics, f: Fighter, tick: number, intro: number | null) {
  if (intro !== null) {
    if (intro >= .46 && intro < .62) {
      const t = (intro - .46) / .16;
      const foot = brasaEntryOffset(intro) - 20;
      for (let i = 0; i < 4; i++) {
        const k = (t + i * .18) % 1;
        g.fillStyle(0xffc581, (1 - k) * (1 - t) * .7);
        g.fillEllipse(foot - 28 * k - i * 4, -1 - 7 * k, 7 + 9 * k, 2 + 4 * k);
      }
    } else if (intro >= .74 && intro < .86) {
      paintEmbers(g, 51, -147, tick, Math.sin((intro - .74) / .12 * Math.PI), false);
    }
    return;
  }
  if (f.move !== 'special') return;
  const { startup, recovery } = MOVES.special;
  if (f.age < startup - 4) {
    paintEmbers(g, -22, -91, f.age, smooth((f.age - 4) / (startup * .65)), false);
  } else if (f.age < startup + 13) {
    const fade = Math.max(.1, 1 - Math.max(0, f.age - startup) / 13);
    paintEmbers(g, 99, -124, f.age, fade, true);
  } else if (f.age < startup + recovery * .82) {
    paintEmbers(g, 61, -86, f.age, .32, true);
  }
}

export function paintBrasa(g: Phaser.GameObjects.Graphics, f: Fighter, tick: number, intro: number | null) {
  const actor = actorFor(g, f.x);
  // Distance, not wall time, determines which foot is planted. Backsteps reverse that cycle.
  if (f.walking && intro === null && actor.lastTick !== tick) {
    const delta = Math.max(-10, Math.min(10, f.x - actor.previousX)) * f.facing;
    actor.stride = (actor.stride + delta / 11 + 4) % 4;
  }
  actor.previousX = f.x;
  actor.lastTick = tick;

  const frame = bodyFrame(f, actor.stride, intro);
  const motion = frame >= BASE_COUNT;
  const sprite = actor.sprite;
  const key = motion ? MOTION : BASE;
  const cel = motion ? String(frame - BASE_COUNT) : frame;
  if (sprite.texture.key !== key || sprite.frame.name !== cel) {
    sprite.setTexture(key, cel).setOrigin(HIP_AXIS / FRAME_WIDTH, FLOOR / FRAME_HEIGHT);
  }

  let dx = 0, dy = 0, angle = 0;
  let sx = 1, sy = 1;
  if (intro !== null) {
    const run = intro * INTRO_FRAMES / 3.5;
    dx = brasaEntryOffset(intro);
    if (intro < .46) {
      dy = -Math.max(0, Math.sin(run * Math.PI / 2)) * 5;
      angle = 2 * Math.sin(run * Math.PI / 4);
    } else if (intro < .62) {
      const compression = Math.sin((intro - .46) / .16 * Math.PI);
      sy -= compression * .032; sx += compression * .023;
      angle = -2.5 * compression;
    } else {
      sy += .005 * Math.sin(tick / 8);
    }
  } else if (f.move) {
    const timing = MOVES[f.move];
    const attack = smooth(f.age / timing.startup);
    const recovery = 1 - smooth((f.age - timing.startup - timing.active) / timing.recovery);
    const weight = attack * recovery;
    dx = (f.move === 'air' ? 3 : 6) * weight;
    sx += weight * .013;
  } else if (f.walking && f.y <= 0) {
    dy = -Math.abs(Math.sin(actor.stride * Math.PI / 2)) * 2;
  } else if (!f.stun && !f.dodge) {
    const breath = Math.sin(tick / 10.5);
    sy += breath * .008;
    dx = Math.sin(tick / 15.5) * 1.3;
  }

  sprite.setPosition(g.x + dx * f.facing, g.y + dy);
  sprite.setScale(SCALE * sx * f.facing, SCALE * sy).setAngle(angle * f.facing);
  sprite.setAlpha(f.dodge > 10 ? .62 : 1);
  g.clear();
  effects(g, f, tick, intro);
}
