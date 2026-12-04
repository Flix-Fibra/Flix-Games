import { describe, expect, it } from 'vitest';
import { ARENA, Cpu, INTRO_FRAMES, LAUNCH_DELAY, LAUNCH_SPEED, Match, MOVES, PROJECTILES, projectileLead, SHOT_SPEED, SPECIAL_PALMS, STANDING_GAP, type Input } from './combat';
const advance = (m: Match, frames: number, a: Input = {}, b: Input = {}) => { for (let n = 0; n < frames; n++) m.step([a, b]); };
function duel() { const m = new Match(); m.phase = 'fight'; m.fighters[0].x = 400; m.fighters[1].x = 400 + STANDING_GAP; return m; }
describe('Flix Fighters combat', () => {
  it('locks input during intro, then starts 99-second clock', () => {
    const m = new Match(); advance(m, INTRO_FRAMES - 1, { move: 1, attack: 'punch' });
    expect(m.fighters[0].x).toBe(290); expect(m.timer).toBe(5940); advance(m, 2); expect(m.timer).toBe(5939);
  });
  it('hits once per move and only after startup', () => {
    const m = duel(); m.step([{ attack: 'punch' }, {}]); advance(m, 4); expect(m.fighters[1].hp).toBe(100);
    advance(m, 1); expect(m.fighters[1].hp).toBe(93); advance(m, 30); expect(m.fighters[1].hp).toBe(93);
  });
  it('misses outside reach', () => { const m = duel(); m.fighters[1].x = 800; advance(m, 25, { attack: 'punch' }); expect(m.fighters[1].hp).toBe(100); });
  it('blocks a standing strike with chip damage', () => {
    const m = duel(); advance(m, 8, { attack: 'punch' }, { block: true }); expect(m.fighters[1].hp).toBe(99);
  });
  it('guards against low attacks while standing or crouching', () => {
    const m = duel(); advance(m, 14, { attack: 'kick', crouch: true }, { block: true }); expect(m.fighters[1].hp).toBe(99);
    const n = duel(); advance(n, 14, { attack: 'kick', crouch: true }, { block: true, crouch: true }); expect(n.fighters[1].hp).toBe(99);
  });
  it('uses each fighter’s drawn kick reach and impact height', () => {
    for (const character of ['nilo', 'brasa'] as const) {
      const m = new Match(character);
      m.phase = 'fight'; m.fighters[0].x = 400; m.fighters[1].x = 555;
      advance(m, 12, { attack: 'kick' });
      if (character === 'brasa') expect(m.impacts).toHaveLength(0);
      else expect(m.impacts[0]).toMatchObject({ x: 535, y: 430 - 148 });
    }
  });
  it('places the Brasa punch and kick at the measured contact frame and misses one pixel beyond reach', () => {
    for (const [move, reach, height] of [['punch',109,125], ['kick',126,124]] as const) {
      for (const side of [-1, 1]) {
        for (const extra of [0, 1]) {
          const m = new Match('brasa'), [p, rival] = m.fighters;
          m.phase = 'fight'; p.x = 480; rival.x = p.x + side * (reach + 20 + extra);
          advance(m, 14, {attack:move});
          if (extra) expect(rival.hp).toBe(100);
          else expect(m.impacts[0]).toMatchObject({x:480 + side * reach, y:430 - height});
        }
      }
    }
  });
  it('can duck a punch and jump clear of a low attack', () => {
    const m = duel(); advance(m, 10, { attack: 'punch' }, { crouch: true });
    expect(m.fighters[1].hp).toBe(100);
    const n = duel(); advance(n, 16, { attack: 'low' }, { jump: true });
    expect(n.fighters[1].hp).toBe(100);
  });
  it('holds its guard pose through blockstun', () => {
    const m = duel(); advance(m, 13, { attack: 'punch' }, { block: true });
    expect(m.fighters[1].stun).toBeGreaterThan(0);
    expect(m.fighters[1].block).toBe(true);
  });
  it('cannot block while attacking', () => {
    const m = duel(); m.step([{}, { attack: 'kick' }]); advance(m, 8, { attack: 'punch' }, { block: true }); expect(m.fighters[1].hp).toBeLessThan(100);
  });
  it('jumps over grounded attacks, lands, and stays inside the arena', () => {
    const m = duel(); advance(m, 15, { jump: true, move: -1 }); expect(m.fighters[0].y).toBeGreaterThan(90);
    advance(m, 60, { move: -1 }); expect(m.fighters[0].y).toBe(0); advance(m, 300, { move: -1, run: true }); expect(m.fighters[0].x).toBe(ARENA.left);
  });
  it('clears a standing rival with either character, in either direction, and turns on landing', () => {
    for (const char of ['brasa', 'nilo'] as const) {
      for (const dir of [-1, 1]) {
        for (const spacing of [50, 90, 120, 150]) {
          const m = new Match(char); m.phase = 'fight';
          const [jumper, rival] = m.fighters;
          jumper.x = 480 - dir * spacing; rival.x = 480;
          let crossed = false;
          for (let frame = 0; frame < 50; frame++) {
            m.step([{ jump: frame === 0, move: frame === 0 ? dir : 0 }, {}]);
            if (jumper.y > 0) expect(jumper.facing).toBe(dir);
            if (!crossed && (jumper.x - rival.x) * dir > 0) {
              expect(jumper.y).toBeGreaterThanOrEqual(rival.char === 'nilo' ? 207 : 184);
              crossed = true;
            }
          }
          expect(crossed).toBe(true); expect(rival.x).toBe(480);
          expect(jumper.y).toBe(0); expect(jumper.facing).toBe(-dir);
          expect(rival.facing).toBe(dir);
        }
      }
    }
  });
  it('allows lateral approach above the shoulders while protecting the grounded stance', () => {
    const m = new Match('brasa'), [p, rival] = m.fighters;
    m.phase = 'fight'; p.x = 480 - STANDING_GAP; rival.x = 480;
    advance(m, 1, {jump:true, move:1}); advance(m, 9);
    expect(p.y).toBeLessThan(207);
    expect(rival.x - p.x).toBeGreaterThan(0);
    expect(rival.x - p.x).toBeLessThan(STANDING_GAP - 15);
    advance(m, 40);
    expect(p.x - rival.x).toBeGreaterThanOrEqual(STANDING_GAP);
  });
  it('accepts a slightly late diagonal, keeps a neutral jump vertical, and prevents walking through a corner', () => {
    const late = duel(), vertical = duel();
    advance(late, 1, {jump: true}); advance(late, 3);
    advance(late, 1, {move: 1}); advance(late, 45);
    expect(late.fighters[0].x).toBeGreaterThan(late.fighters[1].x);
    advance(vertical, 1, {jump: true}); advance(vertical, 15); advance(vertical, 1, {move: 1}); advance(vertical, 40);
    expect(vertical.fighters[0].x).toBe(400);
    const corner = duel(); corner.fighters[0].x = ARENA.right - STANDING_GAP; corner.fighters[1].x = ARENA.right;
    advance(corner, 1, {jump: true, move: 1}); advance(corner, 48);
    expect(corner.fighters.map(f => f.x)).toEqual([ARENA.right - STANDING_GAP, ARENA.right]);
  });
  it('separates grounded bodies at the wall', () => {
    const m = duel(); m.fighters[0].x = ARENA.left; m.fighters[1].x = ARENA.left + 10; m.step([{}, {}]);
    expect(m.fighters[0].x).toBeGreaterThanOrEqual(ARENA.left); expect(m.fighters[1].x - m.fighters[0].x).toBe(STANDING_GAP);
  });
  it('can interrupt a dash on hit, and a dash stops at an occupied wall', () => {
    const m = duel(); advance(m, 1, {attack:'punch'}, {dash:-1});
    advance(m, 5); expect(m.fighters[1].hp).toBeLessThan(100); expect(m.fighters[1].dash).toBe(0);
    const wall = duel(); wall.fighters[0].x = ARENA.right - STANDING_GAP - 28; wall.fighters[1].x = ARENA.right;
    advance(wall, 1, {dash:1}); advance(wall, 15);
    expect(wall.fighters.map(f=>f.x)).toEqual([ARENA.right - STANDING_GAP, ARENA.right]);
  });
  it('extends a full dash in either direction and stops at a standing opponent', () => {
    for (const side of [-1, 1]) {
      for (const forward of [false, true]) {
        const m = duel(), [p, rival] = m.fighters;
        p.x = 480; rival.x = 480 + side * 355;
        advance(m, 1, {dash: forward ? side : -side}); advance(m, 11);
        expect(Math.abs(p.x - 480)).toBeCloseTo(forward ? 152 : 152 * .82);
      }
      const m = duel(), [p, rival] = m.fighters;
      p.x = 480 - side * 143; rival.x = 480;
      advance(m, 1, {dash:side}); advance(m, 30, {move:side});
      expect(rival.x).toBe(480);
      expect(p.x).toBe(480 - side * STANDING_GAP);
      expect(p.walking).toBe(false);
    }
  });
  it('leaves room between standing opponents while both characters can land a jab or a kick', () => {
    for (const char of ['nilo', 'brasa'] as const) {
      for (const side of [-1, 1]) {
        for (const attack of ['punch', 'kick'] as const) {
          const m = new Match(char), [a,b] = m.fighters;
          m.phase = 'fight'; a.x = 480 - side * 165; b.x = 480;
          advance(m, 45, {move:side}, {move:-side});
          expect(Math.abs(a.x - b.x)).toBeCloseTo(STANDING_GAP);
          advance(m, 15, {attack});
          expect(b.hp).toBeLessThan(100);
        }
      }
    }
  });
  it('spends energy once, spawns and resolves a projectile', () => {
    const m = duel(); m.fighters[1].x = 650; m.fighters[0].energy = 100; m.step([{ attack: 'special' }, {}]);
    expect(m.fighters[0].energy).toBe(0); advance(m, 100); expect(m.fighters[1].hp).toBe(68); expect(m.shots).toHaveLength(0);
  });
  it.each([['brasa',1], ['brasa',-1], ['nilo',1], ['nilo',-1]] as const)('only the low special hits a ducking defender as %s facing %i', (char, dir) => {
    for (const low of [false, true]) {
      for (const block of [false, true]) {
        const m = new Match(char), [caster, target] = m.fighters;
        m.phase = 'fight'; caster.energy = 100; caster.x = 460; target.x = caster.x + 340 * dir;
        const defend = {crouch:true, block};
        m.step([{attack:'special', crouch:low}, defend]);
        advance(m, MOVES.special.startup - 1, {crouch:!low}, defend);
        expect(m.shots).toHaveLength(0);
        const palm = SPECIAL_PALMS[char][low ? 'crouching' : 'standing'];
        expect(caster.crouch).toBe(low);
        m.step([{}, defend]);
        const handX = caster.x + palm.x * dir;
        expect(m.shots[0]?.x).toBeCloseTo(handX + projectileLead(char) * PROJECTILES[char].initialScale * dir);
        expect(m.shots[0]).toMatchObject({y:palm.y, dir});
        advance(m, LAUNCH_DELAY, {}, defend);
        expect(m.shots[0]?.x).toBeCloseTo(handX + (projectileLead(char) + LAUNCH_SPEED * LAUNCH_DELAY) * dir);
        let x = m.shots[0]!.x;
        for (let i = 0; i < 80 && m.shots.length; i++) {
          m.step([{}, defend]);
          x += SHOT_SPEED * dir;
          if (m.shots.length) expect(m.shots[0]).toMatchObject({x, y:palm.y, dir});
        }
        expect(target.hp).toBe(low ? (block ? 99 : 68) : 100);
        expect(m.impacts).toHaveLength(low ? 1 : 0);
      }
    }
  });
  it('keeps a clean overhead miss and a jump over the low fire safe', () => {
    const m = new Match('brasa'), [,nilo] = m.fighters;
    m.phase = 'fight';
    m.shots.push({owner:0, x:nilo.x - 65, y:140, dir:1, life:90});
    advance(m, 28, {}, {crouch:true});
    expect(nilo.hp).toBe(100);
    const n = new Match('brasa');
    n.phase = 'fight'; n.fighters[0].energy = 100; n.fighters[0].x = 400; n.fighters[1].x = 640;
    n.step([{attack:'special', crouch:true}, {}]);
    advance(n, MOVES.special.startup);
    n.step([{}, {jump:true}]);
    advance(n, 50);
    expect(n.fighters[1].hp).toBe(100);
  });
  it.each(['brasa','nilo'] as const)('resolves the visible %s projectile against either wall after the reaction window', char => {
    for (const dir of [-1, 1]) {
      const m = new Match(char), [caster, target] = m.fighters;
      m.phase = 'fight'; caster.energy = 100;
      target.x = dir > 0 ? ARENA.right : ARENA.left;
      caster.x = target.x - dir * STANDING_GAP;
      m.step([{attack:'special'},{}]);
      advance(m, MOVES.special.startup + LAUNCH_DELAY);
      expect((m.shots[0]!.x - target.x) * dir).toBeGreaterThan(0);
      expect(target.hp).toBe(100);
      advance(m, 1);
      expect(target.hp).toBe(68);
    }
  });
  it.each(['brasa', 'nilo'] as const)('checks the defender’s current stance as %s’s high shot arrives', char => {
    for (const side of [-1, 1]) {
      for (const duckAtContact of [false, true]) {
        const m = new Match(char), [caster, target] = m.fighters;
        m.phase = 'fight'; caster.energy = 100; caster.x = 480; target.x = caster.x + 330 * side;
        m.step([{attack:'special'}, {crouch:!duckAtContact}]);
        advance(m, MOVES.special.startup + 3, {}, {crouch:!duckAtContact});
        expect(m.shots).toHaveLength(1);
        advance(m, 55, {}, {crouch:duckAtContact});
        expect(target.hp).toBe(duckAtContact ? 100 : 68);
      }
    }
  });
  it.each(['brasa', 'nilo'] as const)('keeps %s’s airborne cast in the air through release and lands normally', char => {
    for (const late of [false, true]) {
      const m = new Match(char), [caster, target] = m.fighters;
      m.phase = 'fight'; caster.energy = 100; caster.x = 240; target.x = 910;
      if (late) {
        m.step([{jump:true}, {}]);
        advance(m, 32);
        expect(caster.vy).toBeLessThan(0);
      }
      m.step([{attack:'special', crouch:true, jump:!late}, {}]);
      expect(caster).toMatchObject({crouch:false, specialStance:'airborne'});
      expect(caster.energy).toBe(0);
      for (let i = 0; i < 6 && !m.presenting; i++) m.step([{}, {}]);
      expect(m.presenting).toBe(true);
      const lift = caster.y;
      advance(m, MOVES.special.startup - 1);
      expect(m.shots).toHaveLength(0);
      m.step([{}, {}]);
      expect(caster.y).toBe(lift);
      expect(lift).toBeGreaterThan(0);
      const y = caster.y + SPECIAL_PALMS[char].airborne.y;
      expect(m.shots[0]?.y).toBeCloseTo(y);
      advance(m, 50);
      expect(m.shots[0]?.y).toBeCloseTo(y);
      expect(caster).toMatchObject({y:0, move:null, specialStance:'standing'});
    }
  });
  it.each([0, 50, 99, 99.99])('rejects a special requested with %f energy', energy => {
    const m = duel(); m.fighters[0].energy = energy;
    m.step([{ attack: 'special' }, {}]);
    expect(m.fighters[0].move).toBeNull();
    expect(m.presenting).toBe(false);
  });
  it('freezes the arena, an earlier shot and the rival throughout the presentation', () => {
    const m = duel(), [caster, rival] = m.fighters;
    caster.energy = 100; rival.stun = 20;
    m.shots.push({owner:1, x:750, y:125, dir:-1, life:80});
    m.step([{attack:'special'}, {}]);
    const rivalAtStart = {...rival}, timer = m.timer, tick = m.tick;
    advance(m, MOVES.special.startup, {}, {move:1, jump:true});
    expect(rival).toEqual(rivalAtStart);
    expect([m.timer, m.tick]).toEqual([timer, tick]);
    expect(m.shots[0]).toMatchObject({x:750, life:80});
    expect(m.shots[1]).toMatchObject({owner:0, launchDelay:LAUNCH_DELAY});
    advance(m, 1);
    expect(m.timer).toBe(timer - 1);
    expect(m.shots[0]?.x).toBe(750 - SHOT_SPEED);
  });
  it('completes simultaneous casts with one shot and one payment per fighter', () => {
    const m = duel();
    m.fighters.forEach(f => { f.energy = 100; });
    m.step([{attack:'special'}, {attack:'special'}]);
    advance(m, MOVES.special.startup);
    expect(m.presenting).toBe(false);
    expect(m.shots.map(s => s.owner)).toEqual([0, 1]);
    expect(m.fighters.map(f => f.energy)).toEqual([0, 0]);
    advance(m, LAUNCH_DELAY + 8);
    expect(m.fighters.map(f => f.hp)).toEqual([68, 68]);
  });
  it.each([-1, 1])('allows one aerial dash per jump in direction %i and rearms at landing', dir => {
    const m = duel(), [p, rival] = m.fighters;
    p.x = 430; rival.x = 1000;
    advance(m, 1, {jump:true}); advance(m, 3);
    const startX = p.x, startY = p.y;
    advance(m, 1, {dash:dir}); advance(m, 11);
    expect(Math.abs(p.x - startX)).toBeCloseTo(dir === 1 ? 152 : 124.64);
    expect(p.y).toBeGreaterThan(startY);
    advance(m, 12); advance(m, 1, {dash:-dir});
    expect(p.airDashUsed).toBe(true); expect(p.dash).toBe(0);
    advance(m, 30);
    expect(p.y).toBe(0); expect(p.airDashUsed).toBe(false);
    advance(m, 1, {jump:true}); advance(m, 1, {dash:dir});
    expect(p.dash).toBe(12);
  });
  it('only cancels a confirmed punch into kick', () => {
    const m = duel(); advance(m, 6, { attack: 'punch' }); advance(m, 5); m.step([{ attack: 'kick' }, {}]); expect(m.fighters[0].move).toBe('kick');
    const n = duel(); n.fighters[1].x = 700; advance(n, 6, { attack: 'punch' }); n.step([{ attack: 'kick' }, {}]); expect(n.fighters[0].move).toBe('punch');
  });
  it('has dodge invulnerability followed by vulnerability and cooldown', () => {
    const m = duel(); m.fighters[1].x = 920; m.fighters[0].x = 850;
    advance(m, 7, { attack: 'punch' }, { dodge: true }); expect(m.fighters[1].hp).toBe(100);
    advance(m, 15); expect(m.fighters[1].dodge).toBe(0); expect(m.fighters[1].dodgeCooldown).toBeGreaterThan(0);
  });
  it('awards KO once and ends match at two wins', () => {
    const m = duel(); m.fighters[0].wins = 1; m.fighters[1].hp = 1; advance(m, 6, { attack: 'punch' });
    expect(m.phase).toBe('roundEnd'); expect(m.fighters[0].wins).toBe(2); advance(m, 150); expect(m.phase).toBe('matchEnd');
    const tick = m.tick; advance(m, 500); expect(m.tick).toBe(tick);
  });
  it('finishes the winning kick and grounds the knocked-out fighter before the result', () => {
    for (const char of ['brasa', 'nilo'] as const) {
      const m = new Match(char);
      m.phase = 'fight';
      const [winner, loser] = m.fighters;
      winner.x = 400; winner.wins = 1;
      loser.x = 490; loser.hp = 1; loser.y = 58; loser.vy = 4;
      m.step([{attack:'kick'}, {}]);
      advance(m, 10);
      expect(m.phase).toBe('roundEnd');
      const airborneY = loser.y;
      expect(airborneY).toBeGreaterThan(0);
      expect(m.endingFor(loser)).toEqual({kind:'ko', age:0, groundedAge:-1});
      expect(m.endingFor(winner)?.kind).toBe('win');
      expect(winner.move).toBeNull();
      expect(m.endingFor(winner)?.finisher).toEqual({move:'kick', age:10});
      const time = m.timer;
      advance(m, m.freeze);
      expect(loser.y).toBe(airborneY);
      advance(m, 22, {attack:'special'}, {jump:true, dash:1});
      expect(loser.y).toBe(0);
      expect(m.endingFor(loser)!.groundedAge).toBeGreaterThan(0);
      expect(m.timer).toBe(time); expect(m.shots).toHaveLength(0);
      advance(m, 130);
      expect(m.phase).toBe('matchEnd');
      expect(winner.wins).toBe(2);
    }
  });
  it('steps clear of a grounded knockout at either wall and stops on the final pose', () => {
    for (const char of ['brasa', 'nilo'] as const) {
      for (const side of [-1, 1]) {
        const m = new Match(char), [winner, loser] = m.fighters;
        m.phase = 'fight';
        loser.x = side === 1 ? ARENA.right : ARENA.left;
        winner.x = loser.x - side * 57;
        loser.hp = 1;
        advance(m, 6, {attack:'punch'});
        expect(m.phase).toBe('roundEnd');
        advance(m, 20);
        expect(m.endingFor(winner)?.retreatDistance).toBeGreaterThan(0);
        advance(m, 50);
        expect(Math.abs(winner.x - loser.x)).toBeGreaterThanOrEqual(loser.char === 'nilo' ? 212 : 164);
        const rest = [winner.x, loser.x];
        advance(m, 20);
        expect([winner.x, loser.x]).toEqual(rest);
        expect(m.endingFor(winner)?.retreatDistance).toBeUndefined();
      }
    }
  });
  it('plays timeout and draw endings for living fighters and clears them on the next round', () => {
    for (const tie of [false, true]) {
      const m = duel(), [a, b] = m.fighters;
      m.timer = 1; a.hp = tie ? b.hp : 50;
      m.step([{ jump:true, attack:'special', move:1 }, {}]);
      expect(m.endingFor(a)?.kind).toBe(tie ? 'draw' : 'loss');
      expect(m.endingFor(b)?.kind).toBe(tie ? 'draw' : 'win');
      advance(m, 55);
      expect(a.y).toBe(0); expect(a.hp).toBe(tie ? 100 : 50); expect(a.move).toBeNull();
      expect(m.endingFor(a)!.groundedAge).toBeGreaterThan(0);
      advance(m, 75);
      expect(m.phase).toBe('intro');
      expect(m.endingFor(a)).toBeUndefined(); expect(m.endingFor(m.fighters[0])).toBeUndefined();
    }
  });
  it('plays two knockouts on a simultaneous final hit and grants neither fighter a win', () => {
    const m = duel();
    m.fighters.forEach(f => { f.hp = 1; });
    advance(m, 6, {attack:'punch'}, {attack:'punch'});
    expect(m.phase).toBe('roundEnd');
    expect(m.winner).toBeNull();
    expect(m.fighters.map(f => m.endingFor(f)?.kind)).toEqual(['ko','ko']);
    expect(m.fighters.map(f => f.wins)).toEqual([0,0]);
  });
  it('resolves timeout by health and resets resources next round', () => {
    const m = duel(); m.timer = 1; m.fighters[0].hp = 50; m.step([{}, {}]); expect(m.winner).toBe(1);
    advance(m, 130); expect(m.round).toBe(2); expect(m.fighters[0].hp).toBe(100); expect(m.fighters[1].wins).toBe(1); expect(m.timer).toBe(5940);
  });
  it('repeats tied round without granting wins', () => {
    const m = duel(); m.timer = 1; m.step([{}, {}]); expect(m.winner).toBeNull(); advance(m, 130); expect(m.fighters.map(f => f.wins)).toEqual([0, 0]);
  });
  it('seeded CPU can finish matches and is deterministic for both characters', () => {
    for (const character of ['nilo', 'brasa'] as const) {
      const run = () => {
        const m = new Match(character), ai = new Cpu(17); let frames = 0;
        while (m.phase !== 'matchEnd' && frames++ < 24000) m.step([{}, ai.input(m)]);
        expect(m.phase).toBe('matchEnd'); expect(m.winner).toBe(1); return JSON.stringify(m);
      };
      expect(run()).toBe(run());
    }
  });
});
