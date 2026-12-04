import type Phaser from 'phaser';
import { MOVES, type Fighter } from './combat';

const sheets = ['poses', 'motion', 'technique', 'stance', 'footwork'] as const;
const textureKeys = sheets.map(name => 'nilo-art-' + name);
const cellWidth = 378;
const cellHeight = 315;
const artScale = 0.83;
const specialEffectScale = 1.245;
const footX = 148.5 / cellWidth;
const footY = 301.5 / cellHeight;
const gaitCell = { width: 304, height: 272, pivotX: 148.5, pivotY: 267.5 };
const gaitFrames = 24;
const framesPerStance = 32;
const forwardStride = 114;
const guardStride = 84;
// Opening compression, extension, hang, catch, then release over the 12 simulation ticks.
const dashTimeline = [0, 1, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7];

// All sheets share a single registration point: pelvis line on X, planted foot on Y.
enum Cel {
  Stand, Bow, Ready, Stride, Windup, Jab, Chamber, Kick, Guard, Hit, Crouch, Sweep,
  Gather, Charge, Discharge, Recover, StepWide, StepClose, StepPass, StepLong, Air, Dodge, Down, Win,
  LeadHeel, ShiftWeight, FootPass, RearPush, LowPivot, LowCoil, LowReach, LowExtend,
  Lift, AirCoil, AirReach, AirExtend, AirFollow, AirFold, Land, Rise,
  SaluteLift, SalutePress, BowBegin, BowDeep, BowReturn, SaluteUp, OpenStance, Settle,
  JabWind, JabRotate, JabReach, JabExtend, KickShift, KickChamber, KickReach, KickExtend,
  IdleReady, IdleExtend, IdleShift, IdleReturn, GuardReach, GuardSet, GuardClose, GuardOpen, Footwork,
}

interface AnimationState {
  image: Phaser.GameObjects.Image;
  lastCel: Cel | null;
  x: number;
  phase: number;
  guardedStep: boolean;
  gaitCel: Cel | null;
  entryTicks: number;
  settleTicks: number;
  wasAirborne: boolean;
  landedAt: number;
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
const firstCelOfSheet = [Cel.Stand, Cel.LeadHeel, Cel.SaluteLift, Cel.IdleReady, Cel.Footwork];

export function preloadNilo(scene: Phaser.Scene) {
  sheets.forEach((name, i) => {
    const gait = name === 'footwork';
    scene.load.spritesheet(textureKeys[i]!, import.meta.env.BASE_URL + 'art/nilo/' + name + '.webp', {
      frameWidth: gait ? gaitCell.width : cellWidth, frameHeight: gait ? gaitCell.height : cellHeight,
    });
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

function attackCel(f: Fighter): Cel {
  const move = f.move!;
  const timing = MOVES[move];
  const sinceContact = f.age - timing.startup;
  if (move === 'special') {
    if (sinceContact < 0) return f.age < timing.startup * 0.34 ? Cel.Gather : Cel.Charge;
    if (sinceContact < timing.active + 7) return Cel.Discharge;
    return sinceContact < timing.recovery * 0.70 ? Cel.Recover : Cel.JabWind;
  }
  const poses = move === 'punch' ? jab : move === 'kick' ? kick : move === 'low' ? sweep : air;
  if (sinceContact < 0) return poses[Math.min(2, Math.floor(3 * f.age / timing.startup))]!;
  if (sinceContact < timing.active + 2) return poses[3]!;
  const recovery = (sinceContact - timing.active - 2) / Math.max(1, timing.recovery - 2);
  if (move === 'air') return recovery < 0.36 ? Cel.AirFollow : Cel.AirFold;
  if (move === 'low' && recovery > 0.68) return f.crouch ? Cel.LowPivot : Cel.Land;
  return poses[Math.max(0, 2 - Math.floor(recovery * 3))]!;
}

// Each half-cycle has one supporting foot. Its local travel exactly cancels the
// fighter's world travel. Reversing the input retraces the same contact phase.
function updateFootwork(s: AnimationState, f: Fighter, dx: number, ticks: number) {
  if (f.y > 0.1 || f.move || f.dodge || f.dash || f.stun || f.crouch || !f.hp) {
    s.gaitCel = null;
    return;
  }
  if (f.walking && Math.abs(dx) > 0.01) {
    if (s.gaitCel === null) {
      s.phase = 0.25;
      s.entryTicks = 3;
    }
    s.guardedStep = f.block;
    s.settleTicks = 0;
    const stride = s.guardedStep ? guardStride : forwardStride;
    s.phase = (s.phase + dx * f.facing / stride + 1) % 1;
    s.entryTicks = Math.max(0, s.entryTicks - ticks);
    const bank = Cel.Footwork + (s.guardedStep ? framesPerStance : 0);
    s.gaitCel = bank + (s.entryTicks > 0 ? gaitFrames - 1 + s.entryTicks : Math.round(s.phase * gaitFrames) % gaitFrames);
    return;
  }
  if (s.gaitCel === null) return;
  s.entryTicks = 0;
  // Both feet are over their rest positions at these two poses. Finish the nearest
  // weight transfer before lowering the free heel onto the neutral drawing.
  const target = s.phase < 0.5 ? 0.25 : 0.75;
  const delta = target - s.phase;
  const bank = Cel.Footwork + (s.guardedStep ? framesPerStance : 0);
  if (Math.abs(delta) > 0.001) {
    s.phase += Math.sign(delta) * Math.min(Math.abs(delta), ticks / gaitFrames);
    s.gaitCel = bank + Math.round(s.phase * gaitFrames) % gaitFrames;
  } else {
    s.settleTicks += ticks;
    s.gaitCel = s.settleTicks > 4 ? null : bank + gaitFrames + (target > 0.5 ? 4 : 0) + s.settleTicks - 1;
  }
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

function selectCel(state: AnimationState, f: Fighter, tick: number, intro: number | null, victory: boolean): Cel {
  if (f.hp <= 0) return Cel.Down;
  if (victory) return Cel.Win;
  if (intro !== null) return introCel(intro);
  if (f.stun > 0) return f.block ? Cel.Guard : Cel.Hit;
  if (f.move) return attackCel(f);
  if (f.dash > 0) {
    const forward = f.dashDir === f.facing;
    const phase = dashTimeline[Math.max(0, dashTimeline.length - f.dash)]!;
    return Cel.Footwork + 2 * framesPerStance + (forward ? 0 : 8) + phase;
  }
  if (f.dodge > 0) return Cel.Dodge;
  if (f.y > 0.1) {
    if (f.vy > 13) return Cel.Lift;
    if (f.vy < -13) return Cel.AirFold;
    return Cel.Air;
  }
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
    gaitCel: null, entryTicks: 0, settleTicks: 0, wasAirborne: false, landedAt: -100, lastTick: tick };
  instances.set(g, state);
  g.once('destroy', image.destroy, image);
  return state;
}

/** Draw using the fighter's facing transform and shared foot pivot. */
export function paintNilo(g: Phaser.GameObjects.Graphics, f: Fighter, tick: number, intro: number | null, victory = false) {
  g.clear();
  const state = stateFor(g, f, tick);
  updateMotion(state, f, tick);
  const cel = selectCel(state, f, tick, intro, victory);
  const image = state.image;
  if (state.lastCel !== cel) {
    let sheet = firstCelOfSheet.length - 1;
    while (cel < firstCelOfSheet[sheet]!) sheet--;
    const first = firstCelOfSheet[sheet]!;
    image.setTexture(textureKeys[sheet]!, cel - first);
    if (cel >= Cel.Footwork) image.setOrigin(gaitCell.pivotX / gaitCell.width, gaitCell.pivotY / gaitCell.height);
    else image.setOrigin(footX, footY);
    state.lastCel = cel;
  }

  const resting = cel < Cel.Footwork && !f.move && !f.walking && !f.stun && !f.y && !victory && f.hp > 0;
  const breath = resting ? Math.sin(tick / 12) * 0.007 : 0;
  const landing = Math.max(0, 1 - (tick - state.landedAt) / 8);
  const punchStretch = f.move === 'punch' ? Math.max(0, 1 - Math.abs(f.age - MOVES.punch.startup) / 5) : 0;
  const lean = punchStretch * 0.014;
  image.setVisible(g.visible).setPosition(g.x + g.scaleX * punchStretch * 4, g.y)
    .setScale(g.scaleX * artScale * (1 - breath * 0.4 + landing * 0.024),
      g.scaleY * artScale * (1 + breath - landing * 0.04))
    .setRotation(lean * g.scaleX).setAlpha(g.alpha);
  g.setDepth(7);
  // Charge graphics use combat coordinates, independently of the native-resolution sheet.
  g.setScale(f.facing * specialEffectScale, specialEffectScale);
  paintElectricity(g, f, cel, tick, intro);
}
