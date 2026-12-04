import { expect, it } from 'vitest';
import { Cpu, Match, SHOT_LIFETIME } from './combat';
import { defaultTraining, isLocalPreview } from './training-panel';

it('restricts the training entry and debug hook to loopback hosts', () => {
  for (const host of ['localhost','127.0.0.1','[::1]']) expect(isLocalPreview(host)).toBe(true);
  for (const host of ['example.org','localhost.example.org','192.168.0.1']) expect(isLocalPreview(host)).toBe(false);
});

it.each([0,1])('keeps fighter %i alive through a special and chip damage, while registering impacts', slot => {
  const rules = defaultTraining(), match = new Match('brasa', rules);
  const key = slot === 0 ? 'immortalPlayer' : 'immortalCpu';
  rules[key] = true; match.phase = 'fight';
  const target = match.fighters[slot]!, owner = 1-slot;
  target.hp = 1;
  function hit(guard: boolean) {
    match.freeze = 0; target.stun = 0;
    const dir = -target.facing;
    match.shots.push({owner, dir, x: target.x - dir * 12, y:100, life:SHOT_LIFETIME});
    match.step(slot === 0 ? [{block:guard}, {}] : [{}, {block:guard}]);
    expect(match.impacts.at(-1)?.blocked).toBe(guard);
  }
  hit(false); hit(true);
  expect(target.hp).toBe(1); expect(match.phase).toBe('fight');
  rules[key] = false; hit(false);
  expect(target.hp).toBe(0); expect(match.phase).toBe('roundEnd');
});

it('keeps the player special ready across casts and resets, and resumes the held round clock', () => {
  const rules = defaultTraining(); rules.fullSpecial = rules.unlimitedTime = true;
  const match = new Match('brasa', rules);
  match.phase = 'fight'; match.timer = 1;
  match.step([{attack:'special'},{}]);
  expect(match.fighters[0]).toMatchObject({move:'special',energy:100});
  expect(match.timer).toBe(1); expect(match.fighters[1].energy).toBeLessThan(100);
  match.startRound(); expect(match.fighters[0].energy).toBe(100);
  rules.fullSpecial = rules.unlimitedTime = false;
  match.phase = 'fight'; match.step([{attack:'special'},{}]);
  expect(match.fighters[0].energy).toBe(0); expect(match.timer).toBe(5939);
  match.startRound(); expect(match.fighters[0].energy).toBe(50);
});

it('lets the dummy switch from walking to holding a posture and back to fighting', () => {
  const rules = defaultTraining(), match = new Match('nilo', rules), ai = new Cpu();
  match.phase = 'fight'; const cpu = match.fighters[1];
  function run(n: number) { for (let i = 0; i < n; i++) match.step([{}, ai.input(match)]); }
  run(5); rules.cpu = 'idle'; run(10); const x = cpu.x;
  run(90); expect(cpu.x).toBe(x); expect(cpu.move).toBeNull();
  rules.cpu = 'crouch'; run(1); expect(cpu.crouch).toBe(true);
  rules.cpu = 'guard'; run(1); expect(cpu.block).toBe(true); expect(cpu.crouch).toBe(false);
  rules.cpu = 'normal'; run(40); expect(cpu.x).toBeLessThan(x);
});
