import { criarRecorde } from '@flix/game-sdk';
import { LARGURA } from './logic';

/**
 * Tela: a área de jogo (640 x 720 unidades do jogo) fica no meio da janela, na maior escala em que cabe com
 * espaço para o placar dos lados (pelo menos 960 de largura). O cenário 3D preenche o resto da janela.
 * - k: pixels CSS por unidade do jogo
 * - w, h: tamanho da janela em unidades do jogo
 * - ox, oy: onde começa a área de jogo, em unidades do jogo
 */
export const TELA_H = 720;
const W_MIN = 960;

export const tela = { k: 1, w: W_MIN, h: TELA_H, ox: (W_MIN - LARGURA) / 2, oy: 0, larguraPx: W_MIN, alturaPx: TELA_H };

/** mede a janela; devolve true se mudou */
export function medirTela(): boolean {
  const iw = window.innerWidth || W_MIN;
  const ih = window.innerHeight || TELA_H;
  if (iw === tela.larguraPx && ih === tela.alturaPx) return false;
  const k = Math.min(ih / TELA_H, iw / W_MIN);
  tela.k = k;
  tela.w = iw / k;
  tela.h = ih / k;
  tela.ox = (tela.w - LARGURA) / 2;
  tela.oy = (tela.h - TELA_H) / 2;
  tela.larguraPx = iw;
  tela.alturaPx = ih;
  return true;
}

/** ponto do jogo (x, y) -> pixel CSS na janela (no plano dos andares) */
export function naTela(x: number, y: number): [number, number] {
  return [(tela.ox + x) * tela.k, (tela.oy + y) * tela.k];
}

/** Recorde: no hub vem do servidor (vale em qualquer aparelho); fora dele, fica no localStorage. */
export const recordeNatal = criarRecorde('flix-natal-recorde');

export const lerRecorde = (): number => recordeNatal.ler();

export function gravarRecorde(v: number): void {
  recordeNatal.gravar(v);
}
