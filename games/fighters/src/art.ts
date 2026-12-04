import type Phaser from 'phaser';
import { BRASA_FIRE, INTRO_FRAMES, SHOT_LIFETIME, SHOT_SPEED, type Match, type Impact, type Shot } from './combat';

import { brasaEntryOffset } from './brasa';

type Graphics = Phaser.GameObjects.Graphics;

function drawLightning(g: Graphics, x: number, y: number, dir: number, tick: number, travel: number) {
  const tail = dir * Math.min(1, travel / 72);
  for (const side of [-1, 1]) {
    const bend = 4 + Math.sin(tick * 0.65 + side) * 5;
    g.lineStyle(5, 0x1577d4, .9);
    g.beginPath();
    g.moveTo(x - tail * 72, y + side * 6);
    g.lineTo(x - tail * 53, y + side * bend);
    g.lineTo(x - tail * 46, y + side * 8);
    g.lineTo(x - tail * 23, y - side * bend);
    g.lineTo(x - tail * 16, y + side * 4);
    g.lineTo(x + dir * 11, y);
    g.strokePath();
    g.lineStyle(2, 0xd7ffff, 1);
    g.strokePath();
  }
  g.fillStyle(0x6adbff, .45).fillEllipse(x, y, 39, 22);
  g.fillStyle(0xf1ffff).fillTriangle(x + dir * 22, y, x - dir * 6, y - 6, x - dir * 12, y + 7);
}

function drawFire(g: Graphics, x: number, y: number, dir: number, tick: number, travel: number) {
  const wave = Math.sin(tick * .47) * 6;
  const tail = Math.min(1, travel / 67);
  g.fillStyle(0xfb412b, .21).fillEllipse(x - dir * 12 * tail, y, 39 + 39 * tail, 39);
  for (const side of [-1, 1]) {
    g.fillStyle(0xf35327).fillTriangle(x + dir * 8, y, x - dir * 67 * tail, y + side * (13 + wave), x - dir * 9 * tail, y + side * 16);
    g.fillStyle(0xffbc40).fillTriangle(x + dir * 5, y, x - dir * 41 * tail, y + side * (8 - wave), x - dir * 9 * tail, y + side * 9);
  }
  g.fillStyle(0xf97926).fillEllipse(x, y, BRASA_FIRE.width, BRASA_FIRE.height);
  g.fillStyle(0xffe894).fillEllipse(x + dir * 3, y, 24, 17);
  g.fillStyle(0xffffdb).fillCircle(x + dir * 9, y, 5);
}

function drawShot(g: Graphics, shot: Shot, match: Match) {
  const y = 430 - shot.y;
  const travel = (SHOT_LIFETIME - shot.life) * SHOT_SPEED;
  if (match.fighters[shot.owner]!.char === 'brasa') {
    drawFire(g, shot.x, y, shot.dir, match.tick, travel);
  } else {
    drawLightning(g, shot.x, y, shot.dir, match.tick, travel);
  }
}

function drawImpact(g: Graphics, hit: Impact) {
  const special = hit.move === 'special';
  const progress = 1 - hit.life / (special ? 26 : 16);
  const radius = 10 + progress * (special ? 54 : 20);
  const fade = 1 - progress;
  const {x, y} = hit;
  if (hit.blocked) {
    g.lineStyle(3, 0xf8efff, fade);
    g.strokeEllipse(x, y, radius * .85, radius * 2);
    return;
  }
  if (special && hit.element === 'brasa') {
    for (let i = 0; i < 7; i++) {
      const angle = i * Math.PI * 2 / 7;
      const px = x + Math.cos(angle) * radius * .7;
      const py = y + Math.sin(angle) * radius * .6 - 12 * progress;
      g.fillStyle(0xff6130, fade).fillCircle(px, py, 12 * fade + 3);
      g.fillStyle(0xffdc67, fade).fillCircle(px, py - 2, 6 * fade);
    }
  } else {
    const spikes = special ? 10 : 6;
    for (let i = 0; i < spikes; i++) {
      const angle = i * Math.PI * 2 / spikes;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const outer = radius + (i % 2 ? 7 : 16);
      g.fillStyle(hit.color, fade).fillTriangle(x + dx * radius * .4, y + dy * radius * .4,
        x + dx * outer, y + dy * outer, x + dx * radius - dy * 4, y + dy * radius + dx * 4);
    }
  }
  g.lineStyle(2, 0xfff8df, fade).strokeCircle(x, y, radius * .72);
  g.fillStyle(0xfff7c9, fade).fillEllipse(x, y, 20 * fade, 16 * fade);
}

export function paintEffects(g: Graphics, match: Match) {
  g.clear();
  for (const shot of match.shots) drawShot(g, shot, match);
  for (const impact of match.impacts) drawImpact(g, impact);
}

export function paintShadows(g: Graphics, match: Match) {
  g.clear();
  for (const f of match.fighters) {
    const entry = match.phase === 'intro' && f.char === 'brasa' ? brasaEntryOffset(1 - match.phaseTime / INTRO_FRAMES) : 0;
    const x = f.x + entry * f.facing;
    const ending = match.endingFor(f);
    const resting = ending?.kind === 'ko' && ending.groundedAge >= 0
      ? Math.min(1, ending.groundedAge / 30) : 0;
    const w = Math.max(34, 81 - f.y * .2) + 55 * resting;
    g.fillStyle(0x171527, .23).fillEllipse(x, 433, w, 12);
    g.fillStyle(0x1c1521, .25).fillEllipse(x, 432, w * .58, 7);
  }
}
