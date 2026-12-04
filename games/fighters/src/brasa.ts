import type Phaser from 'phaser';
import { SPECIAL_PALMS, INTRO_FRAMES, MOVES, type Fighter, type FighterEnding, type Match, type Move } from './combat';
import { movePreset, type AnimationPreset } from './animation-presets';
import { brasaClips } from './brasa-clips';

import { castChargeBeat, castFrame } from './special-choreography';
import { hideHeldSpecial, paintHeldSpecial } from './special-art';

const texture = 'brasa-fighter';
const SCALE = .8;
const stride = { walk: 60, retreat: 50 };
// Palms measured on the individual drawings, in arena pixels from the foot pivot.
const palms = {
  standing:  [[-13,79], [60,180], [49,114], [6,119], [54,134]],
  crouching: [[-7,52], [45,150], [43,89], [4,92], [47,106]],
  airborne:  [[-2,57], [52,150], [51,90], [11,94], [52,109]],
} as const;
type Gait = keyof typeof stride;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
const fraction = (action: AnimationPreset, t: number) =>
  frame(action, Math.floor(clamp(t) * brasaClips[action].length));
function frame(action: AnimationPreset, i = 0) {
  const clip = brasaClips[action];
  return clip[Math.min(clip.length - 1, Math.max(0, i))]!;
}

export function preloadBrasa(scene: Phaser.Scene) {
  const folder = import.meta.env.BASE_URL + 'art/brasa/clips/';
  scene.load.multiatlas(texture, folder + 'atlas.json', folder);
}

type Actor = {
  sprite: Phaser.GameObjects.Image;
  previousX: number;
  lastTick: number;
  distance: number;
  gait: Gait | null;
  settling: number;
  airborne: boolean;
  landing: number;
  riseTicks: number;
};
const actors = new WeakMap<Phaser.GameObjects.Graphics, Actor>();

function actorFor(g: Phaser.GameObjects.Graphics, x: number): Actor {
  let actor = actors.get(g);
  if (!actor) {
    const sprite = g.scene.add.image(0, 0, texture, frame('idle')).setDepth(5);
    actor = {sprite, previousX:x, lastTick:-1, distance:0, gait:null, settling:0, airborne:false, landing:0, riseTicks:0};
    actors.set(g, actor);
    g.once('destroy', () => sprite.destroy());
  }
  return actor;
}

export function brasaEntryOffset(progress: number) {
  const t = clamp(progress);
  if (t < .46) return -406 + 355 * t / .46;
  const slide = clamp((t - .46) / .134);
  return -51 * (1 - slide) ** 2;
}

function introFrame(t: number) {
  const runFrames = 6;
  if (t < .46) return frame('intro', Math.floor(t * INTRO_FRAMES / 3.5) % runFrames);
  if (t < .55) return frame('intro', 6); // slide
  if (t < .62) return frame('intro', 7); // brake
  if (t < .70) return frame('intro', 8); // hands meet
  if (t < .79) return frame('intro', 9); // bow
  return frame('intro', t < .93 ? 10 : 11);
}

function attackFrame(move: Move, age: number, stance: Fighter['specialStance'] = 'standing') {
  const action = movePreset[move], {startup, active, recovery} = MOVES[move];
  if (move === 'special') return frame('special', castFrame(stance, age));
  const length = brasaClips[action].length;
  if (age < startup) return frame(action, Math.floor(age * 2 / startup));
  const after = age - startup, hold = active + 2;
  if (after < hold) return frame(action, 2);
  const rest = (after - hold) / Math.max(1, recovery - 2);
  return frame(action, Math.min(length - 1, 3 + Math.floor(rest * (length - 3))));
}

function jumpFrame(f: Fighter) {
  return fraction('jump', (22.5 - f.vy) / 45);
}

function endingFrame(f: Fighter, ending: FighterEnding) {
  const {age, kind, groundedAge, finisher} = ending;
  if (kind === 'ko') {
    if (groundedAge < 0) return frame('ko', age < 7 ? 0 : 1);
    const fallAge = groundedAge + (age > groundedAge ? 13 : 0);
    return frame('ko', fallAge < 6 ? 0 : fallAge < 15 ? 1 : fallAge < 25 ? 2 : brasaClips.ko.length - 1);
  }
  if (finisher && age < 10) return attackFrame(finisher.move, finisher.age + age * 2);
  if (groundedAge < 0) return jumpFrame(f);
  if (kind === 'win' && ending.retreatDistance !== undefined) {
    return gaitFrame('retreat', ending.retreatDistance);
  }
  return fraction(kind, groundedAge / (kind === 'win' ? 38 : 32));
}

function gaitFrame(gait: Gait, distance: number) {
  const clip = brasaClips[gait];
  const phase = Math.round(distance / stride[gait] * clip.length);
  return clip[(phase % clip.length + clip.length) % clip.length]!;
}

function bodyFrame(f: Fighter, actor: Actor, tick: number) {
  if (f.stun) return fraction(f.block ? 'guard' : 'hit', f.stun > 10 ? 0 : 1);
  if (f.move) return attackFrame(f.move, f.age, f.specialStance);
  if (f.y > 0 && f.dash) return frame('jump', f.dash > 8 ? 1 : f.dash > 3 ? 2 : 3);
  if (f.dash) return fraction(f.dashDir === f.facing ? 'dash-forward' : 'dash-back', (12 - f.dash) / 12);
  if (f.dodge) return fraction('dodge', (20 - f.dodge) / 20);
  if (f.y > 0) return jumpFrame(f);
  if (f.crouch) return frame('crouch', 1);
  if (actor.riseTicks) return frame('crouch', 0);
  if (actor.landing) return fraction('land', 1 - actor.landing / 5);
  if (f.block) return fraction('guard', (tick % 36) / 36);
  return fraction('idle', (1 - Math.cos((tick % 48) * Math.PI / 24)) / 2);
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
    } else if (intro >= .79 && intro < .93) {
      paintEmbers(g, 57, -155, tick, Math.sin((intro - .79) / .14 * Math.PI), false);
    }
    return;
  }
  if (f.move !== 'special') return;
  const stance = f.specialStance;
  const palm = SPECIAL_PALMS.brasa[stance];
  const release = MOVES.special.startup;
  if (f.age < release) {
    const beat = castChargeBeat(f.age);
    // At the instant the phoenix leaves the palms its leading beak takes over
    // from its breast as the flight anchor. Both drawings meet in world space.
    const [x, y] = beat === 5 ? [palm.x - 22, palm.y] : palms[stance][beat]!;
    const progress = smooth((f.age / release - .46) / .48);
    paintEmbers(g, x, -y, f.age, .24 + .63 * f.age / release, false);
    paintHeldSpecial(g, 'brasa', g.x + f.facing * x, g.y - y, f.facing, progress, f.age);
  } else if (f.age < release + 8) {
    paintEmbers(g, palm.x, -palm.y, f.age, 1 - (f.age - release) / 10, true);
  }
}

export function paintBrasa(g: Phaser.GameObjects.Graphics, f: Fighter, match: Match, intro: number | null, ending?: FighterEnding) {
  const tick = match.tick;
  const actor = actorFor(g, f.x);
  const neutral = intro === null && !ending && !f.y && !f.vy && !f.stun && !f.move && !f.dash && !f.dodge && !f.crouch;
  if (actor.lastTick !== tick) {
    const elapsed = Math.max(1, Math.min(6, tick - actor.lastTick));
    actor.landing = actor.airborne && !f.y && intro === null ? 5 : Math.max(0, actor.landing - elapsed);
    actor.airborne = f.y > 0;
    // The deep pose starts with the dodge. Use the taller drawing on the way up.
    actor.riseTicks = f.crouch && !f.move ? 4 : Math.max(0, actor.riseTicks - elapsed);
    if (neutral && f.walking) {
      const gait = f.block ? 'retreat' : 'walk';
      if (gait !== actor.gait) actor.distance = 0;
      const step = (f.x - actor.previousX) * f.facing * (gait === 'walk' ? 1 : -1);
      actor.distance = (actor.distance + Math.max(-12 * elapsed, Math.min(12 * elapsed, step)) + stride[gait]) % stride[gait];
      actor.gait = gait;
      actor.settling = 3;
    } else {
      actor.settling = neutral ? Math.max(0, actor.settling - elapsed) : 0;
      if (!actor.settling) actor.gait = null;
    }
    actor.lastTick = tick;
  }
  actor.previousX = f.x;

  let name: string, dx = 0;
  if (ending) {
    name = endingFrame(f, ending);
  } else if (intro !== null) {
    name = introFrame(intro);
    dx = brasaEntryOffset(intro);
  } else if (neutral && actor.gait && !actor.landing) {
    name = gaitFrame(actor.gait, actor.distance);
  } else {
    name = bodyFrame(f, actor, tick);
  }
  if (actor.sprite.frame.name !== name) actor.sprite.setFrame(name);
  actor.sprite.setVisible(g.visible).setPosition(g.x + dx * f.facing, g.y).setScale(SCALE * f.facing, SCALE).setAlpha(g.alpha);
  hideHeldSpecial(g);
  g.clear();
  if (!ending) effects(g, f, tick, intro);
}
