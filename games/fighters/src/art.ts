import type Phaser from 'phaser';
import { INTRO_FRAMES, type Match, type Impact } from './combat';
import { paintFlyingSpecials } from './special-art';

import { brasaEntryOffset } from './brasa';

type Graphics = Phaser.GameObjects.Graphics;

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
  if (special) {
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI / 4 + (i % 3) * .16);
      const dx = hit.dir * Math.cos(angle), dy = Math.sin(angle);
      const reach = radius * (.7 + (i % 3) * .16);
      const px = x + dx * reach + 8 * progress * hit.dir;
      const py = y + dy * reach;
      if (hit.element === 'brasa') {
        // Tapered flame-feathers curl upward and shed their white-hot spines.
        const tipX = px + dx * (9 + 10 * fade) - dy * 5;
        const tipY = py + dy * (9 + 10 * fade) - 9 * progress;
        g.fillStyle(0xff5a23, fade).fillTriangle(x + dx * reach * .48, y + dy * reach * .48,
          px - dy * 6, py + dx * 6, tipX, tipY);
        g.fillStyle(0xffdb56, fade).fillTriangle(px - dx * 8, py - dy * 8,
          px - dy * 2.5, py + dx * 2.5, tipX, tipY);
      } else {
        const midX = x + dx * reach * .53 - dy * 6, midY = y + dy * reach * .53 + dx * 6;
        g.lineStyle(3, 0x4bbfff, fade).beginPath().moveTo(x + dx * reach * .26, y + dy * reach * .26)
          .lineTo(midX, midY).lineTo(midX + dy * 7, midY - dx * 7).lineTo(px, py).strokePath();
        g.lineStyle(1, 0xf0ffff, fade).lineBetween(midX + dy * 7, midY - dx * 7, px, py);
      }
    }
  } else {
    const spikes = 6;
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
  paintFlyingSpecials(g, match);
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
