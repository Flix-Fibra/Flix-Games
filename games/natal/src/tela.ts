/** Tela de 960 x 720: área de jogo de 640 x 720 no meio e painéis de 160 px dos lados (placar e controles de toque). */
export const TELA_W = 960;
export const TELA_H = 720;
export const PAINEL = 160;
/** desloca a área de jogo para o meio da tela */
export const OX = PAINEL;

export const RECORDE_CHAVE = 'flix-natal-recorde';

export function lerRecorde(): number {
  try {
    return Number(localStorage.getItem(RECORDE_CHAVE)) || 0;
  } catch {
    return 0;
  }
}

export function gravarRecorde(v: number): void {
  try {
    localStorage.setItem(RECORDE_CHAVE, String(v));
  } catch {
    /* sem armazenamento */
  }
}

/** visual escolhido na tela de título: pixel art (2D) ou modelos 3D */
export type Modo = '2d' | '3d';
const MODO_CHAVE = 'flix-natal-modo';

export function lerModo(): Modo {
  try {
    return localStorage.getItem(MODO_CHAVE) === '2d' ? '2d' : '3d';
  } catch {
    return '3d';
  }
}

export function gravarModo(m: Modo): void {
  try {
    localStorage.setItem(MODO_CHAVE, m);
  } catch {
    /* sem armazenamento */
  }
}
