import { MOVES, type Input, type Match, type Move } from './combat';

export type Control = 'left' | 'right' | 'strike' | 'special';
type Request = { move: Move; follows: Move | null; frames: number };

/** Keyboard and touch share one edge-triggered attack buffer. Direction ownership is per finger/key. */
export class Controls {
  private held = new Map<string, Control>();
  private requests: Request[] = [];

  press(source: string, control: Control, match: Match) {
    if (this.held.has(source)) return;
    this.held.set(source, control);
    if (match.phase !== 'fight' || control === 'left' || control === 'right') return;
    const player = match.fighters[0];
    if (control === 'special' && player.energy < MOVES.special.cost) return;
    const pendingPunch = this.requests.some(r => r.move === 'punch');
    const follows = player.move === 'punch' || pendingPunch ? 'punch' : null;
    const request: Request = control === 'special'
      ? { move: 'special', follows: player.move === 'kick' ? 'kick' : null, frames: 15 }
      : { move: follows ? 'kick' : 'punch', follows, frames: 15 };
    if (this.requests.length < 2) this.requests.push(request);
  }

  release(source: string) { this.held.delete(source); }
  clear() { this.held.clear(); this.requests = []; }

  read(match: Match): Input {
    const directions = [...this.held.values()];
    const move = Number(directions.includes('right')) - Number(directions.includes('left'));
    const player = match.fighters[0];
    if (match.phase !== 'fight') this.requests = [];
    const next = this.requests[0];
    if (next && !match.freeze) {
      next.frames--;
      const cancel = !!next.follows && player.move === next.follows && player.connected;
      if (!player.stun && (!player.move && !next.follows || cancel)) {
        this.requests.shift();
        return { move, attack: next.move };
      }
      if (next.frames <= 0 || (next.follows && !player.move)) this.requests.shift();
    }
    return { move, block: move === 0 && !player.move };
  }
}

export const KEY_CONTROLS: Record<string, Control> = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyJ: 'strike', KeyL: 'special',
};
