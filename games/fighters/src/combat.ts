/** Fixed 60 Hz simulation. No DOM, renderer, wall clock or global randomness. */
export type Character = 'nilo' | 'brasa';
export type Move = 'punch' | 'kick' | 'low' | 'air' | 'special';
export type SpecialStance = 'standing' | 'crouching' | 'airborne';
export interface Input { move?: number; jump?: boolean; crouch?: boolean; block?: boolean; run?: boolean; dodge?: boolean; dash?: number; attack?: Move }
export interface TrainingRules {
  cpu: 'normal' | 'idle' | 'crouch' | 'guard';
  immortalPlayer: boolean;
  immortalCpu: boolean;
  fullSpecial: boolean;
  unlimitedTime: boolean;
}
export const ARENA = { left: -112, right: 1072, cameraLeft: -224, cameraRight: 1184 } as const;
export const STANDING_GAP = 112;
export const CROUCH_HEIGHT = 108;
// World pixels from the fighter's foot anchor to the palms in the release drawing.
export const SPECIAL_PALMS = {
  brasa: {standing:{x:84, y:130}, crouching:{x:78, y:104}, airborne:{x:75, y:107}},
  nilo: {standing:{x:97, y:143}, crouching:{x:97, y:104}, airborne:{x:100, y:106}},
} as const satisfies Record<Character, Record<SpecialStance, {x:number; y:number}>>;
export const SHOT_SPEED = 10;
export const SHOT_LIFETIME = 750 / SHOT_SPEED; // 750 world pixels of free flight.
export const LAUNCH_DELAY = 14;
export const LAUNCH_SPEED = 3;
// Shot.x tracks the beak/blade. The release pivot is on the tail/grip at the hand.
export const PROJECTILES = {
  brasa: {width:136, hand:.12, tip:.94, initialScale:.62},
  nilo: {width:152, hand:.43, tip:.96, initialScale:1},
} as const;
export function projectileScale(char: Character, delay = 0) {
  return 1 - (1 - PROJECTILES[char].initialScale) * delay / LAUNCH_DELAY;
}
export function projectileLead(char: Character) {
  const art = PROJECTILES[char];
  return art.width * (art.tip - art.hand);
}
const DASH_SPEED = [6, 11, 15, 18, 19, 19, 18, 15, 12, 9, 6, 4] as const;
export const INTRO_FRAMES = 180;
export const ROSTER = {
  nilo: { name: 'NILO', element: 'Condutor elétrico', color: 0x5ee9ff, speed: 3.4 },
  brasa: { name: 'BRASA', element: 'Pulso de fogo', color: 0xff7958, speed: 3.7 },
};
// 60 Hz. Both fighters clear the taller standing silhouette during the middle of the arc.
const JUMP = { lift: 22.5, gravity: 1.15, speed: 6.6, directionWindow: 6 } as const;
export const MOVES = {
  punch: { startup: 5, active: 3, recovery: 12, damage: 7, stun: 19, cost: 0 },
  kick: { startup: 10, active: 4, recovery: 19, damage: 12, stun: 24, cost: 0 },
  air: { startup: 6, active: 8, recovery: 12, damage: 11, stun: 18, cost: 0 },
  low: { startup: 11, active: 4, recovery: 22, damage: 10, stun: 22, cost: 0 },
  special: { startup: 48, active: 1, recovery: 29, damage: 32, stun: 25, cost: 100 },
} as const;
// Tip of the extended limb in the first active drawing, measured from the planted foot.
const CONTACT = {
  brasa: { punch: [109, 125], kick: [126, 124], low: [134, 38], air: [97, 6] },
  nilo: { punch: [97, 162], kick: [137, 148], low: [139, 14], air: [124, 7] },
} as const;
const BODY_HALF_WIDTH = 20;
const MELEE_IMPACT_FRAMES = 16;
function bodyHeight(f: Fighter) {
  if (f.crouch) return CROUCH_HEIGHT;
  return f.char === 'nilo' ? 207 : 184;
}
export interface FighterEnding {
  kind: 'ko' | 'loss' | 'win' | 'draw';
  age: number;
  /** Pose of the decisive melee hit, for its hitstop and brief visual recovery. */
  finisher?: { move: Move; age: number };
  /** Distance through the winner's step away from the falling opponent. */
  retreatDistance?: number;
  /** Steps since landing during the ending. Negative while still airborne. */
  groundedAge: number;
}
export interface Fighter {
  char: Character; x: number; y: number; vy: number; facing: number; hp: number; energy: number;
  airStrikeUsed: boolean; airDashUsed: boolean; airVelocity: number; walkVelocity: number;
  dash: number; dashDir: number; dashCooldown: number;
  wins: number; move: Move | null; specialStance: SpecialStance; age: number; connected: boolean; hit: boolean;
  stun: number; dodge: number; dodgeCooldown: number; crouch: boolean; block: boolean;
  walking: boolean; combo: number; comboTimer: number;
}
export interface Shot { owner: number; x: number; y: number; dir: number; life: number; launchDelay?: number }
export interface Impact { x: number; y: number; color: number; life: number; blocked: boolean; move: Move; element: Character; dir: number }
export function fighter(char: Character, x: number, facing: number, wins = 0): Fighter {
  return { char, x, y: 0, vy: 0, facing, hp: 100, energy: 50, wins, airStrikeUsed: false, airDashUsed: false, airVelocity: 0, walkVelocity: 0, dash: 0, dashDir: 0, dashCooldown: 0, move: null, specialStance: 'standing', age: 0,
    connected: false, hit: false, stun: 0, dodge: 0, dodgeCooldown: 0, crouch: false, block: false,
    walking: false, combo: 0, comboTimer: 0 };
}
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function advanceFlight(f: Fighter, carryX = true) {
  f.y = Math.max(0, f.y + f.vy);
  f.vy -= JUMP.gravity;
  if (carryX) f.x = clamp(f.x + f.airVelocity, ARENA.left, ARENA.right);
  if (f.y === 0) {
    f.vy = 0;
    f.airVelocity = 0;
    f.airStrikeUsed = false;
    f.airDashUsed = false;
    if (f.move === 'air') f.move = null;
    f.specialStance = 'standing';
  }
}
// The shoulders narrow near the head. A jumper can exchange sides once the feet clear it.
function separateBodies(a: Fighter, b: Fighter, side: number, startA = a.x, startB = b.x) {
  const lower = a.y <= b.y ? a : b;
  const height = bodyHeight(lower);
  const overlapHeight = height - Math.abs(a.y - b.y);
  if (overlapHeight <= 0) return;
  // The wider standing stance belongs to the legs. Clear the shoulders on
  // the way up without letting the feet cross a rival's head before the apex.
  const gap = STANDING_GAP * Math.min(1, overlapHeight / (height * .68));
  if ((b.x - a.x) * side >= gap) return;
  if ((a.y > 0) !== (b.y > 0)) {
    const jumper = a.y > 0 ? a : b;
    const grounded = jumper === a ? b : a;
    const direction = jumper === a ? -side : side;
    const contact = grounded.x + direction * gap;
    jumper.x = clamp(contact, ARENA.left, ARENA.right);
    if (jumper.x !== contact) grounded.x = clamp(jumper.x - direction * gap, ARENA.left, ARENA.right);
  } else {
    // A grounded approach stops at the defender. When both close the gap, each
    // gives up the fraction of the closing distance supplied by their movement.
    const approachA = Math.max(0, (a.x - startA) * side);
    const approachB = Math.max(0, (startB - b.x) * side);
    const total = approachA + approachB;
    const shareA = total > 0 ? approachA / total : .5;
    const penetration = gap - (b.x - a.x) * side;
    const contactA = a.x - side * penetration * shareA;
    const middle = clamp(contactA + side * gap / 2, ARENA.left + gap / 2, ARENA.right - gap / 2);
    a.x = middle - side * gap / 2;
    b.x = middle + side * gap / 2;
  }
}
function presentingSpecial(f: Fighter) {
  if (f.move !== 'special' || f.age >= MOVES.special.startup) return false;
  // A simultaneous jump + special first clears the floor before taking its pose.
  return f.specialStance !== 'airborne' || f.y >= 72 || f.vy <= 0;
}
export class Match {
  fighters: [Fighter, Fighter]; shots: Shot[] = []; impacts: Impact[] = [];
  phase: 'intro' | 'fight' | 'roundEnd' | 'matchEnd' = 'intro';
  phaseTime = INTRO_FRAMES; timer = 99 * 60; round = 1; freeze = 0; tick = 0; winner: number | null = null;
  private endings = new Map<Fighter, FighterEnding>();
  private presentationTicks = 0;
  get presenting() { return this.phase === 'fight' && this.fighters.some(presentingSpecial); }
  get inputTick() { return this.tick + this.presentationTicks; }
  endingFor(f: Fighter) { return this.endings.get(f); }
  roundFightTicks = 0;
  constructor(player: Character = 'nilo', readonly training?: TrainingRules) {
    this.fighters = [fighter(player, 290, 1), fighter(player === 'nilo' ? 'brasa' : 'nilo', 670, -1)];
    this.refreshTrainingMeter();
  }
  refreshTrainingMeter() {
    if (this.training?.fullSpecial) this.fighters[0].energy = MOVES.special.cost;
  }
  startRound() {
    this.endings.clear();
    this.fighters = this.fighters.map((f, i) => fighter(f.char, i ? 670 : 290, i ? -1 : 1, f.wins)) as [Fighter, Fighter];
    this.shots = []; this.impacts = []; this.timer = 5940; this.freeze = 0;
    this.roundFightTicks = 0; this.refreshTrainingMeter();
    this.phase = 'intro'; this.phaseTime = INTRO_FRAMES; this.winner = null;
  }
  step(inputs: [Input, Input]) {
    if (this.phase === 'matchEnd') return;
    if (this.presenting) {
      this.presentationTicks++;
      this.fighters.forEach((f, owner) => {
        if (!presentingSpecial(f)) return;
        if (++f.age !== MOVES.special.startup) return;
        const palm = SPECIAL_PALMS[f.char][f.specialStance];
        const lead = projectileLead(f.char) * PROJECTILES[f.char].initialScale;
        this.shots.push({owner, x:f.x + f.facing * (palm.x + lead), y:f.y + palm.y, dir:f.facing,
          life:SHOT_LIFETIME, launchDelay:LAUNCH_DELAY});
      });
      return;
    }
    this.tick++;
    this.impacts = this.impacts.filter(p => --p.life > 0);
    if (this.freeze > 0) { this.freeze--; return; }
    if (this.phase !== 'fight') {
      if (this.phase === 'roundEnd') this.advanceEnding();
      if (--this.phaseTime <= 0) {
        if (this.phase === 'intro') this.phase = 'fight';
        else if (this.fighters.some(f => f.wins >= 2)) this.phase = 'matchEnd';
        else { this.round++; this.startRound(); }
      }
      return;
    }
    this.roundFightTicks++;
    if (!this.training?.unlimitedTime) this.timer--;
    const [a, b] = this.fighters;
    const startA = a.x, startB = b.x;
    const previousSide = Math.sign(startB - startA) || a.facing;
    this.fighters.forEach((f, i) => this.updateFighter(f, this.fighters[1 - i]!, inputs[i]!));
    separateBodies(a, b, previousSide, startA, startB);
    if (a.walking && Math.abs(a.x - startA) < .01) { a.walking = false; a.walkVelocity = 0; }
    if (b.walking && Math.abs(b.x - startB) < .01) { b.walking = false; b.walkVelocity = 0; }
    // Resolve the landing orientation after both fighters and their pushboxes have moved.
    for (const [f, enemy] of [[a, b], [b, a]] as const) {
      if (f.y === 0 && !f.move && !f.stun && !f.dodge && !f.dash) f.facing = enemy.x >= f.x ? 1 : -1;
    }
    if (this.presenting && this.timer > 0) return;
    // Snapshot active attacks before applying hits, allowing simultaneous trades.
    const strikes = this.fighters.map((f, i) => ({ f, i, move: f.move, active: f.move && !f.hit &&
      f.age >= MOVES[f.move].startup && f.age < MOVES[f.move].startup + MOVES[f.move].active }));
    for (const s of strikes) {
      if (!s.active || !s.move || s.move === 'special') continue;
      const target = this.fighters[1 - s.i]!;
      const dx = (target.x - s.f.x) * s.f.facing;
      const [reach, height] = CONTACT[s.f.char][s.move];
      const contactHeight = s.f.y + height;
      const targetTop = target.y + bodyHeight(target);
      const verticalHit = contactHeight + 14 >= target.y && contactHeight - 14 <= targetTop;
      if (dx >= 0 && dx <= reach + BODY_HALF_WIDTH && verticalHit) {
        s.f.hit = true; this.damage(s.i, s.move, target, s.f.x, contactHeight);
      }
    }
    for (const shot of this.shots) {
      const char = this.fighters[shot.owner]!.char;
      if (shot.launchDelay) {
        const scale = projectileScale(char, shot.launchDelay);
        shot.launchDelay--;
        const growth = projectileScale(char, shot.launchDelay) - scale;
        shot.x += shot.dir * (LAUNCH_SPEED + growth * projectileLead(char));
        continue;
      }
      const previousX = shot.x;
      // A close defender can still be inside the weapon as the reaction window
      // ends. Check its visible span once, then track the moving tip.
      const firstContact = shot.launchDelay === 0 && shot.life === SHOT_LIFETIME;
      const sweepStart = firstContact ? previousX - shot.dir * PROJECTILES[char].width * PROJECTILES[char].tip : previousX;
      shot.x += shot.dir * SHOT_SPEED;
      shot.life--;
      const target = this.fighters[1 - shot.owner]!;
      const crossesBody = target.x >= Math.min(sweepStart, shot.x) - 27 && target.x <= Math.max(sweepStart, shot.x) + 27;
      const reachesHeight = shot.y >= target.y - 10 && shot.y <= target.y + bodyHeight(target);
      if (crossesBody && reachesHeight) {
        this.damage(shot.owner, 'special', target, target.x - shot.dir * 45, shot.y);
        shot.life = 0;
      }
    }
    this.shots = this.shots.filter(s => {
      const char = this.fighters[s.owner]!.char, art = PROJECTILES[char];
      const tail = s.x - s.dir * art.width * art.tip * projectileScale(char, s.launchDelay);
      return s.life > 0 && Math.max(tail, s.x) > ARENA.left - 90 && Math.min(tail, s.x) < ARENA.right + 90;
    });
    if (a.hp <= 0 || b.hp <= 0 || this.timer <= 0) {
      this.finishRound();
    }
  }
  private finishRound() {
    const [a, b] = this.fighters;
    this.winner = a.hp === b.hp ? null : a.hp > b.hp ? 0 : 1;
    if (this.winner !== null) this.fighters[this.winner]!.wins++;
    this.phase = 'roundEnd';
    this.phaseTime = 130;
    this.shots = [];
    for (const [index, f] of this.fighters.entries()) {
      const kind = f.hp === 0 ? 'ko' : this.winner === null ? 'draw' : this.winner === index ? 'win' : 'loss';
      const ending: FighterEnding = {kind, age: 0, groundedAge: f.y > 0 ? -1 : 0};
      const finishingHit = this.impacts.some(h => h.element === f.char && h.move === f.move && h.life === MELEE_IMPACT_FRAMES);
      if (kind === 'win' && f.move && f.move !== 'special' && finishingHit && this.fighters[1 - index]!.hp === 0) {
        ending.finisher = {move: f.move, age: f.age};
      }
      this.endings.set(f, ending);
      f.move = null;
      f.walkVelocity = 0;
      f.walking = f.block = f.crouch = false;
      f.stun = f.dash = f.dodge = f.combo = f.comboTimer = 0;
      if (kind === 'ko' && f.y > 0) {
        // The final impact interrupts ascent. Keep the current world position.
        f.vy = Math.min(0, f.vy);
        const away = Math.sign(f.x - this.fighters[1 - index]!.x) || -f.facing;
        f.airVelocity = away * 2.5;
      }
    }
  }
  private advanceEnding() {
    const [a, b] = this.fighters;
    const side = Math.sign(b.x - a.x) || a.facing;
    for (const [f, ending] of this.endings) {
      // Carry a grounded fighter backwards with the blow, before the hip hits the floor.
      if (ending.kind === 'ko' && ending.groundedAge === ending.age && ending.age < 12) {
        const away = f === a ? -side : side;
        f.x = clamp(f.x + away * (12 - ending.age) * 0.7, ARENA.left, ARENA.right);
      }
      if (f.y > 0) advanceFlight(f);
      ending.age++;
      if (f.y === 0) ending.groundedAge++;
    }
    separateBodies(a, b, side);
    if (this.winner === null) return;
    const winner = this.fighters[this.winner]!;
    const loser = winner === a ? b : a;
    const ending = this.endings.get(winner)!;
    if (loser.hp > 0 || winner.y > 0 || ending.age <= 10) return;
    // Make room for the fallen silhouette, including when the corner absorbed the impact.
    const clearance = loser.char === 'nilo' ? 230 : 175;
    const step = clamp(clearance - Math.abs(winner.x - loser.x), 0, 4.6);
    const next = clamp(winner.x + (winner === a ? -side : side) * step, ARENA.left, ARENA.right);
    const distance = Math.abs(next - winner.x);
    if (distance > 0.01) {
      ending.retreatDistance = (ending.retreatDistance ?? 0) + distance;
      winner.x = next;
    } else {
      delete ending.retreatDistance;
    }
  }
  private updateFighter(f: Fighter, enemy: Fighter, input: Input) {
    const availableEnergy = f.energy;
    f.walking = false; f.energy = Math.min(100, availableEnergy + 0.025);
    if (f.comboTimer > 0) f.comboTimer--; else f.combo = 0;
    if (f.dodgeCooldown > 0) f.dodgeCooldown--;
    if (f.dashCooldown > 0) f.dashCooldown--;
    if (f.dash > 0) f.dash--;
    const direction = clamp(input.move ?? 0, -1, 1);
    const canDash = !!input.dash && !f.dashCooldown && !f.move && !f.stun && !f.dodge &&
      !input.jump && !input.attack && !input.crouch && !(f.y > 0 && f.airDashUsed);
    if (f.y > 0 || f.vy > 0) {
      if (!f.stun && f.airVelocity === 0 && f.vy >= JUMP.lift - (JUMP.directionWindow - 1) * JUMP.gravity) {
        f.airVelocity = direction * JUMP.speed;
      }
      // Finish the aerial windup above the floor, even if the command came on descent.
      const startingAirCast = input.attack === 'special' && !input.block && !f.move && !f.dash && !f.stun && !f.dodge && availableEnergy >= MOVES.special.cost;
      if (f.vy > 0 || !startingAirCast) advanceFlight(f, !f.dash && !canDash);
    }
    if (f.stun > 0) { f.stun--; return; }
    if (f.dodge > 0) { f.dodge--; f.x = clamp(f.x - f.facing * 6, ARENA.left, ARENA.right); return; }
    if (!f.dash && !f.move && f.y === 0) f.facing = enemy.x >= f.x ? 1 : -1;
    if (canDash) {
      f.dash = DASH_SPEED.length;
      f.dashDir = Math.sign(input.dash!);
      f.dashCooldown = DASH_SPEED.length + 9;
      if (f.y > 0) {
        f.airDashUsed = true;
        f.airVelocity = f.dashDir * JUMP.speed;
      }
      f.walkVelocity = 0;
      f.block = false;
      f.crouch = false;
    }
    if (f.dash) {
      const retreatScale = f.dashDir === f.facing ? 1 : .82;
      const speed = DASH_SPEED[DASH_SPEED.length - f.dash]!;
      f.x = clamp(f.x + f.dashDir * speed * retreatScale, ARENA.left, ARENA.right);
      return;
    }
    if (input.jump && f.y === 0 && !f.move && !input.block) {
      f.vy = JUMP.lift;
      f.walkVelocity = 0;
      f.y = 0.1;
      f.airVelocity = direction * JUMP.speed;
      f.crouch = false;
    }
    let requested = input.attack;
    if (requested === 'punch' || requested === 'kick') {
      if (f.y > 0) requested = 'air';
      else if (input.crouch) requested = 'low';
    }
    if (requested === 'air' && (f.y === 0 || f.airStrikeUsed)) requested = undefined;
    // One cancel route, only after contact. Missed strikes must recover fully.
    const cancel = f.connected && ((f.move === 'punch' && requested === 'kick') || (f.move === 'kick' && requested === 'special'));
    if (f.move) {
      const data = MOVES[f.move];
      // Before release, only the presentation advances the caster's action.
      if (f.move !== 'special' || f.age >= data.startup) f.age++;
      if (f.age >= data.startup + data.active + data.recovery) f.move = null;
    }
    if ((!f.move || cancel) && requested && availableEnergy >= MOVES[requested].cost && !input.block) {
      if (requested === 'air') f.airStrikeUsed = true;
      f.walkVelocity = 0;
      f.move = requested; f.age = 0; f.hit = false; f.connected = false;
      if (!(this.training?.fullSpecial && f === this.fighters[0])) f.energy -= MOVES[requested].cost;
      f.block = false;
      f.crouch = requested === 'low' || (requested === 'special' && f.y === 0 && !!input.crouch);
      if (requested === 'special') f.specialStance = f.y > 0 ? 'airborne' : f.crouch ? 'crouching' : 'standing';
      return;
    }
    if (f.move) return;
    f.crouch = !!input.crouch && f.y === 0; f.block = !!input.block && f.y === 0;
    if (input.dodge && f.y === 0 && f.dodgeCooldown === 0) {
      f.walkVelocity = 0;
      f.dodge = 20; f.dodgeCooldown = 65; f.block = false; return;
    }
    if (f.crouch) f.walkVelocity = 0;
    if (!f.crouch && f.y === 0) {
      const speed = f.block ? 0.58 : input.run ? 1.65 : 1;
      const desired = direction * ROSTER[f.char].speed * speed;
      const acceleration = direction ? 1.35 : 1.9;
      f.walkVelocity += clamp(desired - f.walkVelocity, -acceleration, acceleration);
      const nextX = clamp(f.x + f.walkVelocity, ARENA.left, ARENA.right);
      f.walking = Math.abs(nextX - f.x) > 0.01;
      f.x = nextX;
    }
  }
  private damage(owner: number, move: Move, target: Fighter, sourceX: number, height: number) {
    if (target.dodge > 10) return;
    const attacker = this.fighters[owner]!;
    const blocked = target.block && target.y === 0 && (sourceX - target.x) * target.facing >= 0;
    const impactX = target.x - Math.sign(target.x - sourceX) * BODY_HALF_WIDTH;
    const amount = MOVES[move].damage + (attacker.char === 'brasa' && move !== 'special' ? 1 : 0);
    const immortal = owner === 0 ? this.training?.immortalCpu : this.training?.immortalPlayer;
    if (!immortal) target.hp = Math.max(0, target.hp - (blocked ? 1 : Math.max(3, amount - attacker.combo * 2)));
    target.walkVelocity = 0;
    target.dash = 0;
    target.block = blocked;
    target.stun = blocked ? 10 : MOVES[move].stun; target.move = null;
    target.x = clamp(target.x + Math.sign(target.x - sourceX) * (blocked ? 8 : 14), ARENA.left, ARENA.right);
    attacker.connected = !blocked; attacker.energy = Math.min(100, attacker.energy + (blocked ? 2 : 7));
    if (!blocked) { attacker.combo++; attacker.comboTimer = 60; }
    this.freeze = blocked ? 3 : 5;
    this.impacts.push({ x: impactX, y: 430 - height, color: ROSTER[attacker.char].color, life: move === 'special' ? 26 : MELEE_IMPACT_FRAMES, blocked, move, element: attacker.char, dir: attacker.facing });
  }
}

/** CPU samples public positions/animation on a reaction clock; never reads player input. */
export class Cpu {
  private seed: number; private wait = 0; private held: Input = {};
  constructor(seed = 42, public difficulty: 'easy' | 'normal' = 'normal') { this.seed = seed; }
  private random() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  input(match: Match): Input {
    if (match.phase !== 'fight' || match.freeze || match.presenting) return {};
    const posture = match.training?.cpu;
    if (posture && posture !== 'normal') {
      this.wait = 0;
      return {crouch:posture === 'crouch', block:posture === 'guard'};
    }
    if (--this.wait > 0) return { ...this.held, attack: undefined, dodge: false, jump: false };
    this.wait = this.difficulty === 'easy' ? 28 : 15;
    const [player, cpu] = match.fighters; const distance = Math.abs(player.x - cpu.x); const roll = this.random();
    const toward = Math.sign(player.x - cpu.x);
    this.held = {};
    if ((player.move || match.shots.length) && distance < 230 && roll < (this.difficulty === 'easy' ? 0.3 : 0.65)) {
      this.held = { block: true, crouch: player.move === 'low' };
    } else if (distance > 160) {
      this.held = { move: toward, run: distance > 330 };
      if (cpu.energy >= MOVES.special.cost && roll < 0.3) {
        this.held = { attack:'special', crouch:player.crouch, jump:player.y > 0 && cpu.y === 0 };
      }
      else if (roll > 0.92) this.held.jump = true;
    } else if (distance < 115) {
      this.held = roll < 0.13 ? { dodge: true } : roll < 0.27 ? { block: true } :
        { attack: roll < 0.6 ? 'punch' : 'kick', crouch: roll > 0.85 };
    } else this.held = { move: toward, attack: roll < 0.5 ? 'kick' : undefined };
    return { ...this.held };
  }
}
