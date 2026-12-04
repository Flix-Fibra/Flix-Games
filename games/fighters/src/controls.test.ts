import { expect, it } from 'vitest';
import { LAUNCH_DELAY, Match, MOVES } from './combat';
import { Controls, KEY_CONTROLS } from './controls';

function setup() {
  const match = new Match();
  match.phase = 'fight';
  match.fighters[0].x = 400;
  match.fighters[1].x = 513;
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
  expect(match.fighters[0].block).toBe(false);
});

it('releasing an action finger preserves direction and releasing direction restores guard', () => {
  const {match, controls} = setup();
  match.fighters[0].energy = 100;
  controls.press('a', 'left', match);
  controls.press('finger2', 'special', match, 'touch');
  controls.release('finger2');
  expect(controls.read(match)).toMatchObject({move: -1, attack: 'special'});
  expect(controls.read(match)).toMatchObject({move: -1, block: true});
  controls.release('a');
  expect(controls.read(match)).toMatchObject({move: 0, block: true});
});

it('discards opening taps during countdown', () => {
  const {match, controls} = setup();
  match.phase = 'intro';
  controls.press('finger', 'special', match);
  match.phase = 'fight';
  expect(controls.read(match).attack).toBeUndefined();
});

it.each([['brasa','keyboard'], ['brasa','touch'], ['nilo','keyboard'], ['nilo','touch']] as const)('remembers %s’s stance at the special press on %s', (char, device) => {
  for (const low of [false, true]) {
    const match = new Match(char), controls = new Controls();
    match.phase = 'fight';
    match.fighters[0].energy = 100;
    match.freeze = 2;
    if (low) controls.press('direction', 'down', match, device);
    controls.press('attack', 'special', match, device);
    controls.release('attack');
    if (low) controls.release('direction');
    else controls.press('direction', 'down', match, device);
    for (let i = 0; i < 3; i++) match.step([controls.read(match), {}]);
    expect(match.fighters[0]).toMatchObject({move:'special', crouch:low});
  }
});

it('resolves point-blank specials even when the extended palm passes the defender', () => {
  for (const char of ['nilo','brasa'] as const) {
    const match = new Match(char);
    match.phase = 'fight';
    match.fighters[0].x = 400;
    match.fighters[0].energy = 100;
    match.fighters[1].x = 512;
    match.step([{ attack: 'special' }, { block: true }]);
    for (let i = 0; i < MOVES.special.startup + LAUNCH_DELAY + 8; i++) match.step([{}, { block: true }]);
    expect(match.fighters[1].hp).toBe(99);
    expect(match.shots.length).toBe(0);
  }
});

it('maps both PC layouts and guards while retreating on either side', () => {
  const { match, controls, advance } = setup();
  expect(Object.values(KEY_CONTROLS)).toContain('up');
  for (const key of ['KeyQ','KeyZ']) expect(KEY_CONTROLS[key]).toBe('strike');
  for (const key of ['KeyE','KeyX']) expect(KEY_CONTROLS[key]).toBe('special');
  controls.press('A', 'left', match);
  advance(2);
  expect(match.fighters[0].block).toBe(true);
  expect(match.fighters[0].x).toBeLessThan(400);
  match.fighters[1].x = 250;
  advance(1);
  expect(match.fighters[0].block).toBe(false);
  controls.release('A');
  controls.press('D', 'right', match);
  advance(1);
  expect(match.fighters[0].block).toBe(true);
});

it('keeps a jump tapped during the rival’s presentation for the first playable frame', () => {
  const {match, controls, advance} = setup();
  match.fighters[1].energy = 100;
  match.step([{}, {attack:'special', crouch:true}]);
  controls.press('up', 'up', match); controls.release('up');
  advance(MOVES.special.startup);
  expect(match.fighters[0].y).toBe(0);
  expect(match.shots).toHaveLength(1);
  advance(1);
  expect(match.fighters[0].y).toBeGreaterThan(0);
  advance(LAUNCH_DELAY + 36);
  expect(match.fighters[0].hp).toBe(100);
});

it('hits low from crouch and actually damages with a diagonal jump attack', () => {
  for (const direction of ['up','down'] as const) {
    const { match, controls, advance } = setup();
    match.fighters[1].x = 535;
    controls.press('vertical', direction, match);
    controls.press('forward', 'right', match);
    controls.press('attack', 'strike', match);
    advance(1);
    const player = match.fighters[0];
    expect(player.move).toBe(direction === 'up' ? 'air' : 'low');
    advance(12);
    expect(match.fighters[1].hp).toBeLessThan(100);
    if (direction === 'up') {
      expect(player.x).toBeGreaterThan(400);
      expect(player.y).toBeGreaterThan(0);
      advance(50);
      expect(player.y).toBe(0);
      expect(player.airStrikeUsed).toBe(false);
    }
  }
});

it('switches the retreat key after a real jump over the opponent', () => {
  const { match, controls, advance } = setup();
  controls.press('KeyD', 'right', match);
  controls.press('KeyW', 'up', match);
  advance(1);
  controls.release('KeyW');
  controls.release('KeyD');
  advance(45);
  const [player, opponent] = match.fighters;
  expect(player.x).toBeGreaterThan(opponent.x);
  expect(player.facing).toBe(-1);
  controls.press('KeyD', 'right', match);
  advance(1);
  expect(player.block).toBe(true);
  controls.release('KeyD');
  controls.press('KeyA', 'left', match);
  advance(1);
  expect(player.block).toBe(false);
});

it('requires two released taps of one direction within 12 ticks for a dash', () => {
  const { match, controls, advance } = setup();
  match.fighters[1].x = 920;
  controls.press('KeyD', 'right', match); advance(1);
  controls.press('ArrowRight', 'right', match); advance(1);
  expect(match.fighters[0].dash).toBe(0);
  controls.release('KeyD'); controls.release('ArrowRight');
  advance(12); controls.press('KeyD', 'right', match); advance(1);
  expect(match.fighters[0].dash).toBe(0);
  controls.release('KeyD'); controls.press('KeyD', 'right', match); advance(1);
  expect(match.fighters[0].dash).toBe(12);
  const afterFirst = match.fighters[0].x;
  advance(11);
  expect(match.fighters[0].x - afterFirst).toBe(146);
  expect(match.fighters[0].block).toBe(false);
});
