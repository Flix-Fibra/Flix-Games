import type Phaser from 'phaser';
import { INTRO_FRAMES, MOVES, type Fighter } from './combat';

const BASE = 'brasa-cels';
const MOTION = 'brasa-motion';
const FOOTWORK = 'brasa-footwork';
const BASE_COUNT = 18;
const FRAME_WIDTH = 450;
const FRAME_HEIGHT = 384;
const FLOOR = 366;
const HIP_AXIS = 210;
const SCALE = 0.56;
const GAIT_DISTANCE = 72;
const GAIT_FRAMES = 32;
const GAIT_SCALE = SCALE / .70;
const GAIT_ORIGIN_X = (HIP_AXIS - 74) * .70 / 219;
const GAIT_ORIGIN_Y = (FLOOR - 28) * .70 / 238;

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

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };

type Actor = {
  sprite: Phaser.GameObjects.Image;
  shoulders: Phaser.GameObjects.Image;
  guard: Phaser.GameObjects.Image;
  previousX: number;
  lastTick: number;
  stride: number;
  walkingPose: boolean;
  lift: number;
  guardBlend: number;
  airborne: boolean;
  landing: number;
};
const actors = new WeakMap<Phaser.GameObjects.Graphics, Actor>();

export function preloadBrasa(scene: Phaser.Scene) {
  const art = import.meta.env.BASE_URL + 'art/brasa/';
  scene.load.spritesheet(BASE, art + 'poses.webp', { frameWidth: FRAME_WIDTH, frameHeight: FRAME_HEIGHT });
  scene.load.atlas(MOTION, art + 'motion.webp', art + 'motion.json');
  scene.load.atlas(FOOTWORK, art + 'footwork.webp', art + 'footwork.json');
}

function actorFor(graphics: Phaser.GameObjects.Graphics, x: number): Actor {
  let actor = actors.get(graphics);
  if (!actor) {
    const sprite = graphics.scene.add.image(0, 0, BASE, pose.ready).setDepth(5);
    sprite.setOrigin(HIP_AXIS / FRAME_WIDTH, FLOOR / FRAME_HEIGHT);
    const gaitLayer = (frame: string) => graphics.scene.add.image(0, 0, FOOTWORK, frame)
      .setOrigin(GAIT_ORIGIN_X, GAIT_ORIGIN_Y).setDepth(5).setVisible(false);
    const shoulders = gaitLayer('open-0'), guard = gaitLayer('guard-0');
    actor = { sprite, shoulders, guard, previousX: x, stride: 0, lastTick: -1,
      walkingPose: false, lift: 0, guardBlend: 0, airborne: false, landing: 0 };
    actors.set(graphics, actor);
    graphics.once('destroy', () => { sprite.destroy(); shoulders.destroy(); guard.destroy(); });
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

function bodyFrame(f: Fighter, intro: number | null) {
  if (intro !== null) return introFrame(intro);
  if (f.stun > 0) return f.block ? pose.guard : pose.hurt;
  if (f.move) return attackFrame(f);
  if (f.dash > 0) {
    if (f.dashDir === f.facing) return f.dash > 9 ? pose.runStart : f.dash > 3 ? pose.runStart + 5 : pose.brake;
    return f.dash > 9 ? pose.lowGuard : f.dash > 3 ? pose.walkUp : pose.guard;
  }
  if (f.dodge > 0) return pose.slide;
  if (f.y > 0 || f.vy > 0) {
    if (f.y < 1) return pose.squat;
    if (f.vy > 6) return pose.airRise;
    if (f.vy > -7) return pose.airChamber;
    return f.vy < -16 ? pose.airRise : pose.airFold;
  }
  if (f.crouch) return f.block ? pose.lowGuard : pose.squat;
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
  const grounded = intro === null && f.y === 0 && !f.vy && !f.stun && !f.move && !f.crouch && !f.dodge && !f.dash;
  if (actor.lastTick !== tick) {
    const elapsed = Math.max(1, Math.min(6, tick - actor.lastTick));
    const landed = actor.airborne && f.y === 0 && !f.vy && intro === null;
    actor.landing = landed ? 6 : Math.max(0, actor.landing - elapsed);
    actor.airborne = intro === null && (f.y > 0 || f.vy > 0);
    if (grounded && f.walking) {
      const travel = Math.max(-12 * elapsed, Math.min(12 * elapsed, f.x - actor.previousX)) * f.facing;
      actor.stride = (actor.stride + travel + GAIT_DISTANCE) % GAIT_DISTANCE;
      actor.walkingPose = true;
    } else if (!grounded && !f.dash) {
      actor.walkingPose = false;
      actor.stride = 0;
    }
    const liftTarget = f.walking ? 1 : 0;
    actor.lift += Math.sign(liftTarget - actor.lift) * Math.min(Math.abs(liftTarget - actor.lift), elapsed * .21);
    const guardTarget = f.block ? 1 : 0;
    actor.guardBlend += Math.sign(guardTarget - actor.guardBlend) * Math.min(Math.abs(guardTarget - actor.guardBlend), elapsed * .3);
  }
  actor.previousX = f.x;
  actor.lastTick = tick;

  const sprite = actor.sprite;
  if (grounded && actor.walkingPose) {
    const sample = actor.stride * GAIT_FRAMES / GAIT_DISTANCE;
    const nearest = Math.round(sample), cell = nearest % GAIT_FRAMES;
    // Correct sub-cel movement as well: the supporting sole stays at its world X.
    const residual = (nearest - sample) * GAIT_DISTANCE / GAIT_FRAMES;
    const x = g.x + residual * f.facing;
    const feet = 'feet-' + Math.round(actor.lift * 2) + '-' + cell;
    if (sprite.texture.key !== FOOTWORK || sprite.frame.name !== feet) {
      sprite.setTexture(FOOTWORK, feet).setOrigin(GAIT_ORIGIN_X, GAIT_ORIGIN_Y);
    }
    sprite.setPosition(x, g.y).setScale(GAIT_SCALE * f.facing, GAIT_SCALE).setAngle(0).setAlpha(1);
    const upper = (layer: Phaser.GameObjects.Image, frame: string, alpha: number) => {
      layer.setVisible(alpha > 0);
      if (alpha <= 0) return;
      if (layer.frame.name !== frame) layer.setFrame(frame).setOrigin(GAIT_ORIGIN_X, GAIT_ORIGIN_Y);
      layer.setPosition(x, g.y).setScale(GAIT_SCALE * f.facing, GAIT_SCALE).setAlpha(alpha);
    };
    upper(actor.shoulders, 'open-' + cell, 1 - actor.guardBlend);
    upper(actor.guard, 'guard-' + cell, actor.guardBlend);
    g.clear();
    return;
  }
  actor.shoulders.setVisible(false);
  actor.guard.setVisible(false);
  const frame = bodyFrame(f, intro);
  const motion = frame >= BASE_COUNT;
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
  } else if (f.dash > 0) {
    const travel = Math.sin((12 - f.dash) / 11 * Math.PI);
    const forward = f.dashDir === f.facing;
    angle = (forward ? 9 : -8) * travel;
    dy -= (forward ? 3 : 8) * travel;
    sy -= (f.dash < 4 ? .045 : .015) * travel;
  } else if (f.y > 0 || f.vy > 0) {
    angle = 3.2 * Math.max(-1, Math.min(1, f.vy / 19));
    sy += .025 * Math.min(1, Math.abs(f.vy) / 21);
  } else if (actor.landing && !f.stun && !f.dodge) {
    const weight = smooth(actor.landing / 6);
    sy -= .092 * weight;
    sx += .034 * weight;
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
