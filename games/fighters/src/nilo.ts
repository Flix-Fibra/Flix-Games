import type Phaser from 'phaser';
import { MOVES, type Fighter } from './combat';

const sheets = ['poses', 'motion', 'technique', 'stance'] as const;
const textureKeys = sheets.map(name => 'nilo-art-' + name);
const cellWidth = 378;
const cellHeight = 315;
const artScale = 0.83;
const specialEffectScale = 1.245;
const footX = 148.5 / cellWidth;
const footY = 301.5 / cellHeight;

// All sheets share a single registration point: pelvis line on X, planted foot on Y.
enum Cel {
  Stand, Bow, Ready, Stride, Windup, Jab, Chamber, Kick, Guard, Hit, Crouch, Sweep,
  Gather, Charge, Discharge, Recover, StepWide, StepClose, StepPass, StepLong, Air, Dodge, Down, Win,
  LeadHeel, ShiftWeight, FootPass, RearPush, LowPivot, LowCoil, LowReach, LowExtend,
  Lift, AirCoil, AirReach, AirExtend, AirFollow, AirFold, Land, Rise,
  SaluteLift, SalutePress, BowBegin, BowDeep, BowReturn, SaluteUp, OpenStance, Settle,
  JabWind, JabRotate, JabReach, JabExtend, KickShift, KickChamber, KickReach, KickExtend,
  IdleReady, IdleExtend, IdleShift, IdleReturn, GuardReach, GuardSet, GuardClose, GuardOpen,
}

interface AnimationState {
  image: Phaser.GameObjects.Image;
  lastCel: Cel | null;
  x: number;
  travel: number;
  wasAirborne: boolean;
  landedAt: number;
  lastTick: number;
}
const instances = new WeakMap<Phaser.GameObjects.Graphics, AnimationState>();
const walkCycle = [Cel.LeadHeel, Cel.StepWide, Cel.ShiftWeight, Cel.StepClose,
  Cel.FootPass, Cel.StepPass, Cel.RearPush, Cel.StepLong];
const bowCycle = [Cel.SaluteLift, Cel.SalutePress, Cel.BowBegin, Cel.BowDeep];
const riseCycle = [Cel.BowReturn, Cel.SaluteUp, Cel.OpenStance, Cel.Settle];
const jab = [Cel.JabWind, Cel.JabRotate, Cel.JabReach, Cel.JabExtend];
const kick = [Cel.KickShift, Cel.KickChamber, Cel.KickReach, Cel.KickExtend];
const sweep = [Cel.LowPivot, Cel.LowCoil, Cel.LowReach, Cel.LowExtend];
const air = [Cel.Lift, Cel.AirCoil, Cel.AirReach, Cel.AirExtend];
const idleCycle = [Cel.IdleReady, Cel.IdleExtend, Cel.IdleShift, Cel.IdleReturn];
const retreatCycle = [Cel.GuardReach, Cel.GuardSet, Cel.GuardClose, Cel.GuardOpen];
const firstCelOfSheet = [Cel.Stand, Cel.LeadHeel, Cel.SaluteLift, Cel.IdleReady];

export function preloadNilo(scene: Phaser.Scene) {
  sheets.forEach((name, i) => scene.load.spritesheet(textureKeys[i]!,
    import.meta.env.BASE_URL + 'art/nilo/' + name + '.webp', { frameWidth: cellWidth, frameHeight: cellHeight }));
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

function updateMotion(state: AnimationState, f: Fighter, tick: number) {
  const jumped = f.y > 0.1;
  const travelled = f.x - state.x;
  if (tick < state.lastTick || Math.abs(travelled) > 32) {
    state.travel = 0;
    state.landedAt = -100;
  } else if (f.walking) {
    state.travel += travelled * f.facing;
  } else if (state.wasAirborne && !jumped) {
    state.landedAt = tick;
  }
  state.wasAirborne = jumped;
  state.lastTick = tick;
  state.x = f.x;
}

function selectCel(state: AnimationState, f: Fighter, tick: number, intro: number | null, victory: boolean): Cel {
  if (f.hp <= 0) return Cel.Down;
  if (victory) return Cel.Win;
  if (intro !== null) return introCel(intro);
  if (f.stun > 0) return f.block ? Cel.Guard : Cel.Hit;
  if (f.move) return attackCel(f);
  if (f.dodge > 0) return Cel.Dodge;
  if (f.y > 0.1) return f.vy > 4 ? Cel.Lift : f.vy < -3 ? Cel.AirFold : Cel.AirCoil;
  if (f.crouch) return Cel.LowPivot;
  if (tick - state.landedAt < 6) return Cel.Land;
  if (f.walking) {
    const cycle = f.block ? retreatCycle : walkCycle;
    const step = f.block ? Math.floor(-state.travel / 12) : Math.floor(state.travel / 10);
    return cycle[((step % cycle.length) + cycle.length) % cycle.length]!;
  }
  if (f.block) return Cel.Guard;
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
  const state = { image, lastCel: null, x: f.x, travel: 0, wasAirborne: false, landedAt: -100, lastTick: tick };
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
    state.lastCel = cel;
  }

  const resting = !f.move && !f.walking && !f.stun && !f.y && !victory && f.hp > 0;
  const breath = resting ? Math.sin(tick / 12) * 0.007 : 0;
  const stride = f.walking ? Math.sin(state.travel * Math.PI / 20) : 0;
  const landing = Math.max(0, 1 - (tick - state.landedAt) / 8);
  const punchStretch = f.move === 'punch' ? Math.max(0, 1 - Math.abs(f.age - MOVES.punch.startup) / 5) : 0;
  const lean = f.move === 'special' ? 0 : stride * 0.009 + punchStretch * 0.014;
  image.setVisible(g.visible).setPosition(g.x + g.scaleX * punchStretch * 4, g.y)
    .setScale(g.scaleX * artScale * (1 - breath * 0.4 + landing * 0.024),
      g.scaleY * artScale * (1 + breath - landing * 0.04))
    .setRotation(lean * g.scaleX).setAlpha(g.alpha);
  g.setDepth(7);
  // Charge graphics use combat coordinates, independently of the native-resolution sheet.
  g.setScale(f.facing * specialEffectScale, specialEffectScale);
  paintElectricity(g, f, cel, tick, intro);
}
