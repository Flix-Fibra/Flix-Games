import { criarRecorde } from '@flix/game-sdk';

/** Menor total de tacadas (0 = nunca terminou). No hub vem do servidor (qualquer aparelho); fora dele, localStorage. */
export const recorde = criarRecorde('flix-games:minigolfe:best', 'menor');
export const loadBest = (): number => recorde.ler();
/** Guarda se for o menor. Devolve o melhor depois da gravação. */
export const saveBest = (strokes: number): number => recorde.gravar(strokes);
