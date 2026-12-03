import { criarRecorde } from '@flix/game-sdk';

/** Recorde do jogador: no hub vem do servidor (vale em qualquer aparelho); fora dele, fica no localStorage. */
export const recorde = criarRecorde('flix-games:espiral:best');
export const loadBest = (): number => recorde.ler();
export const saveBest = (score: number): number => recorde.gravar(score);
