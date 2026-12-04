import { expect, it } from 'vitest';
import { ARENA, fighter } from './combat';
import { frameDuel, initialView } from './stage';

it('tracks either edge past the old walls and always frames both fighters', () => {
  const a = fighter('brasa', 290, 1), b = fighter('nilo', 670, -1);
  let view = frameDuel(initialView(), a, b, 16);
  expect(view).toEqual(initialView());
  for (const [x, y] of [[ARENA.left, 0], [960, ARENA.right], [ARENA.left, ARENA.right]] as const) {
    a.x = x; b.x = y;
    for(let i = 0; i < 50; i++) {
      view = frameDuel(view, a, b, 1000 / 60);
      expect(view.left).toBeGreaterThanOrEqual(ARENA.cameraLeft);
      expect(view.left + view.width).toBeLessThanOrEqual(ARENA.cameraRight + .001);
      for (const f of [a, b]) {
        const screenX = (f.x - view.left) * view.zoom;
        expect(screenX).toBeGreaterThan(65); expect(screenX).toBeLessThan(895);
      }
    }
    expect(view.width).toBeGreaterThan(1040);
  }
});
it('leaves room for the HUD above a jumping fighter and the grounded rival below', () => {
  const a = fighter('nilo', 460, 1), b = fighter('brasa', 500, -1);
  let view = initialView();
  for (let f = 0; f <= 20; f++) {
    a.y = 22.5 * f - 1.15 * f * (f - 1) / 2;
    view = frameDuel(view, a, b, 1000 / 60);
  }
  const hair = (430 - a.y - 161 - view.top) * view.zoom;
  expect(hair).toBeGreaterThan(100);
  expect((430 - view.top) * view.zoom).toBeLessThan(500);
});

it('keeps Nilo’s extended foot and head inside the camera in either corner, facing either way', () => {
  for (const wall of [ARENA.left, ARENA.right]) {
    for (const facing of [-1, 1]) {
      const nilo = fighter('nilo', wall, facing), brasa = fighter('brasa', 480, -facing);
      nilo.hp = 0;
      const view = frameDuel(initialView(), nilo, brasa, 16);
      for (const extremity of [nilo.x - facing * 109, nilo.x + facing * 162]) {
        expect(extremity).toBeGreaterThan(view.left);
        expect(extremity).toBeLessThan(view.left + view.width);
      }
    }
  }
});
