import type Phaser from 'phaser';
import { INTRO_FRAMES, MOVES, type Fighter, type FighterEnding } from './combat';

import { brasaClips } from './brasa-clips';
import { movePreset } from './animation-presets';

const BASE = 'brasa-cels';
const MOTION = 'brasa-motion';
const FULL_BODY = 'brasa-full-body';
const BASE_COUNT = 18;
const FRAME_WIDTH = 450;
const FRAME_HEIGHT = 384;
const FLOOR = 366;
const HIP_AXIS = 210;
const SCALE = 0.56;
// The redrawn atlas uses one floor and one hip axis for every complete figure,
// including the horizontal KO. Every cel is uniformly scaled in both axes.
const DRAWING = { scale: .8, originX: 207 / 420, originY: 305 / 336 };
const GAITS = {
  walk: { cells: 8, distance: 80, direction: 1, start: 0 },
  back: { cells: 6, distance: 42, direction: -1, start: 28 },
} as const;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };

type Actor = {
  sprite: Phaser.GameObjects.Image;
  previousX: number;
  lastTick: number;
  stride: number;
  gait: keyof typeof GAITS | null;
  settling: number;
  airborne: boolean;
  landing: number;
};
const actors = new WeakMap<Phaser.GameObjects.Graphics, Actor>();

export function preloadBrasa(scene: Phaser.Scene) {
  const art = import.meta.env.BASE_URL + 'art/brasa/';
  scene.load.spritesheet(BASE, art + 'poses.webp', { frameWidth: FRAME_WIDTH, frameHeight: FRAME_HEIGHT });
  scene.load.atlas(MOTION, art + 'motion.webp', art + 'motion.json');
  scene.load.atlas(FULL_BODY, art + 'footwork.webp', art + 'footwork.json');
}

function actorFor(graphics: Phaser.GameObjects.Graphics, x: number): Actor {
  let actor = actors.get(graphics);
  if (!actor) {
    const sprite = graphics.scene.add.image(0, 0, BASE, brasaClips.idle[0]).setDepth(5);
    sprite.setOrigin(HIP_AXIS / FRAME_WIDTH, FLOOR / FRAME_HEIGHT);
    actor = { sprite, previousX: x, stride: 0, lastTick: -1,
      gait: null, settling: 0, airborne: false, landing: 0 };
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
  const intro = brasaClips.intro;
  if (t < .46) return intro[Math.floor(t * INTRO_FRAMES / 3.5) % 8]!;
  const stops = [.55, .62, .68, .74, .86, .91, .96];
  const phase = stops.findIndex(end => t < end);
  return phase < 0 ? intro[15] : intro[8 + phase]!;
}

function attackFrame(move: NonNullable<Fighter['move']>, age: number): number {
  const { startup, active, recovery } = MOVES[move];
  const sinceContact = age - startup;
  const rest = sinceContact - active;
  const frames = brasaClips[movePreset[move]];
  switch (move) {
    case 'air':
      if (age < startup * .5) return frames[0]!;
      if (sinceContact < 0) return frames[1]!;
      if (rest < 2) return frames[2]!;
      return frames[3]!;
    case 'low':
      if (age < startup * .43) return frames[0]!;
      if (sinceContact < 0) return frames[1]!;
      if (rest < 3) return frames[2]!;
      if (rest < recovery * .65) return frames[3]!;
      return frames[4]!;
    case 'punch':
      if (age < startup * .38) return frames[0]!;
      if (sinceContact < 0) return frames[1]!;
      if (rest < 1) return frames[2]!;
      if (rest < recovery * .5) return frames[3]!;
      return frames[4]!;
    case 'kick':
      if (age < startup * .43) return frames[0]!;
      if (sinceContact < 0) return frames[1]!;
      if (rest < 4) return frames[2]!;
      if (rest < recovery * .57) return frames[3]!;
      if (rest < recovery * .8) return frames[4]!;
      return frames[5]!;
    case 'special':
      if (age < startup * .21) return frames[0]!;
      if (sinceContact < -5) return frames[1]!;
      if (sinceContact < 0) return frames[2]!;
      if (rest < 9) return frames[3]!;
      if (rest < recovery * .72) return frames[4]!;
      if (rest < recovery * .9) return frames[5]!;
      return frames[6]!;
  }
}

function bodyFrame(f: Fighter, intro: number | null): string | number {
  if (intro !== null) return introFrame(intro);
  if (f.stun > 0) return f.block ? brasaClips.guard[0] : brasaClips.hit[0];
  if (f.move) return attackFrame(f.move, f.age);
  if (f.dash > 0) {
    const phase = f.dash > 10 ? 0 : f.dash > 7 ? 1 : f.dash > 3 ? 2 : 3;
    return brasaClips[f.dashDir === f.facing ? 'dash-forward' : 'dash-back'][phase];
  }
  if (f.dodge > 0) return brasaClips.dodge[0];
  if (f.y > 0 || f.vy > 0) {
    const jump = brasaClips.jump;
    if (f.y < 1) return jump[0];
    if (f.vy > 6) return jump[1];
    if (f.vy > -7) return jump[2];
    return f.vy < -16 ? jump[4] : jump[3];
  }
  if (f.crouch) return f.block ? brasaClips.guard[1] : brasaClips.crouch[0];
  return f.block ? brasaClips.guard[0] : brasaClips.idle[0];
}

function endingFrame(f: Fighter, ending: FighterEnding): string | number {
  const { kind, groundedAge, age, finisher } = ending;
  if (kind === 'ko') {
    const fall = brasaClips.ko;
    if (age < 4) return fall[0];
    if (groundedAge < 0) return age < 13 ? fall[1] : fall[2];
    const fallAge = groundedAge + (age > groundedAge ? 12 : 0);
    return fall[fallAge < 10 ? 1 : fallAge < 18 ? 2 : fallAge < 27 ? 3 : 4];
  }
  if (finisher && age < 10) return attackFrame(finisher.move, finisher.age + age * 2);
  if (groundedAge < 0) return bodyFrame(f, null);
  if (kind === 'loss') return brasaClips.loss[groundedAge < 9 ? 0 : groundedAge < 29 ? 1 : 2];
  if (kind === 'win') return brasaClips.win[groundedAge < 12 ? 0 : groundedAge < 32 ? 1 : 2];
  return brasaClips.draw[groundedAge < 12 ? 0 : 1];
}

function gaitDrawing(gait: keyof typeof GAITS, distance: number) {
  const cycle = GAITS[gait];
  const frames = gait === 'back' ? brasaClips.retreat : brasaClips.walk;
  const sample = distance * frames.length / cycle.distance;
  const nearest = Math.round(sample);
  return {
    frame: frames[nearest % frames.length]!,
    dx: cycle.direction * (nearest - sample) * cycle.distance / frames.length,
  };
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

export function paintBrasa(
  g: Phaser.GameObjects.Graphics, f: Fighter, tick: number, intro: number | null, ending?: FighterEnding,
) {
  const actor = actorFor(g, f.x);
  const neutral = intro === null && !ending && f.y === 0 && !f.vy && !f.stun && !f.move
    && !f.crouch && !f.dodge && !f.dash;
  if (actor.lastTick !== tick) {
    const elapsed = Math.max(1, Math.min(6, tick - actor.lastTick));
    const landed = actor.airborne && f.y === 0 && !f.vy && intro === null;
    actor.landing = landed ? 5 : Math.max(0, actor.landing - elapsed);
    actor.airborne = intro === null && (f.y > 0 || f.vy > 0);
    if (neutral && f.walking) {
      const gait = f.block ? 'back' : 'walk';
      const cycle = GAITS[gait];
      if (actor.gait !== gait) actor.stride = cycle.start;
      const travel = (f.x - actor.previousX) * f.facing * cycle.direction;
      const bounded = Math.max(-12 * elapsed, Math.min(12 * elapsed, travel));
      actor.stride = ((actor.stride + bounded) % cycle.distance + cycle.distance) % cycle.distance;
      actor.gait = gait;
      actor.settling = 3;
    } else {
      actor.settling = neutral ? Math.max(0, actor.settling - elapsed) : 0;
      if (!actor.settling) actor.gait = null;
    }
  }
  actor.previousX = f.x;
  actor.lastTick = tick;

  let frame: string | number;
  let dx = 0, dy = 0, angle = 0;
  if (ending) {
    frame = endingFrame(f, ending);
    if (ending.finisher && ending.age < 10) {
      dx = attackReach(ending.finisher.move, ending.finisher.age + ending.age * 2);
    } else if (ending.kind === 'win' && ending.groundedAge >= 0 && ending.retreatDistance !== undefined) {
      ({ frame, dx } = gaitDrawing('back', GAITS.back.start + ending.retreatDistance));
    }
  } else if (neutral && actor.gait) {
    ({ frame, dx } = gaitDrawing(actor.gait, actor.stride));
  } else {
    frame = bodyFrame(f, intro);
    if (intro !== null) {
      dx = brasaEntryOffset(intro);
      if (intro < .46) {
        const run = intro * INTRO_FRAMES / 3.5;
        dy = -Math.max(0, Math.sin(run * Math.PI / 2)) * 5;
        angle = 2 * Math.sin(run * Math.PI / 4);
      } else if (intro < .62) {
        angle = -2.5 * Math.sin((intro - .46) / .16 * Math.PI);
      }
    } else if (f.move) {
      dx = attackReach(f.move, f.age);
    } else if (f.dash > 0) {
      const hop = f.dashDir === f.facing ? 3 : 9;
      dy = -hop * Math.sin((12 - f.dash) / 11 * Math.PI);
    } else if (f.y > 0 || f.vy > 0) {
      angle = 3.2 * Math.max(-1, Math.min(1, f.vy / 19));
    } else if (actor.landing && !f.stun && !f.dodge) {
      // Use the original bent-knee landing drawing, with its natural joint angles.
      frame = brasaClips.land[actor.landing > 2 ? 0 : 1];
    }
  }

  const fullBody = typeof frame === 'string';
  const motion = typeof frame === 'number' && frame >= BASE_COUNT;
  const key = fullBody ? FULL_BODY : motion ? MOTION : BASE;
  const cel = typeof frame === 'number' && motion ? String(frame - BASE_COUNT) : frame;
  const sprite = actor.sprite;
  if (sprite.texture.key !== key || sprite.frame.name !== cel) {
    sprite.setTexture(key, cel);
    if (fullBody) sprite.setOrigin(DRAWING.originX, DRAWING.originY);
    else sprite.setOrigin(HIP_AXIS / FRAME_WIDTH, FLOOR / FRAME_HEIGHT);
  }
  const scale = fullBody ? DRAWING.scale : SCALE;
  sprite.setPosition(g.x + dx * f.facing, g.y + dy);
  sprite.setScale(scale * f.facing, scale).setAngle(angle * f.facing);
  sprite.setAlpha(!ending && f.dodge > 10 ? .62 : 1);
  g.clear();
  if (!ending) effects(g, f, tick, intro);
}

function attackReach(move: NonNullable<Fighter['move']>, age: number) {
  const timing = MOVES[move];
  const extension = smooth(age / timing.startup);
  const recovery = 1 - smooth((age - timing.startup - timing.active) / timing.recovery);
  return (move === 'air' ? 3 : 6) * extension * recovery;
}
