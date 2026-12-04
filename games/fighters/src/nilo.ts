import type Phaser from 'phaser';
import pivots from '../art-source/nilo/pivots.json';
import { numberedClips, movePreset, type AnimationPreset } from './animation-presets';
import { CROUCH_HEIGHT, MOVES, SHOT_SPEED, SPECIAL_PALMS, type Fighter, type FighterEnding, type Match, type Move } from './combat';

const texture = 'nilo-fighter';
const scale = .83;
const fxScale = 1.245;
// Each four-drawing special uses gather, charge, release and recovery.
const specialClips = {
  standing:  { first:0, gather:[-45,104], charge:[-54,108], recover:[32,148] },
  crouching: { first:4, gather:[-54,66], charge:[-71,78], recover:[28,100] },
  airborne:  { first:8, gather:[-56,68], charge:[-70,80], recover:[27,101] },
} as const;
// Trailing toes measured on the four dash drawings, relative to the combat anchor.
const dashSoles = {
  forward: [[-57,-9],[-84,-12],[-91,-10],[-91,-10]],
  back: [[43,-13],[1,-27],[10,-31],[50,-10]],
} as const;
const stride = { walk: 100, retreat: 76 } as const;
type Gait = keyof typeof stride;
export const niloClips = numberedClips(pivots);

export function preloadNilo(scene: Phaser.Scene) {
  const folder = import.meta.env.BASE_URL + 'art/nilo/clips/';
  scene.load.multiatlas(texture, folder + 'atlas.json', folder);
}

type Actor = {
  image: Phaser.GameObjects.Image;
  tick: number;
  x: number;
  phase: number;
  gait: Gait | null;
  settled: number;
  airborne: boolean;
  landed: number;
  lastRetreat: number;
};
const actors = new WeakMap<Phaser.GameObjects.Graphics, Actor>();

function frame(action: AnimationPreset, index: number) {
  const sequence = niloClips[action];
  return sequence[Math.min(sequence.length - 1, Math.max(0, index))]!;
}
function sample(action: AnimationPreset, fraction: number) {
  return frame(action, Math.floor(fraction * niloClips[action].length));
}
function loop(action: Gait, phase: number) {
  const count = niloClips[action].length;
  return frame(action, Math.round(phase * count) % count);
}

function updateMotion(actor: Actor, f: Fighter, tick: number) {
  if (actor.tick === tick) return;
  const elapsed = tick - actor.tick, distance = f.x - actor.x;
  const airborne = f.y > 0;
  if (elapsed < 0 || Math.abs(distance) > 32) {
    actor.gait = null;
    actor.landed = -100;
    actor.lastRetreat = -100;
  } else {
    if (actor.airborne && !airborne) actor.landed = tick;
    if (airborne || f.move || f.dash || f.dodge || f.stun || f.crouch || !f.hp) {
      actor.gait = null;
    } else if (f.walking && Math.abs(distance) > .01) {
      const gait = f.block ? 'retreat' : 'walk';
      if (actor.gait !== gait) actor.phase = 0;
      actor.gait = gait;
      const direction = gait === 'walk' ? f.facing : -f.facing;
      actor.phase = (actor.phase + distance * direction / stride[gait] + 1) % 1;
      actor.settled = 0;
    } else if (actor.gait) {
      actor.settled += elapsed;
      if (actor.settled >= 3) actor.gait = null;
    }
  }
  actor.x = f.x;
  actor.tick = tick;
  actor.airborne = airborne;
}

function attack(move: Move, age: number, stance: Fighter['specialStance'] = 'standing') {
  const action = movePreset[move], { startup, active, recovery } = MOVES[move];
  // Frame three of each strip is the full extension or projectile release.
  const first = move === 'special' ? specialClips[stance].first : 0;
  const length = move === 'special' ? 4 : niloClips[action].length;
  const hold = move === 'special' ? 7 : 2;
  if (age < startup) return frame(action, first + Math.floor(2 * age / startup));
  if (age < startup + active + hold) return frame(action, first + 2);
  const back = (age - startup - active - hold) / Math.max(1, recovery - hold);
  return frame(action, first + Math.min(length - 1, 3 + Math.floor(back * (length - 3))));
}

function jump(f: Fighter) {
  const phase = Math.min(1, Math.max(0, (22.5 - f.vy) / 45));
  return sample('jump', phase);
}

function endingFrame(actor: Actor, f: Fighter, ending: FighterEnding) {
  const {kind, age, groundedAge, finisher} = ending;
  const landedFromAir = groundedAge < age;
  if (kind === 'ko') {
    if (groundedAge < 0) return frame('ko', age < 6 ? 0 : 1);
    if (age < 5) return frame('ko', 0);
    if (groundedAge < (landedFromAir ? 4 : 12)) return frame('ko', 1);
    if (groundedAge < (landedFromAir ? 13 : 21)) return frame('ko', 2);
    return sample('ko', 1);
  }
  if (finisher && age <= 8) return attack(finisher.move, finisher.age + age * 2);
  if (groundedAge < 0) return jump(f);
  if (landedFromAir && groundedAge < 3) return sample('land', groundedAge / 3);
  if (ending.retreatDistance !== undefined) {
    actor.lastRetreat = age;
    return loop('retreat', ending.retreatDistance / stride.retreat);
  }
  const elapsed = kind === 'win' ? Math.min(groundedAge, age - actor.lastRetreat) : groundedAge;
  return sample(kind, elapsed / (kind === 'win' ? 38 : 30));
}

function crouchFrame(f: Fighter, match: Match) {
  const opponent = match.fighters[0] === f ? 1 : 0;
  let lowering = false;
  for (const shot of match.shots) {
    const height = shot.y - f.y;
    // The approved guard is 138 px tall. Tuck only under a shot crossing
    // the space between its head and the top of the deep crouch.
    if (shot.owner !== opponent || height <= CROUCH_HEIGHT || height > 158) continue;
    const distance = (f.x - shot.x) * shot.dir;
    // Include the leading edge on approach and the visible tail on departure.
    const outsidePass = Math.max(distance - 92, -128 - distance);
    if (outsidePass <= 0) return frame('crouch', 2);
    if (outsidePass <= 4 * SHOT_SPEED) lowering = true;
  }
  return frame('crouch', lowering ? 3 : 1);
}

function selectFrame(actor: Actor, f: Fighter, match: Match, intro: number | null, ending?: FighterEnding) {
  const tick = match.tick;
  if (ending) return endingFrame(actor, f, ending);
  actor.lastRetreat = -100;
  if (intro !== null) return sample('intro', intro);
  if (f.hp <= 0) return sample('ko', 1);
  if (f.stun > 0) return f.block ? sample('guard', 1) : sample('hit', f.stun > 10 ? 0 : 1);
  if (f.move) return attack(f.move, f.age, f.specialStance);
  if (f.dash) return sample(f.dashDir === f.facing ? 'dash-forward' : 'dash-back', (12 - f.dash) / 12);
  if (f.dodge) return sample('dodge', (20 - f.dodge) / 20);
  if (f.y > 0) return jump(f);
  if (f.crouch) return crouchFrame(f, match);
  if (tick - actor.landed < 5) return sample('land', (tick - actor.landed) / 5);
  if (actor.gait) return loop(actor.gait, actor.phase);
  if (f.block) return sample('guard', (tick % 36) / 36);
  const breath = (1 - Math.cos((tick % 48) * Math.PI / 24)) / 2;
  return sample('idle', breath);
}

function sparks(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, tick: number, power: number) {
  // Short forked arcs follow the palms. Their silhouettes stay inside the respective pose.
  const phase = Math.floor(tick / 3) * 0.73;
  for (let i = 0; i < 4; i++) {
    const a = phase + i * Math.PI / 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    const bend = 5 + 3 * Math.sin(a * 7);
    g.lineStyle(2, 0x70f3ff, power);
    g.beginPath();
    g.moveTo(x + dx * radius, y + dy * radius);
    g.lineTo(x + dx * radius * 0.66 - dy * bend, y + dy * radius * 0.66 + dx * bend);
    g.lineTo(x + dx * radius * 0.46, y + dy * radius * 0.46);
    g.lineTo(x + dx * 4, y + dy * 4);
    g.strokePath();
  }
  g.fillStyle(0xc4faff, 0.65 * power);
  g.fillCircle(x, y, 2.8);
}

function paintElectricity(g: Phaser.GameObjects.Graphics, f: Fighter, tick: number, intro: number | null) {
  if (intro !== null) {
    if (intro > .18 && intro < .46) sparks(g, 13, -126, 10, tick, 0.42);
    return;
  }
  if (f.dash > 0) {
    const age = 12 - f.dash;
    if (age < 2 || age > 9) return;
    const forward = f.dashDir === f.facing;
    const dir = forward ? 1 : -1;
    const soles = forward ? dashSoles.forward : dashSoles.back;
    const [toeX, toeY] = soles[Math.floor(age / 3)]!;
    const heel = toeX / fxScale, y = toeY / fxScale;
    const power = Math.sin(Math.PI * (age - 1) / 9);
    const length = 12 + 28 * power;
    g.lineStyle(1.8, 0x88f2ff, 0.82 * power);
    g.beginPath();
    g.moveTo(heel, y);
    g.lineTo(heel - dir * length * .45, y + 4);
    g.lineTo(heel - dir * length * .33, y - 2);
    g.lineTo(heel - dir * length, y + 3);
    g.strokePath();
    return;
  }
  if (f.move !== 'special') return;
  const anchors = specialClips[f.specialStance];
  const release = MOVES.special.startup;
  if (f.age < release) {
    const amount = f.age / release;
    const [x,y] = amount < .5 ? anchors.gather : anchors.charge;
    sparks(g, x / fxScale, -y / fxScale, 8 + amount * 24, tick, 0.4 + amount * 0.6);
    return;
  }
  const age = f.age - release;
  const hold = MOVES.special.active + 7;
  if (age < hold) {
    const palm = SPECIAL_PALMS.nilo[f.specialStance];
    const x = palm.x / fxScale, y = -palm.y / fxScale;
    const alpha = 1 - age / hold;
    g.lineStyle(3, 0xc1fcff, alpha);
    g.strokeEllipse(x, y, 8 + age * 2.3, 18 + age * 3);
    sparks(g, x, y, 16 + age * 1.5, tick, alpha);
  } else if (age < 24) {
    const [x,y] = anchors.recover;
    sparks(g, x / fxScale, -y / fxScale, 10, tick, 0.55 * (24 - age) / (24 - hold));
  }
}


export function paintNilo(g: Phaser.GameObjects.Graphics, f: Fighter, match: Match, intro: number | null, ending?: FighterEnding) {
  const tick = match.tick;
  let actor = actors.get(g);
  if (!actor) {
    const image = g.scene.add.image(0, 0, texture, frame('idle', 0)).setDepth(5);
    actor = {image, tick, x: f.x, phase: 0, gait: null, settled: 0, airborne: false, landed: -100, lastRetreat: -100};
    actors.set(g, actor);
    g.once('destroy', image.destroy, image);
  }
  updateMotion(actor, f, tick);
  const name = selectFrame(actor, f, match, intro, ending);
  if (actor.image.frame.name !== name) actor.image.setFrame(name);
  actor.image.setVisible(g.visible).setPosition(g.x, g.y).setScale(f.facing * scale, scale).setAlpha(g.alpha);

  g.clear().setDepth(7).setScale(f.facing * fxScale, fxScale);
  if (!ending) paintElectricity(g, f, tick, intro);
}
