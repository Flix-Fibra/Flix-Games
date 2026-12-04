import { MOVES, type Input, type Match, type Move } from './combat';

export type Control = 'left' | 'right' | 'up' | 'down' | 'strike' | 'special';
type Request = { move: Move; follows: Move | null; frames: number };

/** Both devices buffer attack taps. Touch also guards on neutral to support two thumbs. */
export class Controls {
  private held = new Map<string, Control>();
  private requests: Request[] = [];
  private jumpFrames = 0;
  private touch = false;

  press(source: string, control: Control, match: Match, device: 'keyboard' | 'touch' = 'keyboard') {
    if (this.held.has(source)) return;
    this.touch = device === 'touch';
    this.held.set(source, control);
    if (match.phase !== 'fight') return;
    if (control === 'up') this.jumpFrames = 8;
    if (control !== 'strike' && control !== 'special') return;

    const player = match.fighters[0];
    if (control === 'special' && player.energy < MOVES.special.cost) return;
    let move: Move = 'punch';
    let follows: Move | null = null;
    if (control === 'special') {
      move = 'special';
      follows = player.move === 'kick' ? 'kick' : null;
    } else if (player.y > 0 || this.jumpFrames) {
      move = 'air';
    } else if ([...this.held.values()].includes('down')) {
      move = 'low';
    } else if (player.move === 'punch' || this.requests.some(r => r.move === 'punch')) {
      follows = 'punch';
      move = 'kick';
    }
    if (this.requests.length < 2) this.requests.push({ move, follows, frames: 15 });
  }

  release(source: string) { this.held.delete(source); }
  clear() { this.held.clear(); this.requests = []; this.jumpFrames = 0; }

  useTouch(enabled: boolean) { this.touch = enabled; }

  read(match: Match): Input {
    const directions = [...this.held.values()];
    const move = Number(directions.includes('right')) - Number(directions.includes('left'));
    const [player, rival] = match.fighters;
    const crouch = directions.includes('down');
    if (match.phase !== 'fight') {
      this.requests = [];
      this.jumpFrames = 0;
      return {};
    }
    const jump = this.jumpFrames > 0 && !match.freeze && !player.stun && !player.move && player.y === 0;
    if (jump) this.jumpFrames = 0;
    else if (this.jumpFrames && !match.freeze) this.jumpFrames--;

    const base = { move, crouch, jump };
    const next = this.requests[0];
    if (next && !match.freeze) {
      next.frames--;
      const cancel = !!next.follows && player.move === next.follows && player.connected;
      if (!player.stun && ((!player.move && !next.follows) || cancel)) {
        this.requests.shift();
        return { ...base, attack: next.move };
      }
      if (next.frames <= 0 || (next.follows && !player.move)) this.requests.shift();
    }
    const retreat = move !== 0 && move * (rival.x - player.x) < 0;
    const block = !jump && !player.move && (retreat || (this.touch && move === 0));
    return { ...base, block };
  }
}

export const KEY_CONTROLS: Record<string, Control> = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyQ: 'strike', KeyZ: 'strike', KeyE: 'special', KeyX: 'special',
};
