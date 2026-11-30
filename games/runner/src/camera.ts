import Phaser from 'phaser';
import { GAME_H, GAME_W } from './theme';

/**
 * Nitidez: o jogo é pensado em GAME_W x 540 (todas as posições e tamanhos), mas desenha numa tela RENDER vezes maior e a
 * câmera aproxima na mesma proporção. Sem isso o navegador estica a imagem até a tela (4x em Retina) e tudo borra.
 */
const memoria = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
// Um quadro a 2x custa quatro vezes mais pixels. Começa em 1x em máquinas de entrada.
export let RENDER = (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4)
  || (memoria !== undefined && memoria <= 4) ? 1 : 2;

export function reduzirResolucao(): void {
  RENDER = 1;
}

/** Câmera da cena vendo o mundo inteiro (GAME_W x 540). */
export function ajustarCamera(cena: Phaser.Scene): void {
  cena.cameras.main.setZoom(RENDER).centerOn(GAME_W / 2, GAME_H / 2);
}
