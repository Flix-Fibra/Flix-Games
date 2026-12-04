import Phaser from 'phaser';
import { MOVES, type Fighter } from './combat';

const texture = 'nilo-illustrated-poses';
const width = 252;
const height = 210;
const bodies = new WeakMap<Phaser.GameObjects.Graphics, Phaser.GameObjects.Image>();

// All 24 drawings share a foot anchor. The last two rows contain the footwork cycle and reactions.
enum Pose {
  Stand, Bow, Ready, Stride, Windup, Jab, Chamber, Kick,
  Guard, Hit, Crouch, Sweep, Gather, Charge, Discharge, Recover,
  StepWide, StepClose, StepPass, StepLong, Air, Dodge, Down, Win,
}

export function preloadNilo(scene: Phaser.Scene) {
  scene.load.spritesheet(texture, './art/nilo/poses.webp', { frameWidth: width, frameHeight: height });
}

function introPose(progress: number) {
  if (progress < 0.15) return Pose.Stand;
  if (progress < 0.42) return Pose.Bow;
  if (progress < 0.58) return Pose.Stand;
  if (progress < 0.80) return Pose.Gather;
  if (progress < 0.88) return Pose.Windup;
  return Pose.Ready;
}

function attackPose(f: Fighter): Pose {
  const move = f.move!;
  const strike = MOVES[move];
  const contactEnd = strike.startup + strike.active;
  if (move === 'special') {
    if (f.age < strike.startup * 0.36) return Pose.Gather;
    if (f.age < strike.startup) return Pose.Charge;
    if (f.age < contactEnd + 10) return Pose.Discharge;
    if (f.age < contactEnd + strike.recovery - 5) return Pose.Recover;
    return Pose.Windup;
  }
  if (move === 'punch') {
    if (f.age < strike.startup) return Pose.Windup;
    if (f.age < contactEnd + 3) return Pose.Jab;
    return Pose.Windup;
  }
  if (move === 'low') return f.age >= strike.startup && f.age < contactEnd + 7 ? Pose.Sweep : Pose.Crouch;
  return f.age >= strike.startup && f.age < contactEnd + 5 ? Pose.Kick : Pose.Chamber;
}

function selectPose(f: Fighter, tick: number, intro: number | null, victory: boolean): Pose {
  if (f.hp <= 0) return Pose.Down;
  if (victory) return Pose.Win;
  if (intro !== null) return introPose(intro);
  if (f.stun > 0) return f.block ? Pose.Guard : Pose.Hit;
  if (f.dodge > 0) return Pose.Dodge;
  if (f.move) return attackPose(f);
  if (f.y > 1) return Pose.Air;
  if (f.crouch) return Pose.Crouch;
  if (f.block) return Pose.Guard;
  if (f.walking) {
    const cycle = [Pose.StepWide, Pose.StepClose, Pose.StepPass, Pose.StepLong];
    return cycle[Math.floor(tick / 6) % cycle.length]!;
  }
  return Pose.Ready;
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

function paintElectricity(g: Phaser.GameObjects.Graphics, f: Fighter, pose: Pose, tick: number, intro: number | null) {
  if (intro !== null && pose === Pose.Gather) {
    sparks(g, -18, -84, 13, tick, 0.8);
    return;
  }
  if (f.move !== 'special') return;
  const release = MOVES.special.startup;
  if (f.age < release) {
    const amount = f.age / release;
    sparks(g, pose === Pose.Charge ? -20 : -18, -87, 8 + amount * 24, tick, 0.4 + amount * 0.6);
    return;
  }
  const age = f.age - release;
  if (age < 11) {
    const alpha = 1 - age / 11;
    g.lineStyle(3, 0xc1fcff, alpha);
    g.strokeEllipse(76, -118, 8 + age * 2.3, 18 + age * 3);
    sparks(g, 76, -118, 16 + age * 1.5, tick, alpha);
  } else if (pose === Pose.Recover && age < 24) {
    sparks(g, 36, -106, 10, tick, 0.55 * (24 - age) / 13);
  }
}

/** The caller positions and mirrors the graphics at the fighter's feet before drawing. */
export function paintNilo(
  g: Phaser.GameObjects.Graphics,
  f: Fighter,
  tick: number,
  intro: number | null,
  victory = false,
) {
  g.clear();
  let sprite = bodies.get(g);
  if (!sprite) {
    sprite = g.scene.add.image(0, 0, texture).setOrigin(99 / width, 201 / height).setDepth(5);
    bodies.set(g, sprite);
    g.once('destroy', sprite.destroy, sprite);
  }
  const pose = selectPose(f, tick, intro, victory);
  const breathing = pose === Pose.Ready || pose === Pose.Guard ? 0.005 * Math.sin(tick / 9) : 0;
  const shift = pose === Pose.Jab ? 2 : 0;
  sprite.setFrame(pose).setVisible(g.visible);
  sprite.setPosition(g.x + shift * g.scaleX, g.y);
  sprite.setScale(g.scaleX * (1 - breathing), g.scaleY * (1 + breathing));
  sprite.setAlpha(g.alpha);
  g.setDepth(7);
  paintElectricity(g, f, pose, tick, intro);
}
