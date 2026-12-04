import type Phaser from 'phaser';
import { MOVES, type Fighter } from './combat';

// Fixed registration in every 300×256 frame: horizontal body axis at x=140, floor at y=244.
const TEXTURE = 'brasa-cels';
const SCALE = 0.76;
const poses = {
  ready: 0, walk: 1, guard: 2, punch: 3, kick: 4, hurt: 5,
  salute: 6, coil: 7, release: 8, step: 9, kneeUp: 10, windup: 11,
  chamber: 12, sweep: 13, lowGuard: 14, kindle: 15, thrust: 16, follow: 17,
} as const;
const walkCycle = [poses.step, poses.walk, poses.kneeUp, poses.ready] as const;
const graphicsToSprite = new WeakMap<Phaser.GameObjects.Graphics, Phaser.GameObjects.Image>();

export function preloadBrasa(scene: Phaser.Scene) {
  scene.load.spritesheet(TEXTURE, `${import.meta.env.BASE_URL}art/brasa/poses.webp`, {
    frameWidth: 300,
    frameHeight: 256,
  });
}

export function setBrasaVisible(graphics: Phaser.GameObjects.Graphics, visible: boolean) {
  graphicsToSprite.get(graphics)?.setVisible(visible);
}

function spriteFor(graphics: Phaser.GameObjects.Graphics) {
  let sprite = graphicsToSprite.get(graphics);
  if (!sprite) {
    sprite = graphics.scene.add.image(0, 0, TEXTURE);
    sprite.setOrigin(140 / 300, 244 / 256).setDepth(5);
    graphicsToSprite.set(graphics, sprite);
    graphics.once('destroy', () => {
      graphicsToSprite.get(graphics)?.destroy();
      graphicsToSprite.delete(graphics);
    });
  }
  return sprite;
}

function introFrame(progress: number) {
  if (progress < 0.17) return poses.walk;
  if (progress < 0.41) return poses.salute;
  if (progress < 0.78) return poses.kindle;
  if (progress < 0.91) return poses.guard;
  return poses.ready;
}

function attackFrame(f: Fighter) {
  const move = f.move!;
  const timing = MOVES[move];
  const timeFromStrike = f.age - timing.startup;
  if (move === 'special') {
    if (f.age < timing.startup * 0.2) return poses.kindle;
    if (timeFromStrike < -4) return poses.coil;
    if (timeFromStrike < 0) return poses.thrust;
    if (timeFromStrike < 9) return poses.release;
    if (timeFromStrike < timing.recovery * 0.82) return poses.follow;
    return poses.guard;
  }
  if (move === 'punch') {
    if (timeFromStrike < 0) return poses.windup;
    if (timeFromStrike < timing.active + 3) return poses.punch;
    return poses.step;
  }
  if (timeFromStrike < 0) return move === 'low' ? poses.lowGuard : poses.chamber;
  if (timeFromStrike < timing.active + 5) return move === 'low' ? poses.sweep : poses.kick;
  return move === 'low' ? poses.lowGuard : poses.chamber;
}

function selectFrame(f: Fighter, tick: number, intro: number | null): number {
  if (intro !== null) return introFrame(intro);
  if (f.stun > 0) return poses.hurt;
  if (f.move) return attackFrame(f);
  if (f.dodge > 0) return poses.lowGuard;
  if (f.y > 0) return poses.kneeUp;
  if (f.crouch) return poses.lowGuard;
  if (f.block) return poses.guard;
  if (f.walking) return walkCycle[Math.floor(tick / 7) % walkCycle.length]!;
  return poses.ready;
}

/** Flame petals rotate toward the charging palm, then unravel outward on release. */
function paintEmbers(
  g: Phaser.GameObjects.Graphics, x: number, y: number, clock: number,
  power: number, releasing: boolean,
) {
  if (power <= 0) return;
  for (let i = 0; i < 8; i++) {
    const phase = (clock * 0.037 + i / 8) % 1;
    const angle = i * 2.4 - phase * 1.6;
    const travel = releasing ? phase : 1 - phase;
    const distance = 5 + travel * (releasing ? 44 : 26) * power;
    const px = x + Math.cos(angle) * distance;
    const py = y + Math.sin(angle) * distance - phase * 9;
    const size = (1.6 + 2.5 * Math.sin(phase * Math.PI)) * power;
    g.fillStyle(i % 3 === 0 ? 0xffd66c : 0xff652a, power * (0.9 - phase * 0.5));
    g.fillTriangle(px, py - size * 1.8, px - size * 0.65, py + size * 0.5, px + size, py);
  }
}

function flames(g: Phaser.GameObjects.Graphics, f: Fighter, tick: number, intro: number | null) {
  if (intro !== null) {
    if (intro > 0.41 && intro < 0.78) {
      paintEmbers(g, 48, -134, tick, Math.sin((intro - 0.41) / 0.37 * Math.PI), false);
    }
    return;
  }
  if (f.move !== 'special') return;
  const { startup, recovery } = MOVES.special;
  if (f.age >= startup * 0.2 && f.age < startup - 4) {
    paintEmbers(g, -20, -82, f.age, Math.min(1, f.age / (startup * 0.65)), false);
  } else if (f.age >= startup - 4 && f.age < startup + 13) {
    const scale = Math.max(0.1, 1 - Math.max(0, f.age - startup) / 13);
    paintEmbers(g, 84, -112, f.age, scale, true);
  } else if (f.age > startup + 13 && f.age < startup + recovery * 0.82) {
    paintEmbers(g, 55, -78, f.age, 0.32, true);
  }
}

/** Caller positions the local VFX graphics at the feet and mirrors its X axis with facing. */
export function paintBrasa(
  g: Phaser.GameObjects.Graphics, f: Fighter, tick: number, intro: number | null,
) {
  g.clear();
  const image = spriteFor(g);
  const frame = selectFrame(f, tick, intro);
  const breathing = Math.sin(tick / 11) * 0.011;
  let shift = 0;
  let stretch = 1 + breathing;
  if (intro !== null && intro < 0.17) {
    shift = -24 * (1 - intro / 0.17);
  } else if (f.move === 'punch' || f.move === 'kick' || f.move === 'low') {
    const move = MOVES[f.move];
    const distanceFromStrike = Math.abs(f.age - move.startup);
    shift = Math.max(0, 1 - distanceFromStrike / (move.active + 5)) * 6;
    stretch = 1;
  } else if (f.move === 'special') {
    const distanceFromRelease = Math.abs(f.age - MOVES.special.startup);
    shift = Math.max(0, 1 - distanceFromRelease / 10) * 7;
    stretch = 1;
  }
  image.setVisible(true).setFrame(frame);
  image.setPosition(g.x + shift * f.facing, g.y);
  image.setScale(SCALE * f.facing, SCALE * stretch);
  image.setAlpha(f.dodge > 10 ? 0.58 : 1);
  flames(g, f, tick, intro);
}
