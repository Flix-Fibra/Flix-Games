import Phaser from 'phaser';
import { MOVES, ROSTER, type Fighter, type Match } from './combat';

/** Original procedural art. No external textures; replace here when final sprites arrive. */
export function paintArena(g: Phaser.GameObjects.Graphics, shift: number) {
  g.clear();
  for (let y = 0; y < 440; y += 8) {
    const t = y / 440;
    g.fillStyle(Phaser.Display.Color.GetColor(13 + t * 28, 22 + t * 19, 43 + t * 31)); g.fillRect(0, y, 960, 8);
  }
  g.fillStyle(0xe9a77b, 0.7); g.fillCircle(719 - shift * 0.1, 163, 57);
  g.fillStyle(0x121e33); g.fillRect(0, 191, 960, 12);
  for (let i = 0; i < 22; i++) {
    const h = 50 + (i * 47 % 130), x = i * 49 - shift * 0.15;
    g.fillStyle(0x15243a); g.fillRect(x, 330 - h, 39, h);
    g.fillStyle(i % 3 ? 0x42647a : 0xce906c, 0.55);
    for (let row = 0; row < h / 16 - 1; row++) for (let col = 0; col < 3; col++) {
      if ((row + col + i) % 3) g.fillRect(x + 6 + col * 11, 341 - h + row * 14, 3, 5);
    }
  }
  g.fillStyle(0x0b1726); g.fillRect(0, 335, 960, 95);
  g.lineStyle(3, 0x425364); g.strokeRect(0, 338, 960, 64);
  for (let x = 0; x < 960; x += 70) { g.lineBetween(x, 340, x, 420); g.lineStyle(1, 0x263d50); g.lineBetween(x, 340, x + 70, 402); g.lineStyle(3, 0x425364); }
  // Large structural pillars frame the playfield instead of obstructing fighters.
  for (const x of [18, 909]) {
    g.fillStyle(0x1f3344); g.fillRect(x, 95, 33, 335);
    g.fillStyle(0x435466); g.fillRect(x + 4, 95, 3, 335);
    g.fillStyle(0x63c7d1); g.fillRect(x + 12, 125, 5, 60);
  }
  g.fillStyle(0x2c3c4d); g.fillRect(0, 430, 960, 110);
  g.fillStyle(0x6b7885); g.fillRect(0, 430, 960, 3);
  g.fillStyle(0xe4b360); for (let x = 0; x < 960; x += 40) g.fillRect(x, 440, 23, 4);
  g.lineStyle(1, 0x3c4d5e); for (let x = -300; x < 1300; x += 130) g.lineBetween(480 + (x - 480) * 0.75, 447, x, 540);
  g.lineBetween(0, 482, 960, 482); g.lineBetween(0, 529, 960, 529);
  g.lineStyle(2, 0x62717b, 0.4); g.strokeEllipse(480, 479, 320, 58);
}

function limb(g: Phaser.GameObjects.Graphics, points: number[], color: number, width: number) {
  g.lineStyle(width + 4, 0x091323); g.beginPath(); g.moveTo(points[0]!, points[1]!);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i]!, points[i + 1]!); g.strokePath();
  g.lineStyle(width, color); g.beginPath(); g.moveTo(points[0]!, points[1]!);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i]!, points[i + 1]!); g.strokePath();
}
export function paintFighter(g: Phaser.GameObjects.Graphics, f: Fighter, tick: number) {
  g.clear();
  const brasa = f.char === 'brasa', accent = ROSTER[f.char].color;
  const body = brasa ? 0x702f3d : 0x234b70, skin = brasa ? 0xbc785c : 0xd9a77f;
  const crouch = f.crouch ? 33 : 0;
  const bounce = f.walking ? Math.sin(tick * 0.35) * 4 : Math.sin(tick * 0.07) * 2;
  const hip = -49 + crouch * 0.45, shoulder = -103 + crouch + bounce;
  const stride = f.walking ? Math.sin(tick * 0.35) * 14 : 0;
  const attack = f.move ? Math.sin(Math.min(1, f.age / (MOVES[f.move].startup + 3)) * Math.PI * 0.65) : 0;
  const kick = f.move === 'kick' || f.move === 'low';
  const recoil = f.stun > 0 ? -8 : 0;
  g.setPosition(f.x, 430 - f.y); g.setScale(f.facing, 1);
  // Back leg, then front leg with a distinct boot silhouette.
  limb(g, [-4, hip, -19 - stride, -27, -26 - stride, -4], 0x172a43, 15);
  limb(g, [8, hip, 20 + stride + (kick ? attack * 22 : 0), kick ? hip - attack * 20 : -24,
    kick ? 34 + attack * 64 : 30 + stride, kick ? (f.move === 'low' ? -14 : hip - attack * 34) : -5], body, 17);
  g.fillStyle(0x101e31); g.fillRoundedRect(-37 - stride, -12, 30, 12, 3);
  if (!kick) g.fillRoundedRect(17 + stride, -12, 32, 12, 3);
  // Coat tails and torso; Brasa has a long split sash, Nilo a shoulder harness.
  g.fillStyle(body); g.fillTriangle(-18, hip - 12, -28, hip + 24, 6, hip + 10);
  g.fillStyle(body); g.fillRoundedRect(-23 + recoil, shoulder, 45, hip - shoulder + 10, 9);
  g.fillStyle(accent); g.fillRect(-23 + recoil, hip - 6, 45, 7);
  g.fillStyle(brasa ? 0xc75050 : 0x38799a); g.fillTriangle(-18 + recoil, shoulder + 2, 16 + recoil, shoulder + 2, 7 + recoil, hip - 8);
  if (brasa) { g.fillStyle(accent); g.fillTriangle(-20, hip, -38 - bounce, hip + 40, -9, hip + 10); }
  else { g.lineStyle(5, 0xb6c3bd); g.lineBetween(-17 + recoil, shoulder + 4, 17 + recoil, hip - 12); }
  const headY = shoulder - 18;
  if (brasa) { g.fillStyle(0x502637); g.fillEllipse(-16 + recoil, headY + 9, 23, 46); }
  g.fillStyle(skin); g.fillRoundedRect(-13 + recoil, headY - 13, 28, 32, 8);
  g.fillStyle(brasa ? 0x57283b : 0x15243b); g.fillRoundedRect(-17 + recoil, headY - 18, 32, 16, 5);
  g.fillTriangle(-17 + recoil, headY - 9, -10 + recoil, headY - 29, 3 + recoil, headY - 10);
  g.fillStyle(accent); g.fillRect(-12 + recoil, headY - 3, 28, 5);
  g.fillStyle(0xffffff); g.fillRect(8 + recoil, headY + 1, 5, 3);
  const extension = !kick && f.move ? attack * 58 : 0;
  const fistX = f.block ? 28 : 29 + extension, fistY = f.block ? shoulder - 15 : shoulder + 13;
  limb(g, [-15 + recoil, shoulder + 7, -27, shoulder + 32, 8, shoulder + 20], body, 13);
  limb(g, [15 + recoil, shoulder + 8, 32 + extension * 0.35, shoulder + 26, fistX, fistY], skin, 14);
  g.fillStyle(accent); g.fillRoundedRect(fistX - 8, fistY - 9, 20, 18, 5);
  if (f.block) { g.lineStyle(3, 0xd6f7ff, 0.7); g.beginPath(); g.arc(6, shoulder + 22, 53, -1.1, 1.1); g.strokePath(); }
  if (f.dodge > 10) { g.lineStyle(2, accent, 0.5); for (let i = 0; i < 3; i++) g.lineBetween(35 + i * 8, -100, 60 + i * 8, -30); }
  if (f.move === 'special') { g.lineStyle(2, accent); g.strokeCircle(fistX + 8, fistY, 14 + Math.sin(tick) * 4); }
  g.setAlpha(f.dodge > 10 ? 0.65 : 1);
}

export function paintEffects(g: Phaser.GameObjects.Graphics, match: Match) {
  g.clear();
  for (const f of match.fighters) { g.fillStyle(0x050c18, 0.4); g.fillEllipse(f.x, 435, Math.max(30, 90 - f.y * 0.2), 17); }
  for (const shot of match.shots) {
    const color = ROSTER[match.fighters[shot.owner]!.char].color;
    g.fillStyle(color, 0.2); g.fillEllipse(shot.x - shot.dir * 14, 430 - shot.y, 72, 30);
    g.fillStyle(color); g.fillEllipse(shot.x, 430 - shot.y, 32, 23);
    g.fillStyle(0xfff6d8); g.fillEllipse(shot.x + shot.dir * 4, 430 - shot.y, 15, 12);
  }
  for (const p of match.impacts) {
    const radius = (17 - p.life) * 2 + 7;
    g.lineStyle(3, p.blocked ? 0xffffff : p.color, p.life / 16); g.strokeCircle(p.x, p.y, radius);
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      g.lineBetween(p.x + Math.cos(angle) * radius, p.y + Math.sin(angle) * radius,
        p.x + Math.cos(angle) * (radius + 13), p.y + Math.sin(angle) * (radius + 13));
    }
  }
}
