/** Fixed 60 Hz simulation. No DOM, renderer, wall clock or global randomness. */
export type Character = 'nilo' | 'brasa';
export type Move = 'punch' | 'kick' | 'low' | 'special';
export interface Input { move?: number; jump?: boolean; crouch?: boolean; block?: boolean; run?: boolean; dodge?: boolean; attack?: Move }
export const INTRO_FRAMES = 180;
export const ROSTER = {
  nilo: { name: 'NILO', element: 'Condutor elétrico', color: 0x5ee9ff, speed: 3.4 },
  brasa: { name: 'BRASA', element: 'Pulso de fogo', color: 0xff7958, speed: 3.7 },
};
export const MOVES = {
  punch: { startup: 5, active: 3, recovery: 12, range: 83, damage: 7, stun: 19, cost: 0 },
  kick: { startup: 10, active: 4, recovery: 19, range: 118, damage: 12, stun: 24, cost: 0 },
  low: { startup: 11, active: 4, recovery: 22, range: 105, damage: 10, stun: 22, cost: 0 },
  special: { startup: 24, active: 1, recovery: 29, range: 0, damage: 16, stun: 25, cost: 30 },
} as const;
export interface Fighter {
  char: Character; x: number; y: number; vy: number; facing: number; hp: number; energy: number;
  wins: number; move: Move | null; age: number; connected: boolean; hit: boolean;
  stun: number; dodge: number; dodgeCooldown: number; crouch: boolean; block: boolean;
  walking: boolean; combo: number; comboTimer: number;
}
export interface Shot { owner: number; x: number; y: number; dir: number; life: number }
export interface Impact { x: number; y: number; color: number; life: number; blocked: boolean; move: Move; element: Character; dir: number }
export function fighter(char: Character, x: number, facing: number, wins = 0): Fighter {
  return { char, x, y: 0, vy: 0, facing, hp: 100, energy: 50, wins, move: null, age: 0,
    connected: false, hit: false, stun: 0, dodge: 0, dodgeCooldown: 0, crouch: false, block: false,
    walking: false, combo: 0, comboTimer: 0 };
}
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
export class Match {
  fighters: [Fighter, Fighter]; shots: Shot[] = []; impacts: Impact[] = [];
  phase: 'intro' | 'fight' | 'roundEnd' | 'matchEnd' = 'intro';
  phaseTime = INTRO_FRAMES; timer = 99 * 60; round = 1; freeze = 0; tick = 0; winner: number | null = null;
  constructor(player: Character = 'nilo') {
    this.fighters = [fighter(player, 290, 1), fighter(player === 'nilo' ? 'brasa' : 'nilo', 670, -1)];
  }
  startRound() {
    this.fighters = this.fighters.map((f, i) => fighter(f.char, i ? 670 : 290, i ? -1 : 1, f.wins)) as [Fighter, Fighter];
    this.shots = []; this.impacts = []; this.timer = 5940; this.freeze = 0;
    this.phase = 'intro'; this.phaseTime = INTRO_FRAMES; this.winner = null;
  }
  step(inputs: [Input, Input]) {
    if (this.phase === 'matchEnd') return;
    this.tick++;
    this.impacts = this.impacts.filter(p => --p.life > 0);
    if (this.freeze > 0) { this.freeze--; return; }
    if (this.phase !== 'fight') {
      if (--this.phaseTime <= 0) {
        if (this.phase === 'intro') this.phase = 'fight';
        else if (this.fighters.some(f => f.wins >= 2)) this.phase = 'matchEnd';
        else { this.round++; this.startRound(); }
      }
      return;
    }
    this.timer--;
    this.fighters.forEach((f, i) => this.updateFighter(f, this.fighters[1 - i]!, inputs[i]!, i));
    const [a, b] = this.fighters;
    // Body separation applies on the ground, including walls; jumps can cross sides.
    if (Math.abs(a.y - b.y) < 85 && Math.abs(a.x - b.x) < 50) {
      const dir = a.x <= b.x ? 1 : -1;
      const mid = clamp((a.x + b.x) / 2, 65, 895);
      a.x = mid - dir * 25; b.x = mid + dir * 25;
    }
    // Snapshot active attacks before applying hits, allowing simultaneous trades.
    const strikes = this.fighters.map((f, i) => ({ f, i, move: f.move, active: f.move && !f.hit &&
      f.age >= MOVES[f.move].startup && f.age < MOVES[f.move].startup + MOVES[f.move].active }));
    for (const s of strikes) {
      if (!s.active || !s.move || s.move === 'special') continue;
      const target = this.fighters[1 - s.i]!;
      const dx = (target.x - s.f.x) * s.f.facing;
      const reach = MOVES[s.move].range + (s.f.char === 'nilo' ? 5 : 0);
      if (dx >= 0 && dx < reach && Math.abs(target.y - s.f.y) < (s.move === 'low' ? 35 : 88)) {
        s.f.hit = true; this.damage(s.i, s.move, target, s.f.x);
      }
    }
    for (const shot of this.shots) {
      const previousX = shot.life === 125 ? this.fighters[shot.owner]!.x : shot.x;
      shot.x += shot.dir * (this.fighters[shot.owner]!.char === 'nilo' ? 8 : 6);
      shot.life--;
      const target = this.fighters[1 - shot.owner]!;
      const crossesBody = target.x >= Math.min(previousX, shot.x) - 27 && target.x <= Math.max(previousX, shot.x) + 27;
      const reachesHeight = shot.y >= target.y - 10 && shot.y <= target.y + (target.crouch ? 99 : 156);
      if (crossesBody && reachesHeight) {
        this.damage(shot.owner, 'special', target, target.x - shot.dir * 45, shot.y); shot.life = 0;
      }
    }
    this.shots = this.shots.filter(s => s.life > 0 && s.x > -30 && s.x < 990);
    if (a.hp <= 0 || b.hp <= 0 || this.timer <= 0) {
      this.winner = a.hp === b.hp ? null : a.hp > b.hp ? 0 : 1;
      if (this.winner !== null) this.fighters[this.winner]!.wins++;
      this.phase = 'roundEnd'; this.phaseTime = 130; this.shots = [];
    }
  }
  private updateFighter(f: Fighter, enemy: Fighter, input: Input, index: number) {
    f.walking = false; f.energy = Math.min(100, f.energy + 0.025);
    if (f.comboTimer > 0) f.comboTimer--; else f.combo = 0;
    if (f.dodgeCooldown > 0) f.dodgeCooldown--;
    if (f.y > 0 || f.vy > 0) { f.y = Math.max(0, f.y + f.vy); f.vy -= 0.55; if (f.y === 0) f.vy = 0; }
    if (f.stun > 0) { f.stun--; f.block = false; return; }
    if (f.dodge > 0) { f.dodge--; f.x = clamp(f.x - f.facing * 6, 40, 920); return; }
    if (!f.move) f.facing = enemy.x >= f.x ? 1 : -1;
    const requested = input.attack === 'kick' && input.crouch ? 'low' : input.attack;
    // One cancel route, only after contact. Missed strikes must recover fully.
    const cancel = f.connected && ((f.move === 'punch' && requested === 'kick') || (f.move === 'kick' && requested === 'special'));
    if (f.move) {
      f.age++;
      const data = MOVES[f.move];
      if (f.move === 'special' && f.age === data.startup) {
        this.shots.push({ owner: index, x: f.x + f.facing * (f.char === 'nilo' ? 78 : 90), y: f.y + (f.char === 'nilo' ? 117 : 107), dir: f.facing, life: 125 });
      }
      if (f.age >= data.startup + data.active + data.recovery) f.move = null;
    }
    if ((!f.move || cancel) && requested && f.energy >= MOVES[requested].cost && !input.block) {
      f.move = requested; f.age = 0; f.hit = false; f.connected = false;
      f.energy -= MOVES[requested].cost; f.block = false; f.crouch = requested === 'low';
      return;
    }
    if (f.move) return;
    f.crouch = !!input.crouch && f.y === 0; f.block = !!input.block && f.y === 0;
    if (input.dodge && f.y === 0 && f.dodgeCooldown === 0) {
      f.dodge = 20; f.dodgeCooldown = 65; f.block = false; return;
    }
    if (input.jump && f.y === 0 && !f.block) { f.vy = 11.5; f.y = 0.1; f.crouch = false; }
    const direction = clamp(input.move ?? 0, -1, 1);
    if (!f.crouch && !f.block) {
      f.x = clamp(f.x + direction * ROSTER[f.char].speed * (input.run ? 1.65 : 1), 40, 920);
      f.walking = direction !== 0;
    }
  }
  private damage(owner: number, move: Move, target: Fighter, sourceX: number, height = target.y + (move === 'low' ? 34 : 94)) {
    if (target.dodge > 10) return;
    const attacker = this.fighters[owner]!;
    const blocked = target.block && target.y === 0 && (sourceX - target.x) * target.facing >= 0;
    const amount = MOVES[move].damage + (attacker.char === 'brasa' && move !== 'special' ? 1 : 0);
    target.hp = Math.max(0, target.hp - (blocked ? 1 : Math.max(3, amount - attacker.combo * 2)));
    target.stun = blocked ? 10 : MOVES[move].stun; target.move = null;
    target.x = clamp(target.x + Math.sign(target.x - sourceX) * (blocked ? 8 : 14), 40, 920);
    attacker.connected = !blocked; attacker.energy = Math.min(100, attacker.energy + (blocked ? 2 : 7));
    if (!blocked) { attacker.combo++; attacker.comboTimer = 60; }
    this.freeze = blocked ? 3 : 5;
    this.impacts.push({ x: target.x, y: 430 - height, color: ROSTER[attacker.char].color, life: move === 'special' ? 26 : 16, blocked, move, element: attacker.char, dir: attacker.facing });
  }
}

/** CPU samples public positions/animation on a reaction clock; never reads player input. */
export class Cpu {
  private seed: number; private wait = 0; private held: Input = {};
  constructor(seed = 42, public difficulty: 'easy' | 'normal' = 'normal') { this.seed = seed; }
  private random() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  input(match: Match): Input {
    if (match.phase !== 'fight' || match.freeze) return {};
    if (--this.wait > 0) return { ...this.held, attack: undefined, dodge: false, jump: false };
    this.wait = this.difficulty === 'easy' ? 28 : 15;
    const [player, cpu] = match.fighters; const distance = Math.abs(player.x - cpu.x); const roll = this.random();
    const toward = Math.sign(player.x - cpu.x);
    this.held = {};
    if ((player.move || match.shots.length) && distance < 230 && roll < (this.difficulty === 'easy' ? 0.3 : 0.65)) {
      this.held = { block: true, crouch: player.move === 'low' };
    } else if (distance > 160) {
      this.held = { move: toward, run: distance > 330 };
      if (cpu.energy >= 30 && roll < 0.3) this.held = { attack: 'special' };
      else if (roll > 0.92) this.held.jump = true;
    } else if (distance < 115) {
      this.held = roll < 0.13 ? { dodge: true } : roll < 0.27 ? { block: true } :
        { attack: roll < 0.6 ? 'punch' : 'kick', crouch: roll > 0.85 };
    } else this.held = { move: toward, attack: roll < 0.5 ? 'kick' : undefined };
    return { ...this.held };
  }
}
