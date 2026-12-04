// Rebuild Brasa's gait with: node games/fighters/tools/bake-brasa-footwork.cjs
// Requires Node.js and FFmpeg with libwebp. No game-time dependencies.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const out = path.resolve(__dirname, '../public/art/brasa');
const originalWidth = 450;
const originalHeight = 384;
const phaseCount = 32;
const liftLevels = 3;
const gameScale = .56;
const strideInSourcePixels = 72 / gameScale;
const cropLeft = 74;
const cropTop = 28;
const cropWidth = 312;
const cropHeight = 340;

function run(args, input) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { input, maxBuffer: 180 * 1024 * 1024 });
  if (r.error)
    throw new Error('FFmpeg with libwebp must be on PATH: ' + r.error.message);
  if (r.status !== 0)
    throw new Error('FFmpeg failed: ' + r.stderr.toString());
  return r.stdout;
}
function readOriginalPose(offset) {
  return run([
    '-i', path.join(out, 'poses.webp'),
    '-vf', 'crop=450:384:' + offset + ':0', '-frames:v', '1',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1',
  ]);
}
const readyPixels = readOriginalPose(0);
const guardPixels = readOriginalPose(900);
const closedGuardPixels = Buffer.from(readyPixels);
// The two guard stances in the original game art share the same belt. Register the torso
// at the waist and leave all hip, skirt and ankle pixels in the original location.
for (let y = 0; y < 215; y++)
  for (let x = 0; x < originalWidth; x++) {
    const dest = 4 * (y * originalWidth + x);
    if (y < 193 && x >= 6)
      guardPixels.copy(closedGuardPixels, dest, dest - 24, dest - 20);
    else if (y >= 193 && x < 145)
      closedGuardPixels[dest + 3] = 0;
  }
const textureScale = .70;
const sourceWidth = Math.ceil(cropWidth * textureScale);
const sourceHeight = Math.ceil(cropHeight * textureScale);
const entries = [];
const clampUnit = v => Math.max(0, Math.min(1, v));
function smooth(value) {
  const t = clampUnit(value);
  return t * t * (3 - 2 * t);
}
const mix = (a, b, t) => a + (b - a) * t;
// Hip, knee and ankle landmarks in the original 450 × 384 cel, first rear then front.
const legs = [
  [191, 221, 145, 281, 103, 338],
  [239, 222, 309, 267, 329, 338],
];
// During support the local ankle travels exactly opposite the fighter's world displacement.
// The free ankle catches up with a smoothstep while both velocity and heel height
// match at ground contact. Reverse the same phase for a backstep.

function legPose(phase, level, front, bob, sway) {
  const swingStart = front ? .5 : 0;
  const swingTime = clampUnit((phase - swingStart) * 2);
  const delta = (smooth(swingTime) - phase) * strideInSourcePixels;
  const lift = Math.sin(Math.PI * swingTime) ** 2 * (front ? 19 : 16) * level;
  const [hipX, hipY, kneeX, kneeY, ankleX, ankleY] = legs[Number(front)];
  const x = ankleX + delta - hipX - sway;
  const y = ankleY - lift - hipY - bob;
  const r = Math.hypot(x, y);
  const up = Math.hypot(kneeX - hipX, kneeY - hipY);
  const lo = Math.hypot(ankleX - kneeX, ankleY - kneeY);
  const along = (r * r + up * up - lo * lo) / (2 * r);
  const across = Math.sqrt(Math.max(0, up * up - along * along));
  // Two-bone inverse kinematics. Both knees bend towards the opponent.
  const newKneeX = hipX + sway + (along * x + across * y) / r;
  const newKneeY = hipY + bob + (along * y - across * x) / r;
  return {
    delta, lift, kneeX: newKneeX - kneeX, kneeY: newKneeY - kneeY
  };
}

function render(i, liftIndex, closedGuard) {
  const p = i / phaseCount;
  const level = liftIndex / (liftLevels - 1);
  const weightTransfer = Math.sin(p * Math.PI) ** 2;
  const turn = Math.sin(2 * Math.PI * p);
  const shoulderSwing = Math.sin(4 * Math.PI * p);
  const bob = -weightTransfer * 8 + Math.sin(2 * Math.PI * p) ** 2 * 4;
  const sway = turn * 3;
  const rear = legPose(p, level, false, bob, sway);
  const front = legPose(p, level, true, bob, sway);
  const pixels = closedGuard ? closedGuardPixels : readyPixels;
  const pixelsOut = Buffer.alloc(cropWidth * cropHeight * 4);
  const step = 6;
  function warp(x, y, bodyPart) {
    const upper = 1 - smooth((y - 180) / 58);
    const hairWeight = (1 - smooth((x - 115) / 85)) * upper;
    const hands = smooth((x - 255) / 65) * upper;
    const head = 1 - smooth((y - 82) / 112);
    const chestX = sway + (1 + head * .7) * shoulderSwing * 2.1 + hairWeight * (turn * 4 + shoulderSwing * 1.1) - hands * (4 * weightTransfer + 2 * turn);
    const chestY = bob + head * turn * 1.5 + hairWeight * shoulderSwing * 2.4 - hands * (6 * weightTransfer + 4 * turn);
    function deformLeg(l, frontLeg) {
      const [hipX, hipY, kneeX, kneeY, ankleX, ankleY] = legs[Number(frontLeg)];
      function bone(px, py, qx, qy, pdx, pdy, qdx, qdy) {
        const theta = Math.atan2(qy + qdy - py - pdy, qx + qdx - px - pdx) - Math.atan2(qy - py, qx - px);
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        const xx = x - px;
        const yy = y - py;
        return [pdx + (cos - 1) * xx - sin * yy, pdy + sin * xx + (cos - 1) * yy];
      }
      const thigh = bone(hipX, hipY, kneeX, kneeY, sway, bob, l.kneeX, l.kneeY);
      const shin = bone(kneeX, kneeY, ankleX, ankleY, l.kneeX, l.kneeY, l.delta, -l.lift);
      const knee = smooth((y - kneeY + 13) / 26);
      const shoe = smooth((y - ankleY + 9) / 12);
      const hipWeight = smooth((y - (frontLeg ? 211 : 222)) / 43);
      return [mix(sway, mix(mix(thigh[0], shin[0], knee), l.delta, shoe), hipWeight), mix(bob, mix(mix(thigh[1], shin[1], knee), -l.lift, shoe), hipWeight)];
    }
    let dx = chestX;
    let dy = chestY;
    if (bodyPart === 0 || bodyPart === 1) {
      [dx, dy] = deformLeg(bodyPart === 0 ? rear : front, bodyPart === 1);
    }
    else {
      const skirt = smooth((y - 206) / 97);
      dx += skirt * 5 * turn;
      dy -= skirt * 3 * weightTransfer;
    }
    return [x + dx - cropLeft, y + dy - cropTop, x, y];
  }
  function paintTriangle(a, b, c, bodyPart) {
    let x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
    let x1 = Math.min(cropWidth - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    let y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
    let y1 = Math.min(cropHeight - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    const bx = b[0] - a[0];
    const by = b[1] - a[1];
    const cx = c[0] - a[0];
    const cy = c[1] - a[1];
    const det = bx * cy - by * cx;
    if (Math.abs(det) < .01)
      return;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const ankleX = x + .5 - a[0];
        const ankleY = y + .5 - a[1];
        const u = (ankleX * cy - ankleY * cx) / det;
        const v = (ankleY * bx - ankleX * by) / det;
        if (u < -.00001 || v < -.00001 || u + v > 1.00001)
          continue;
        const sx = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]) - .5;
        const sy = a[3] + u * (b[3] - a[3]) + v * (c[3] - a[3]) - .5;
        const xx = Math.floor(sx);
        const yy = Math.floor(sy);
        if (xx < 0 || yy < 0 || xx >= originalWidth - 1 || yy >= originalHeight - 1)
          continue;
        const fx = sx - xx;
        const fy = sy - yy;
        const destination = 4 * (y * cropWidth + x);
        const samples = [yy * originalWidth + xx, yy * originalWidth + xx + 1, (yy + 1) * originalWidth + xx, (yy + 1) * originalWidth + xx + 1];
        const weights = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
        let alpha = 0;
        let r = 0;
        let g = 0;
        let blue = 0;
        for (let j = 0; j < 4; j++) {
          const pix = samples[j];
          if (mask[pix] !== bodyPart)
            continue;
          const s = pix * 4;
          const w = weights[j] * pixels[s + 3];
          alpha += w;
          r += w * pixels[s];
          g += w * pixels[s + 1];
          blue += w * pixels[s + 2];
        }
        if (alpha < .5)
          continue;
        const underAlpha = pixelsOut[destination + 3] * (1 - alpha / 255);
        const total = underAlpha + alpha;
        pixelsOut[destination] = Math.round((r + pixelsOut[destination] * underAlpha) / total);
        pixelsOut[destination + 1] = Math.round((g + pixelsOut[destination + 1] * underAlpha) / total);
        pixelsOut[destination + 2] = Math.round((blue + pixelsOut[destination + 2] * underAlpha) / total);
        pixelsOut[destination + 3] = Math.round(total);
      }
  }
  for (const bodyPart of [3, 0, 1, 2]) {
    let previousRow;
    for (let y = bodyPart < 2 ? 192 : 24; y < 380; y += step) {
      const row = [];
      for (let x = 66; x <= 390; x += step)
        row.push(warp(x, y, bodyPart));
      if (previousRow)
        for (let k = 0; k + 1 < row.length; k++) {
          paintTriangle(previousRow[k], previousRow[k + 1], row[k + 1], bodyPart);
          paintTriangle(previousRow[k], row[k + 1], row[k], bodyPart);
        }
      previousRow = row;
    }
  }
  return pixelsOut;
}
const mask = new Uint8Array(originalWidth * originalHeight).fill(2);

function inside(x, y, outline) {
  let hit = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i];
    const b = outline[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0])
      hit = !hit;
  }
  return hit;
}
const rearLegOutline = [
  [61, 372], [61, 294], [107, 289], [126, 276], [139, 270],
  [144, 252], [155, 237], [167, 226], [176, 222], [185, 224],
  [194, 230], [199, 241], [199, 252], [194, 262], [181, 274],
  [165, 285], [154, 292], [151, 300], [143, 313], [132, 321],
  [122, 330], [119, 340], [126, 370]
];
const frontLegOutline = [
  [265, 209], [287, 209], [360, 228], [391, 372], [268, 372],
  [271, 312], [292, 292], [290, 281], [292, 266], [291, 264],
  [277, 260], [258, 258], [243, 253], [243, 242], [250, 224],
  [255, 216]
];
for (let y = 0; y < originalHeight; y++)
  for (let x = 0; x < originalWidth; x++) {
    const i = y * originalWidth + x;
    const s = i * 4;
    if (inside(x + .5, y + .5, rearLegOutline))
      mask[i] = 0;
    else if (inside(x + .5, y + .5, frontLegOutline))
      mask[i] = 1;
    else if (y > 232 && readyPixels[s + 1] < 65 && ((x > 126 && x < (190 - (y - 253) * .06)) || (x > 239 && x < 278)))
      mask[i] = 3;
  }
// Keep separate upper and lower sections. Three foot-lift heights reuse the
// same torso, and reversing direction can raise the arms without changing feet.
const belt = Math.round((210 - cropTop) * textureScale);

function storePart(name, pixelsOut, from, to) {
  let minX = sourceWidth;
  let minY = sourceHeight;
  let maxX = 0;
  let maxY = 0;
  const data = Buffer.alloc(sourceWidth * sourceHeight * 4);
  for (let y = from; y < to; y++)
    for (let x = 0; x < sourceWidth; x++) {
      const sx = (x + .5) / textureScale - .5;
      const sy = (y + .5) / textureScale - .5;
      const ix = Math.floor(sx);
      const iy = Math.floor(sy);
      let alpha = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let dy = 0; dy <= 1; dy++)
        for (let dx = 0; dx <= 1; dx++) {
          if (ix + dx < 0 || ix + dx >= cropWidth || iy + dy < 0 || iy + dy >= cropHeight)
            continue;
          const k = 4 * ((iy + dy) * cropWidth + ix + dx);
          const weight = (dx ? sx - ix : 1 - sx + ix) * (dy ? sy - iy : 1 - sy + iy) * pixelsOut[k + 3];
          alpha += weight;
          r += pixelsOut[k] * weight;
          g += pixelsOut[k + 1] * weight;
          b += pixelsOut[k + 2] * weight;
        }
      if (alpha < 4)
        continue;
      const d = (y * sourceWidth + x) * 4;
      data[d] = Math.round(r / alpha);
      data[d + 1] = Math.round(g / alpha);
      data[d + 2] = Math.round(b / alpha);
      data[d + 3] = Math.round(alpha);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  entries.push({
    name, minX, minY, w: maxX - minX + 1, h: maxY - minY + 1, data
  });
}
for (let i = 0; i < phaseCount; i++) {
  for (let liftIndex = 0; liftIndex < liftLevels; liftIndex++) {
    const frame = render(i, liftIndex, false);
    storePart('feet-' + liftIndex + '-' + i, frame, belt, sourceHeight);
    if (liftIndex === liftLevels - 1)
      storePart('open-' + i, frame, 0, belt);
  }
  storePart('guard-' + i, render(i, 2, true), 0, belt);
}
entries.sort((a, b) => b.h - a.h);
const width = 1536;
const padding = 2;
const frames = {};
let shelfX = padding;
let shelfY = padding;
let shelfHeight = 0;
for (const e of entries) {
  if (shelfX + e.w + padding > width) {
    shelfX = padding;
    shelfY += shelfHeight + padding;
    shelfHeight = 0;
  }
  e.x = shelfX;
  e.y = shelfY;
  shelfX += e.w + padding;
  shelfHeight = Math.max(shelfHeight, e.h);
}
const height = shelfY + shelfHeight + padding;
const atlas = Buffer.alloc(width * height * 4);
for (const e of entries) {
  for (let y = 0; y < e.h; y++) {
    const start = 4 * ((e.minY + y) * sourceWidth + e.minX);
    e.data.copy(atlas, 4 * ((e.y + y) * width + e.x), start, start + e.w * 4);
  }
  frames[e.name] = {
    frame: {
      x: e.x, y: e.y, w: e.w, h: e.h
    }, rotated: false, trimmed: true, spriteSourceSize: {
      x: e.minX, y: e.minY, w: e.w, h: e.h
    }, sourceSize: { w: sourceWidth, h: sourceHeight }
  };
}
run([
  '-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size', width + 'x' + height,
  '-i', 'pipe:0', '-frames:v', '1', '-c:v', 'libwebp', '-quality', '86',
  '-compression_level', '6', path.join(out, 'footwork.webp'),
], atlas);
const meta = { image: 'footwork.webp', size: { w: width, h: height }, scale: '1' };
fs.writeFileSync(path.join(out, 'footwork.json'), JSON.stringify({ frames, meta }) + '\n');
