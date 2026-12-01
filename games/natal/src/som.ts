/** Efeitos curtos sintetizados na hora (sem arquivos de áudio). O navegador só libera o som depois de um toque ou tecla. */
type Nome = 'pisou' | 'soltou' | 'pousou' | 'treno' | 'esmagou' | 'po' | 'sem-po' | 'congelou' | 'bonus-aparece' | 'bonus'
  | 'pego' | 'fase' | 'fim' | 'comecar';

/** [frequência inicial, final, duração em s, onda, volume] de cada nota, tocadas em sequência */
type Nota = [number, number, number, OscillatorType, number];
const SONS: Record<Nome, Nota[]> = {
  pisou: [[520, 480, 0.04, 'square', 0.035]],
  soltou: [[700, 200, 0.18, 'triangle', 0.08]],
  pousou: [[140, 70, 0.08, 'triangle', 0.1]],
  treno: [[784, 784, 0.07, 'triangle', 0.07], [1047, 1047, 0.07, 'triangle', 0.07], [1319, 1319, 0.12, 'triangle', 0.07]],
  esmagou: [[300, 60, 0.25, 'sawtooth', 0.09]],
  po: [[1800, 600, 0.18, 'triangle', 0.05]],
  'sem-po': [[160, 140, 0.08, 'square', 0.05]],
  congelou: [[1400, 2200, 0.1, 'sine', 0.06]],
  'bonus-aparece': [[880, 880, 0.06, 'square', 0.04], [1175, 1175, 0.08, 'square', 0.04]],
  bonus: [[660, 660, 0.06, 'square', 0.05], [990, 990, 0.06, 'square', 0.05], [1320, 1320, 0.12, 'square', 0.05]],
  pego: [[660, 120, 0.6, 'sawtooth', 0.09]],
  // "sininhos" de fase completa
  fase: [
    [659, 659, 0.12, 'triangle', 0.08], [659, 659, 0.12, 'triangle', 0.08], [659, 659, 0.24, 'triangle', 0.08],
    [659, 659, 0.12, 'triangle', 0.08], [659, 659, 0.12, 'triangle', 0.08], [659, 659, 0.24, 'triangle', 0.08],
    [659, 659, 0.12, 'triangle', 0.08], [784, 784, 0.12, 'triangle', 0.08], [523, 523, 0.18, 'triangle', 0.08],
    [587, 587, 0.06, 'triangle', 0.08], [659, 659, 0.36, 'triangle', 0.08],
  ],
  fim: [[392, 392, 0.2, 'square', 0.06], [330, 330, 0.2, 'square', 0.06], [262, 262, 0.5, 'square', 0.06]],
  comecar: [[523, 523, 0.08, 'triangle', 0.08], [784, 784, 0.16, 'triangle', 0.08]],
};

let ctx: AudioContext | null = null;

export const som = {
  mudo: false,
  /** chamar dentro de um toque ou tecla */
  liberar(): void {
    try {
      ctx ??= new AudioContext();
      void ctx.resume();
    } catch {
      /* sem áudio */
    }
  },
  tocar(nome: Nome): void {
    if (this.mudo || !ctx || ctx.state !== 'running') return;
    let t = ctx.currentTime;
    for (const [de, ate, dur, onda, vol] of SONS[nome]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = onda;
      o.frequency.setValueAtTime(de, t);
      o.frequency.exponentialRampToValueAtTime(ate, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur);
      t += dur;
    }
  },
};
