import type Phaser from 'phaser';
import { LAUNCH_DELAY, MOVES, PROJECTILES, SHOT_LIFETIME, projectileScale, type Character, type Match, type Shot } from './combat';

type Graphics = Phaser.GameObjects.Graphics;
type Sprite = Phaser.GameObjects.Image;

const phoenix = 'special-phoenix';
const spear = 'special-kamui-spear';
const phoenixScale = PROJECTILES.brasa.width / 384;
const spearScale = PROJECTILES.nilo.width / 448;
const foreground = 8.5;
const flightCycle = [0, 1, 2, 1] as const;

export function preloadSpecialArt(scene: Phaser.Scene) {
  const base = import.meta.env.BASE_URL + 'art/specials/';
  scene.load.spritesheet(phoenix, base + 'phoenix.webp', {frameWidth:384, frameHeight:208});
  scene.load.image(spear, base + 'kamui-spear.webp');
}

// World-space sprites share the fighters' camera. The held sprite belongs to
// the actor, while released sprites belong to individual shots until impact.
const held = new WeakMap<Graphics, Sprite>();

export function hideHeldSpecial(g: Graphics) {
  held.get(g)?.setVisible(false);
}

export function paintHeldSpecial(g: Graphics, char: Character, anchorX: number, anchorY: number,
  facing: number, progress: number, tick: number, angleDegrees = 0, betweenPalms = false) {
  if (progress <= 0) { hideHeldSpecial(g); return; }
  let sprite = held.get(g);
  if (!sprite) {
    const created = g.scene.add.image(0, 0, char === 'brasa' ? phoenix : spear);
    held.set(g, created);
    g.once('destroy', () => created.destroy());
    sprite = created;
  }
  const t = Math.min(1, progress);
  if (char === 'brasa') {
    const scale = phoenixScale * (.12 + .50 * t);
    sprite.setFrame(flightCycle[Math.floor(tick / 5) % 4]!)
      .setOrigin(PROJECTILES.brasa.hand, .72).setScale(scale * facing, scale);
  } else {
    sprite.setOrigin(PROJECTILES.nilo.hand, .50)
      .setScale(facing * spearScale * (.10 + .90 * t), spearScale * (.30 + .70 * Math.sqrt(t)));
  }
  sprite.setPosition(anchorX, anchorY).setAngle(angleDegrees * facing).setDepth(foreground)
    .setAlpha(betweenPalms ? 1 : Math.min(1, t * 2.8)).setVisible(g.visible);
}

const flights = new WeakMap<Graphics, Map<Shot, Sprite>>();

export function paintFlyingSpecials(g: Graphics, match: Match) {
  let sprites = flights.get(g);
  if (!sprites) {
    const owned = new Map<Shot, Sprite>();
    sprites = owned;
    flights.set(g, sprites);
    g.once('destroy', () => { for (const sprite of owned.values()) sprite.destroy(); });
  }
  for (const [shot, sprite] of sprites) {
    if (!match.shots.includes(shot)) { sprite.destroy(); sprites.delete(shot); }
  }
  for (const shot of match.shots) {
    const char = match.fighters[shot.owner]!.char;
    let sprite = sprites.get(shot);
    if (!sprite) {
      sprite = g.scene.add.image(0, 0, char === 'brasa' ? phoenix : spear);
      sprites.set(shot, sprite);
    }
    const y = 430 - shot.y;
    if (char === 'brasa') {
      const scale = phoenixScale * projectileScale(char, shot.launchDelay);
      const age = MOVES.special.startup + LAUNCH_DELAY - (shot.launchDelay ?? 0) + SHOT_LIFETIME - shot.life;
      sprite.setFrame(flightCycle[Math.floor(age / 5) % 4]!)
        .setScale(scale * shot.dir, scale).setOrigin(PROJECTILES.brasa.tip, .72);
    } else {
      sprite.setScale(spearScale * shot.dir, spearScale).setOrigin(PROJECTILES.nilo.tip, .50);
    }
    sprite.setPosition(shot.x, y).setDepth(foreground).setVisible(g.visible);
    if (char === 'nilo') {
      // The discharge travels from the gold collar into the blade. Alternating
      // paths stay close to its edge, preserving the lane above a ducking rival.
      const phase = Math.floor(match.tick / 3) % 4;
      const side = phase % 2 === 0 ? -1 : 1;
      const rear = shot.x - (55 - phase * 5) * shot.dir;
      g.lineStyle(2, 0x65d8ff, .85).beginPath().moveTo(rear, y + side * 2)
        .lineTo(rear + 13 * shot.dir, y + side * 7).lineTo(rear + 19 * shot.dir, y + side * 3)
        .lineTo(rear + 24 * shot.dir, y + side * 5).lineTo(shot.x - 3 * shot.dir, y).strokePath();
      g.lineStyle(1, 0xf3ffff, .95).lineBetween(rear + 19 * shot.dir, y + side * 3, rear + 24 * shot.dir, y + side * 5);
    }
  }
}
