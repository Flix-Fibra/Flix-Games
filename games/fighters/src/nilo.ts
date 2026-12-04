import type Phaser from 'phaser';
import { MOVES, type Fighter, type FighterEnding, type Move } from './combat';

const sheets = ['poses', 'motion', 'technique', 'stance', 'footwork', 'endings'] as const;
const textureKeys = sheets.map(name => 'nilo-art-' + name);
const cellWidth = 378;
const cellHeight = 315;
const artScale = 0.83;
const specialEffectScale = 1.245;
const footX = 148.5 / cellWidth;
const footY = 301.5 / cellHeight;
const gaitFrames = 8;
const forwardStride = 100;
const guardStride = 76;
// Each phase is one complete drawing, held through its associated simulation ticks.
const dashTimeline = [0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3];

// All sheets share a single registration point: pelvis line on X, planted foot on Y.
enum Cel {
  Stand, Bow, Ready, Stride, Windup, Jab, Chamber, Kick, Guard, Hit, Crouch, Sweep,
  Gather, Charge, Discharge, Recover, StepWide, StepClose, StepPass, StepLong, Air, Dodge, Down, Win,
  LeadHeel, ShiftWeight, FootPass, RearPush, LowPivot, LowCoil, LowReach, LowExtend,
  Lift, AirCoil, AirReach, AirExtend, AirFollow, AirFold, Land, Rise,
  SaluteLift, SalutePress, BowBegin, BowDeep, BowReturn, SaluteUp, OpenStance, Settle,
  JabWind, JabRotate, JabReach, JabExtend, KickShift, KickChamber, KickReach, KickExtend,
  IdleReady, IdleExtend, IdleShift, IdleReturn, GuardReach, GuardSet, GuardClose, GuardOpen,
  Walk, Retreat = Walk + 8, DashForward = Retreat + 8, DashBack = DashForward + 4,
  Recoil = DashBack + 4, Fall, GroundImpact, GroundRest, Winded, Kneel, Salute, Victory,
}

interface AnimationState {
  image: Phaser.GameObjects.Image;
  lastCel: Cel | null;
  x: number;
  phase: number;
  guardedStep: boolean;
  gaitCel: Cel | null;
  settleTicks: number;
  wasAirborne: boolean;
  landedAt: number;
  lastRetreatAge: number;
  lastTick: number;
}
const instances = new WeakMap<Phaser.GameObjects.Graphics, AnimationState>();
const bowCycle = [Cel.SaluteLift, Cel.SalutePress, Cel.BowBegin, Cel.BowDeep];
const riseCycle = [Cel.BowReturn, Cel.SaluteUp, Cel.OpenStance, Cel.Settle];
const jab = [Cel.JabWind, Cel.JabRotate, Cel.JabReach, Cel.JabExtend];
const kick = [Cel.KickShift, Cel.KickChamber, Cel.KickReach, Cel.KickExtend];
const sweep = [Cel.LowPivot, Cel.LowCoil, Cel.LowReach, Cel.LowExtend];
const air = [Cel.Lift, Cel.AirCoil, Cel.AirReach, Cel.AirExtend];
const idleCycle = [Cel.IdleReady, Cel.IdleExtend, Cel.IdleShift, Cel.IdleReturn];
const firstCelOfSheet = [Cel.Stand, Cel.LeadHeel, Cel.SaluteLift, Cel.IdleReady, Cel.Walk, Cel.Recoil];

export function preloadNilo(scene: Phaser.Scene) {
  sheets.forEach((name, index) => {
    scene.load.spritesheet(textureKeys[index]!, import.meta.env.BASE_URL + 'art/nilo/' + name + '.webp',
      { frameWidth: cellWidth, frameHeight: cellHeight });
  });
}

function sample(cels: readonly Cel[], progress: number) {
  return cels[Math.min(cels.length - 1, Math.floor(Math.max(0, progress) * cels.length))]!;
}

function introCel(progress: number) {
  if (progress < 0.12) return Cel.Stand;
  if (progress < 0.35) return sample(bowCycle, (progress - 0.12) / 0.23);
  if (progress < 0.46) return Cel.BowDeep;
  if (progress < 0.76) return sample(riseCycle, (progress - 0.46) / 0.30);
  return Cel.Settle;
}

function attackCel(move: Move, age: number, crouching = false): Cel {
  const timing = MOVES[move];
  const sinceContact = age - timing.startup;
  if (move === 'special') {
    if (sinceContact < 0) return age < timing.startup * 0.34 ? Cel.Gather : Cel.Charge;
    if (sinceContact < timing.active + 7) return Cel.Discharge;
    return sinceContact < timing.recovery * 0.70 ? Cel.Recover : Cel.JabWind;
  }
  const poses = move === 'punch' ? jab : move === 'kick' ? kick : move === 'low' ? sweep : air;
  if (sinceContact < 0) return poses[Math.min(2, Math.floor(3 * age / timing.startup))]!;
  if (sinceContact < timing.active + 2) return poses[3]!;
  const recovery = (sinceContact - timing.active - 2) / Math.max(1, timing.recovery - 2);
  if (move === 'air') return recovery < 0.36 ? Cel.AirFollow : Cel.AirFold;
  if (move === 'low' && recovery > 0.68) return crouching ? Cel.LowPivot : Cel.Land;
  return poses[Math.max(0, 2 - Math.floor(recovery * 3))]!;
}

// The walk and retreat have separate sets of full-body drawings. Distance controls
// their cadence; the retreat keeps both hands in guard through the entire back step.
function updateFootwork(s: AnimationState, f: Fighter, dx: number, ticks: number) {
  if (f.y > 0.1 || f.move || f.dodge || f.dash || f.stun || f.crouch || !f.hp) {
    s.gaitCel = null;
    return;
  }
  if (f.walking && Math.abs(dx) > 0.01) {
    if (s.gaitCel === null || s.guardedStep !== f.block) s.phase = f.block ? 0 : 0.25;
    s.guardedStep = f.block;
    const advance = dx * f.facing * (f.block ? -1 / guardStride : 1 / forwardStride);
    s.phase = (s.phase + advance + 1) % 1;
    s.gaitCel = (f.block ? Cel.Retreat : Cel.Walk) + Math.round(s.phase * gaitFrames) % gaitFrames;
    s.settleTicks = 0;
    return;
  }
  if (s.gaitCel === null) return;
  // After release, finish lowering the free foot to the closest grounded drawing.
  const grounded = s.guardedStep ? [0, 4] : [2, 7];
  const current = s.phase * gaitFrames;
  const offsets = grounded.map(step => (step - current + 12) % gaitFrames - 4);
  const delta = Math.abs(offsets[0]!) < Math.abs(offsets[1]!) ? offsets[0]! : offsets[1]!;
  if (Math.abs(delta) < 0.001) {
    s.settleTicks += ticks;
    if (s.settleTicks >= 2) s.gaitCel = null;
    return;
  }
  const step = Math.sign(delta) * Math.min(Math.abs(delta), ticks / 2);
  s.phase = ((current + step + gaitFrames) % gaitFrames) / gaitFrames;
  s.gaitCel = (s.guardedStep ? Cel.Retreat : Cel.Walk) + Math.round(s.phase * gaitFrames) % gaitFrames;
}

function updateMotion(state: AnimationState, f: Fighter, tick: number) {
  const ticks = tick - state.lastTick;
  if (ticks === 0) return;
  const airborne = f.y > 0.1;
  const dx = f.x - state.x;
  if (ticks < 0 || Math.abs(dx) > 32) {
    state.gaitCel = null;
    state.landedAt = -100;
  } else {
    if (state.wasAirborne && !airborne) state.landedAt = tick;
    updateFootwork(state, f, dx, ticks);
  }
  state.wasAirborne = airborne;
  state.lastTick = tick;
  state.x = f.x;
}

function flightCel(f: Fighter): Cel {
  if (f.vy > 13) return Cel.Lift;
  return f.vy < -13 ? Cel.AirFold : Cel.Air;
}

function endingCel(state: AnimationState, f: Fighter, ending: FighterEnding): Cel {
  const {age, groundedAge, finisher} = ending;
  const arrivedFromAir = groundedAge < age;
  if (ending.kind === 'ko') {
    if (groundedAge < 0) return age < 6 ? Cel.Recoil : Cel.Fall;
    if (age < 5) return Cel.Recoil;
    if (groundedAge < (arrivedFromAir ? 4 : 12)) return Cel.Fall;
    return groundedAge < (arrivedFromAir ? 13 : 21) ? Cel.GroundImpact : Cel.GroundRest;
  }
  if (finisher && age <= 8) return attackCel(finisher.move, finisher.age + age * 2);
  if (groundedAge < 0) return flightCel(f);
  if (arrivedFromAir && groundedAge < 3) return Cel.Land;
  if (ending.kind === 'win') {
    if (ending.retreatDistance !== undefined) {
      state.lastRetreatAge = age;
      return Cel.Retreat + Math.round(ending.retreatDistance / guardStride * gaitFrames) % gaitFrames;
    }
    return groundedAge < 25 || age - state.lastRetreatAge < 18 ? Cel.Salute : Cel.Victory;
  }
  if (ending.kind === 'loss' && groundedAge >= 16) return Cel.Kneel;
  return Cel.Winded;
}

function selectCel(state: AnimationState, f: Fighter, tick: number, intro: number | null, ending?: FighterEnding): Cel {
  if (ending) return endingCel(state, f, ending);
  state.lastRetreatAge = -100;
  if (f.hp <= 0) return Cel.GroundRest;
  if (intro !== null) return introCel(intro);
  if (f.stun > 0) return f.block ? Cel.Guard : Cel.Hit;
  if (f.move) return attackCel(f.move, f.age, f.crouch);
  if (f.dash > 0) {
    const forward = f.dashDir === f.facing;
    const phase = dashTimeline[Math.max(0, dashTimeline.length - f.dash)]!;
    return (forward ? Cel.DashForward : Cel.DashBack) + phase;
  }
  if (f.dodge > 0) return Cel.Dodge;
  if (f.y > 0.1) return flightCel(f);
  if (f.crouch) return Cel.LowPivot;
  const sinceLanding = tick - state.landedAt;
  if (sinceLanding < 3) return Cel.Land;
  if (sinceLanding < 6 && state.gaitCel === null) return Cel.Rise;
  if (state.gaitCel !== null) return state.gaitCel;
  if (f.block) return Cel.GuardSet;
  return idleCycle[Math.floor(tick / 8) % idleCycle.length]!;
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

function paintElectricity(g: Phaser.GameObjects.Graphics, f: Fighter, pose: Cel, tick: number, intro: number | null) {
  if (intro !== null) {
    if (pose === Cel.SalutePress || pose === Cel.BowBegin) sparks(g, 13, -126, 10, tick, 0.42);
    return;
  }
  if (f.dash > 0) {
    const age = dashTimeline.length - f.dash;
    if (age < 2 || age > 9) return;
    const forward = f.dashDir === f.facing;
    const dir = forward ? 1 : -1;
    const heel = forward ? -56 : 64;
    const power = Math.sin(Math.PI * (age - 1) / 9);
    const length = 12 + 28 * power;
    g.lineStyle(1.8, 0x88f2ff, 0.82 * power);
    g.beginPath();
    g.moveTo(heel, -8);
    g.lineTo(heel - dir * length * .45, -4);
    g.lineTo(heel - dir * length * .33, -10);
    g.lineTo(heel - dir * length, -5);
    g.strokePath();
    return;
  }
  if (f.move !== 'special') return;
  const release = MOVES.special.startup;
  if (f.age < release) {
    const amount = f.age / release;
    sparks(g, pose === Cel.Charge ? -20 : -18, -87, 8 + amount * 24, tick, 0.4 + amount * 0.6);
    return;
  }
  const age = f.age - release;
  if (age < 11) {
    const alpha = 1 - age / 11;
    g.lineStyle(3, 0xc1fcff, alpha);
    g.strokeEllipse(76, -118, 8 + age * 2.3, 18 + age * 3);
    sparks(g, 76, -118, 16 + age * 1.5, tick, alpha);
  } else if (pose === Cel.Recover && age < 24) {
    sparks(g, 36, -106, 10, tick, 0.55 * (24 - age) / 13);
  }
}


function stateFor(g: Phaser.GameObjects.Graphics, f: Fighter, tick: number): AnimationState {
  const existing = instances.get(g);
  if (existing) return existing;
  const image = g.scene.add.image(0, 0, textureKeys[0]!).setOrigin(footX, footY).setDepth(5);
  const state = { image, lastCel: null, x: f.x, phase: 0.25, guardedStep: false,
    gaitCel: null, settleTicks: 0, wasAirborne: false, landedAt: -100, lastRetreatAge: -100, lastTick: tick };
  instances.set(g, state);
  g.once('destroy', image.destroy, image);
  return state;
}

/** Draw using the fighter's facing transform and shared foot pivot. */
export function paintNilo(g: Phaser.GameObjects.Graphics, f: Fighter, tick: number, intro: number | null, ending?: FighterEnding) {
  g.clear();
  const state = stateFor(g, f, tick);
  updateMotion(state, f, tick);
  const cel = selectCel(state, f, tick, intro, ending);
  const image = state.image;
  if (state.lastCel !== cel) {
    let sheet = firstCelOfSheet.length - 1;
    while (cel < firstCelOfSheet[sheet]!) sheet--;
    const first = firstCelOfSheet[sheet]!;
    image.setTexture(textureKeys[sheet]!, cel - first);
    state.lastCel = cel;
  }

  // All action, landing and ending poses retain their drawn proportions.
  let punchAge = f.move === 'punch' ? f.age : null;
  if (ending?.finisher?.move === 'punch' && ending.age <= 8) punchAge = ending.finisher.age + ending.age * 2;
  const reach = punchAge === null ? 0 : Math.max(0, 1 - Math.abs(punchAge - MOVES.punch.startup) / 5);
  image.setVisible(g.visible).setPosition(g.x + g.scaleX * reach * 4, g.y)
    .setScale(g.scaleX * artScale, g.scaleY * artScale).setAlpha(g.alpha);
  g.setDepth(7);
  // Charge graphics use combat coordinates, independently of the native-resolution sheet.
  g.setScale(f.facing * specialEffectScale, specialEffectScale);
  if (!ending) paintElectricity(g, f, cel, tick, intro);
}
