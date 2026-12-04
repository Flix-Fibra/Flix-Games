import { expect, it } from 'vitest';
import { Match } from './combat';
import { Controls } from './controls';

function setup() {
  const match = new Match();
  match.phase = 'fight';
  match.fighters[0].x = 400;
  match.fighters[1].x = 460;
  const controls = new Controls();
  const advance = (n: number) => {
    for (let i = 0; i < n; i++) match.step([controls.read(match), {}]);
  };
  return { match, controls, advance };
}

it('buffers a fast second press through contact and hitstop', () => {
  const {match, controls, advance} = setup();
  controls.press('j', 'strike', match);
  controls.release('j');
  controls.press('j', 'strike', match);
  advance(14);
  expect(match.fighters[0].move).toBe('kick');
});

it('does not turn a missed jab into a kick or repeat a held attack', () => {
  const {match, controls, advance} = setup();
  match.fighters[1].x = 800;
  controls.press('j', 'strike', match);
  advance(1);
  controls.release('j'); controls.press('j', 'strike', match);
  advance(70);
  expect(match.fighters[0].move).toBe(null);
  expect(match.fighters[0].block).toBe(true);
});

it('releasing an action finger preserves direction and releasing direction restores guard', () => {
  const {match, controls} = setup();
  controls.press('a', 'left', match);
  controls.press('finger2', 'special', match);
  controls.release('finger2');
  expect(controls.read(match)).toEqual({move: -1, attack: 'special'});
  expect(controls.read(match)).toEqual({move: -1, block: false});
  controls.release('a');
  expect(controls.read(match)).toEqual({move: 0, block: true});
});

it('discards opening taps during countdown', () => {
  const {match, controls} = setup();
  match.phase = 'intro';
  controls.press('finger', 'special', match);
  match.phase = 'fight';
  expect(controls.read(match).attack).toBeUndefined();
});

it('resolves point-blank specials even when the extended palm passes the defender', () => {
  for (const char of ['nilo','brasa'] as const) {
    const match = new Match(char);
    match.phase = 'fight';
    match.fighters[0].x = 400;
    match.fighters[1].x = 452;
    match.step([{ attack: 'special' }, { block: true }]);
    for (let i = 0; i < 25; i++) match.step([{}, { block: true }]);
    expect(match.fighters[1].hp).toBe(99);
    expect(match.shots.length).toBe(0);
  }
});
