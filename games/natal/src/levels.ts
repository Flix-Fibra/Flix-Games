/**
 * Fases do Sleigh Stack. Grade de 20 colunas de 32 px e 6 andares (0 = o mais alto).
 * - `andares[r]`: '=' onde há piso no andar r.
 * - `escadas[r]`: 'H' onde há escada ligando o andar r ao r + 1 (precisa de piso nas duas pontas).
 * - `bonecos`: cada boneco ocupa 4 colunas a partir de `col`; `andares` diz onde começa cada peça, de cima para
 *   baixo: cabeça, cachecol, tronco, base. Embaixo de cada boneco fica um trenó.
 * Conferido por logic.test.ts (pisos, escadas, peças e se dá para chegar em todo lugar).
 */
export type TipoInimigo = 'biscoito' | 'bengala' | 'fuligem';

export interface Nivel {
  nome: string;
  andares: string[];
  escadas: string[];
  bonecos: { col: number; andares: [number, number, number, number] }[];
  inicio: { col: number; r: number };
  /** pontas de andar de onde os inimigos entram */
  entradas: { col: number; r: number }[];
  /** onde aparece o item bônus */
  bonus: { col: number; r: number };
  inimigos: TipoInimigo[];
  /** tom do fundo (multiplica a cor) */
  tom: number;
}

export const NIVEIS: Nivel[] = [
  {
    nome: 'TELHADOS DA VILA',
    andares: [
      '====================',
      '====================',
      '====================',
      '====================',
      '====================',
      '====================',
    ],
    escadas: [
      'H....H....H....H....',
      '..H.......H......H..',
      '.....H......H......H',
      'H......H.......H....',
      '...H......H......H..',
    ],
    bonecos: [
      { col: 1, andares: [0, 1, 2, 3] },
      { col: 6, andares: [1, 2, 3, 4] },
      { col: 11, andares: [0, 1, 2, 3] },
      { col: 16, andares: [1, 2, 3, 4] },
    ],
    inicio: { col: 9, r: 5 },
    entradas: [
      { col: 0, r: 0 },
      { col: 19, r: 0 },
      { col: 0, r: 2 },
      { col: 19, r: 2 },
    ],
    bonus: { col: 9, r: 2 },
    inimigos: ['biscoito', 'biscoito', 'bengala'],
    tom: 0xffffff,
  },
  {
    nome: 'PRAÇA DO PINHEIRO',
    andares: [
      '====================',
      '=====.....=====.====',
      '====================',
      '======.....=========',
      '====================',
      '====================',
    ],
    escadas: [
      'H..H......H.....H..H',
      '..H.........H.....H.',
      '.H...H.........H....',
      '...H.........H.....H',
      'H......H....H......H',
    ],
    bonecos: [
      { col: 1, andares: [0, 1, 2, 3] },
      { col: 6, andares: [0, 2, 4, 5] },
      { col: 11, andares: [1, 2, 3, 4] },
      { col: 16, andares: [0, 1, 3, 4] },
    ],
    inicio: { col: 10, r: 5 },
    entradas: [
      { col: 0, r: 0 },
      { col: 19, r: 0 },
      { col: 0, r: 4 },
      { col: 19, r: 2 },
    ],
    bonus: { col: 9, r: 2 },
    inimigos: ['biscoito', 'bengala', 'fuligem', 'biscoito'],
    tom: 0xe8d8ff,
  },
  {
    nome: 'PONTE DOS SINOS',
    andares: [
      '========....========',
      '====================',
      '=====.==========.===',
      '====================',
      '=========..=========',
      '====================',
    ],
    escadas: [
      '.H....H......H....H.',
      '....H....H.....H....',
      '..H........H......H.',
      'H......H......H....H',
      '.....H......H....H..',
    ],
    bonecos: [
      { col: 1, andares: [0, 1, 2, 3] },
      { col: 6, andares: [1, 2, 3, 5] },
      { col: 11, andares: [1, 2, 3, 4] },
      { col: 16, andares: [0, 1, 3, 4] },
    ],
    inicio: { col: 9, r: 5 },
    entradas: [
      { col: 0, r: 0 },
      { col: 19, r: 0 },
      { col: 0, r: 3 },
      { col: 19, r: 3 },
    ],
    bonus: { col: 10, r: 3 },
    inimigos: ['biscoito', 'fuligem', 'bengala', 'biscoito'],
    tom: 0xffe2c8,
  },
];
