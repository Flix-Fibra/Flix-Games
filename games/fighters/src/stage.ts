import type Phaser from 'phaser';
import { ARENA, type Fighter } from './combat';

const assets = import.meta.env.BASE_URL + 'art/stage/';
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const initialView = () => ({ left: 0, top: 0, width: 960, zoom: 1 });
type View = ReturnType<typeof initialView>;

// KO art extends beyond the standing shoulder. Keep the body anchored to the floor.
function silhouetteMargin(f: Fighter, side: number) {
  if (f.hp > 0) return 104;
  if (f.char === 'brasa') return 114;
  return f.facing === side ? 168 : 115;
}

/** The safe margins include the outer shoulder and feet in the widest poses. */
export function frameDuel(view: View, a: Fighter, b: Fighter, elapsedMs: number): View {
  const leftFighter = Math.min(a.x, b.x), rightFighter = Math.max(a.x, b.x);
  const outerLeft = Math.min(a.x - silhouetteMargin(a, -1), b.x - silhouetteMargin(b, -1));
  const outerRight = Math.max(a.x + silhouetteMargin(a, 1), b.x + silhouetteMargin(b, 1));
  const panLeft = Math.min(ARENA.cameraLeft, outerLeft);
  const panRight = Math.max(ARENA.cameraRight, outerRight);
  const edge = clamp(Math.max(110 - leftFighter, rightFighter - 850) / 222, 0, 1);
  const jump = clamp((Math.max(a.y, b.y) - 65) / 160, 0, 1);
  const arenaWidth = panRight - panLeft;
  const required = outerRight - outerLeft;
  const targetWidth = Math.max(960 + edge * 110, 960 + jump * 92, required);
  const ease = 1 - Math.exp(-clamp(elapsedMs, 0, 100) / 115);
  const width = clamp(view.width + (targetWidth - view.width) * ease, required, arenaWidth);
  const center = view.left + view.width / 2;
  const follow = center + ((leftFighter + rightFighter) / 2 - center) * ease;
  const safeLeft = Math.max(panLeft, outerRight - width);
  const safeRight = Math.min(panRight - width, outerLeft);
  const left = clamp(follow - width / 2, safeLeft, safeRight);
  const zoom = 960 / width;
  // Give a high jumper room beneath the HUD; leave the grounded rival's feet visible.
  const top = 430 - (430 + 62 * jump * jump * (3 - 2 * jump)) / zoom;
  return { left, top, width, zoom };
}

export function preloadStage(scene: Phaser.Scene) {
  scene.load.image('aurora-painting', assets + 'aurora.webp');
  scene.load.svg('aurora-platform', assets + 'platform.svg');
}

export function createStage(scene: Phaser.Scene): (view: View) => void {
  const backdrop = scene.add.image(480, 190, 'aurora-painting').setDisplaySize(1440, 810).setDepth(-20);
  scene.add.tileSprite(480, 536, 1536, 46, 'aurora-platform').setDepth(-19);
  // Painted floor markings make the additional space and the two physical ends readable.
  const markings = scene.add.graphics().setDepth(-18);
  for (const limit of [ARENA.left, ARENA.right]) {
    const dir = limit === ARENA.left ? 1 : -1;
    markings.fillStyle(0xd8af71, .47);
    for (let i = 0; i < 5; i++) {
      const x = limit + dir * (i * 12 - 16);
      markings.fillPoints([{x, y: 439}, {x:x + 5, y: 439}, {x:x - dir * 9 + 5, y: 445}, {x:x - dir * 9, y: 445}], true);
    }
  }
  return view => {
    const {left, top, width, zoom} = view;
    const height = 540 / zoom;
    // Phaser's unzoomed viewport is 960×540. centerOn sets the world-space pivot.
    scene.cameras.main.setZoom(zoom).centerOn(left + width / 2, top + height / 2);
    const center = left + width / 2;
    const artWidth = Math.max(1440, width), artHeight = artWidth * 9 / 16;
    if (backdrop.displayWidth !== artWidth) backdrop.setDisplaySize(artWidth, artHeight);
    backdrop.x = clamp(480 + (center - 480) * .38, left + width - artWidth / 2, left + artWidth / 2);
    backdrop.y = clamp(190 + top * .22, top + height - artHeight / 2, top + artHeight / 2);
  };
}
