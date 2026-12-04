import type Phaser from 'phaser';
import pivots from '../art-source/nilo/pivots.json';
import { numberedClips, movePreset, type AnimationPreset } from './animation-presets';
import { CROUCH_HEIGHT, MOVES, SHOT_SPEED, SPECIAL_PALMS, type Fighter, type FighterEnding, type Match, type Move } from './combat';

import { castChargeBeat, castFrame } from './special-choreography';
import { hideHeldSpecial, paintHeldSpecial } from './special-art';

const texture = 'nilo-fighter';
const scale = .83;
const fxScale = 1.245;
// Charge at the touching palms, then at the opening. Grip and draw-back
// anchors are on the rear hand so the front arm can sight the throw.
const handAnchors = {
  standing:  [[-45,104], [17,134], [1,122], [-34,150], [-34,171]],
  crouching: [[-54,66], [16,90], [1,79], [-30,109], [-31,126]],
  airborne:  [[-56,68], [19,98], [5,86], [-25,115], [-27,131]],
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
  fingers: Phaser.GameObjects.Image;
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
  if (move === 'special') return frame('special', castFrame(stance, age));
  const length = niloClips[action].length;
  if (age < startup) return frame(action, Math.floor(2 * age / startup));
  if (age < startup + active + 2) return frame(action, 2);
  const back = (age - startup - active - 2) / Math.max(1, recovery - 2);
  return frame(action, Math.min(length - 1, 3 + Math.floor(back * (length - 3))));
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
  if (f.y > 0 && f.dash) return frame('jump', f.dash > 8 ? 1 : f.dash > 3 ? 2 : 3);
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
    const [toeX, toeY] = f.y > 0 ? [-25, -47] : soles[Math.floor(age / 3)]!;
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
  const palm = SPECIAL_PALMS.nilo[f.specialStance];
  const release = MOVES.special.startup;
  if (f.age < release) {
    const amount = f.age / release;
    const beat = castChargeBeat(f.age);
    // Carry the grip with the right hand through the entire throw. On the
    // release frame the flying spear inherits precisely this grip position.
    const [x,y] = beat === 5 ? [palm.x, palm.y] : handAnchors[f.specialStance][beat]!;
    if (beat < 5) sparks(g, x / fxScale, -y / fxScale, 5 + amount * 7, f.age, .32 + amount * .38);
    const betweenPalms = beat === 2;
    const growth = betweenPalms ? (amount - .26) * 1.7 : Math.max(0, Math.min(1, (amount - .15) / .52));
    const angle = beat < 3 ? -8 : beat === 3 ? 6 : beat === 4 ? -48 : 0;
    paintHeldSpecial(g, 'nilo', g.x + f.facing * x, g.y - y, f.facing, growth, f.age, angle, betweenPalms);
    if (betweenPalms) {
      // A narrow electric arc outlines the forming shaft against the blue wrap.
      const reach = (10 + 57 * growth) / fxScale;
      const cx = x / fxScale, cy = -y / fxScale;
      const flicker = f.age % 4 < 2 ? 3 : -3;
      g.lineStyle(3, 0x229de8, .9).lineBetween(cx - reach, cy + 2, cx + reach, cy - 2);
      g.lineStyle(1.4, 0xe9ffff, 1).beginPath().moveTo(cx - reach, cy + 2)
        .lineTo(cx - reach * .3, cy + flicker).lineTo(cx + reach * .2, cy - flicker)
        .lineTo(cx + reach, cy - 2).strokePath();
    }
    return;
  }
  const age = f.age - release;
  const hold = MOVES.special.active + 7;
  if (age < hold) {
    const x = palm.x / fxScale, y = -palm.y / fxScale;
    const alpha = 1 - age / hold;
    const drift = age * 2;
    g.lineStyle(1.5, 0xb8faff, alpha * .8);
    g.lineBetween(x + 3 + drift, y - 6, x + 20 + drift, y - 7);
    g.lineBetween(x + 9 + drift, y + 6, x + 26 + drift, y + 5);
  }
}


export function paintNilo(g: Phaser.GameObjects.Graphics, f: Fighter, match: Match, intro: number | null, ending?: FighterEnding) {
  const tick = match.tick;
  let actor = actors.get(g);
  if (!actor) {
    const image = g.scene.add.image(0, 0, texture, frame('idle', 0)).setDepth(5);
    const fingers = g.scene.add.image(0, 0, texture, frame('idle', 0)).setDepth(9).setVisible(false);
    actor = {image, fingers, tick, x: f.x, phase: 0, gait: null, settled: 0, airborne: false, landed: -100, lastRetreat: -100};
    actors.set(g, actor);
    g.once('destroy', image.destroy, image);
    g.once('destroy', fingers.destroy, fingers);
  }
  updateMotion(actor, f, tick);
  const name = selectFrame(actor, f, match, intro, ending);
  if (actor.image.frame.name !== name) actor.image.setFrame(name);
  actor.image.setVisible(g.visible).setPosition(g.x, g.y).setScale(f.facing * scale, scale).setAlpha(g.alpha);
  const gripBeat = f.move === 'special' && !ending ? castChargeBeat(f.age) : -1;
  const gripping = gripBeat === 3 || gripBeat === 4;
  actor.fingers.setVisible(gripping && g.visible);
  if (gripping) {
    // Only these knuckles cross the shaft. The torso and arm stay behind it.
    const [x, y] = handAnchors[f.specialStance][gripBeat]!;
    actor.fingers.setFrame(name).setPosition(g.x, g.y).setScale(f.facing * scale, scale)
      .setCrop(Math.round(actor.image.displayOriginX + x / scale) - 7,
        Math.round(actor.image.displayOriginY - y / scale) - 8, 14, 12);
  }

  hideHeldSpecial(g);
  g.clear().setDepth(7).setScale(f.facing * fxScale, fxScale);
  if (!ending) paintElectricity(g, f, tick, intro);
}
