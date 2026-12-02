/**
 * Identidade do Flix Runner (G01). Jogo em paisagem 960x540 (padrão do prompt dos minigames), escala "fit" para a tela.
 * O cenário percorre 18 cenários (`cenarios/*.jpg`, 1620x540), cada uma repetida duas vezes, separadas por uma torre 5G (`torre.png`), em laço infinito.
 */
/**
 * Largura do mundo visível. A altura é sempre 540; a largura acompanha o formato da tela (de 960 a LARGURA_MAX) para o
 * jogo ocupar a tela inteira sem faixas pretas. Definida antes de criar o jogo e de novo quando a janela muda de formato fora da partida (definirLargura, em main.ts).
 */
export let GAME_W = 960;
export const GAME_H = 540;
/** 800: telas 16:10 e 3:2 (notebooks, Mac) também ocupam tudo, sem faixas em cima e embaixo. */
export const LARGURA_MIN = 800;
/** Limite: tela muito larga mostraria os inimigos cedo demais (ficaria mais fácil que nos outros aparelhos). */
export const LARGURA_MAX = 1280;
/** Distância do texto do placar até a borda (maior no celular: cantos arredondados e entalhe da tela). */
export let MARGEM_X = 20;
export function definirLargura(largura: number, margem: number): void {
  GAME_W = Math.round(Math.min(LARGURA_MAX, Math.max(LARGURA_MIN, largura)));
  MARGEM_X = margem;
}

/** Linha do chão (onde ficam os pés), em y de tela. Ajustada à calçada/rua do cenário. */
export const GROUND_Y = 478;
/** Posição horizontal fixa do personagem. */
export const PLAYER_X = 250;
/** Os sprites do personagem (`public/img/personagem/`) são mostrados nesta escala: ~80 px de altura na tela. */
export const SPRITE_SCALE = 0.343; // 0.49 (versão anterior) -30%
/** Posição horizontal do tronco em cada sprite (0 = esquerda, 1 = direita), para o personagem não "andar" entre quadros. */
export const SPRITE_ANCHOR: Record<string, number> = {
  run_0: 0.513, run_1: 0.513, run_2: 0.513, run_3: 0.513, jump: 0.503, fall: 0.551, flyg_0: 0.54, flyg_1: 0.54, fly_0: 0.513, fly_1: 0.54, jumpg_0: 0.524, jumpg_1: 0.489, jumpg_2: 0.522, jumpg_3: 0.532,
};


/** Ponte sobre o rio da cidade B (`ponte.png`, 1360x382): o piso fica na linha do chão, então a personagem corre por cima da água. */
export const BRIDGE = { x: 130, deckTop: 51 };

/** A primeira viagem percorre o catálogo nesta ordem. */
export const SCENES = [
  // Abertura
  { key: 'cen_comercial', letreiro: 'comercial', file: 'cenarios/camadas/comercial.webp', bridge: false }, // cidade Flix, comércio e galpão
  // Sul
  { key: 'cen_rs', letreiro: 'rs', file: 'cenarios/camadas/rs.webp', bridge: false }, // Estação no pampa gaúcho
  { key: 'cen_sc', letreiro: 'sc', file: 'cenarios/camadas/sc.webp', bridge: false }, // Serra Catarinense
  { key: 'cen_pr', letreiro: 'pr', file: 'cenarios/camadas/pr.webp', bridge: false },
  // Sudeste
  { key: 'cen_sp', letreiro: 'sp', file: 'cenarios/camadas/sp.webp', bridge: false }, // São Paulo
  { key: 'cen_mg', letreiro: 'mg', file: 'cenarios/camadas/mg.webp', bridge: false }, // cidade histórica de Minas
  { key: 'cen_resende', letreiro: 'rj', file: 'cenarios/camadas/resende.webp', bridge: true }, // Resende, rio e ponte
  { key: 'cen_rj', letreiro: 'rj', file: 'cenarios/camadas/rj.webp', bridge: false }, // orla carioca
  { key: 'cen_es', letreiro: 'es', file: 'cenarios/camadas/es.webp', bridge: false }, // Vitória e Vila Velha
  // Centro-Oeste
  { key: 'cen_go', letreiro: 'go', file: 'cenarios/camadas/go.webp', bridge: false }, // Pirenópolis e cerrado
  { key: 'cen_df', letreiro: 'df', file: 'cenarios/camadas/df.webp', bridge: false }, // Brasília
  // Nordeste
  { key: 'cen_ba', letreiro: 'ba', file: 'cenarios/camadas/ba.webp', bridge: false }, // Salvador
  { key: 'cen_pe', letreiro: 'pe', file: 'cenarios/camadas/pe.webp', bridge: false }, // Recife e Olinda
  { key: 'cen_rn', letreiro: 'rn', file: 'cenarios/camadas/rn.webp', bridge: false }, // Forte dos Reis Magos
  { key: 'cen_ce', letreiro: 'ce', file: 'cenarios/camadas/ce.webp', bridge: false }, // Falésias e jangadas do Ceará
  { key: 'cen_pi', letreiro: 'pi', file: 'cenarios/camadas/pi.webp', bridge: false }, // Serra da Capivara
  { key: 'cen_ma', letreiro: 'ma', file: 'cenarios/camadas/ma.webp', bridge: false }, // Lençóis Maranhenses
  // Norte
  { key: 'cen_pa', letreiro: 'pa', file: 'cenarios/camadas/pa.webp', bridge: false },
  { key: 'cen_am', letreiro: 'am', file: 'cenarios/camadas/am.webp', bridge: false }, // Amazonas, fauna e flora
  { key: 'cen_rr', letreiro: 'rr', file: 'cenarios/camadas/rr.webp', bridge: false }, // Monte Roraima
] as const;
export const SCENE_REPEAT = 4; // 4 trechos por estado (~21 s): o portal ocupa o fim de cada um
/** Deslocamento inicial do cenário na partida (a torre da primeira emenda começa fora da tela); o menu usa o mesmo. */
export const START_OFFSET = 250;
export const SCENE_W = 1620;

export const extensaoDaCorrida = () => SCENE_REPEAT * SCENE_W - START_OFFSET - GAME_W - 80;
export const paisagemEmCamadas = (id: string): id is 'mg' | 'resende' => id === 'mg' || id === 'resende';

export const SKY_SCROLL = 0.24;
export const SKY_H = 210;

export const COLORS = {
  background: 0x4aa3ff,
  text: '#FFFFFF',
  textMuted: '#DCEBFF',
  flixRed: 0xd4142c,
  wifi: 0x3fa9ff,
  wifiLight: 0xbfe6ff,
  gold: '#FFD43B',
} as const;

export const FONT = "'Arial Black', 'Segoe UI Black', 'Trebuchet MS', Arial, sans-serif";
export const FONT_TEXT = "'Segoe UI', 'Trebuchet MS', Arial, sans-serif";

/**
 * Inimigos (GIFs do gestor viraram folhas de 4 quadros de 192x192, em `public/img/inimigos/`). `chao` = aparecem na
 * altura de pular (VIRUS_LOW); os outros flutuam na altura de abaixar (VIRUS_HIGH). A colisão é a mesma de antes.
 * `virar` = espelhar na horizontal (todos vêm da direita e devem olhar para a esquerda, para a personagem).
 */
type EnemyArt = { key: string; nome: string; file: string; fps: number; virar: boolean };
export const TERRESTRES: readonly EnemyArt[] = [
  { key: 'en_rompe_fibra', nome: 'Rompe-Fibra', file: 'inimigos/rompe_fibra.png', fps: 6.7, virar: false },
  { key: 'en_pacote_corrompido', nome: 'Pacote Corrompido', file: 'inimigos/pacote_corrompido.png', fps: 6.7, virar: false },
  { key: 'en_fibra_fera', nome: 'Fibra-Fera', file: 'inimigos/fibra_fera.png', fps: 6, virar: false },
  { key: 'en_ladrao_de_dados', nome: 'Ladrão de Dados', file: 'inimigos/ladrao_de_dados.png', fps: 7.7, virar: false },
  { key: 'en_virus_invasor', nome: 'Vírus Invasor', file: 'inimigos/virus_invasor.png', fps: 6.7, virar: false },
  { key: 'en_escorpiao_sabotador', nome: 'Escorpião Sabotador', file: 'inimigos/escorpiao_sabotador.png', fps: 5.9, virar: false },
];
export const AEREOS: readonly EnemyArt[] = [
  { key: 'en_curto_circuito', nome: 'Curto-Circuito', file: 'inimigos/curto_circuito.png', fps: 8.3, virar: false },
  { key: 'en_lagao', nome: 'Lagão', file: 'inimigos/lagao.png', fps: 5.5, virar: true },
  { key: 'en_sombra_do_sinal', nome: 'Sombra do Sinal', file: 'inimigos/sombra_do_sinal.png', fps: 5, virar: false },
  { key: 'en_enxame_de_spam', nome: 'Enxame de Spam', file: 'inimigos/enxame_de_spam.png', fps: 7.1, virar: false },
];
export const ENEMIES = [...TERRESTRES, ...AEREOS];
export const ENEMY_FRAME = 192;

/**
 * Portal da Flix na troca de estado (arte da equipe, montada por scripts/runner/montar_portal.py, desenhada em 2x).
 * `portalX`/`base`: centro e base do portal dentro do quadro; `juliaX`: onde a Julia está no 1º (entrada) ou no
 * último quadro (saída). Tudo em pixels da folha (metade disso no mundo do jogo).
 */
export const PORTAL = {
  entrada: { key: 'portal_entrada', file: 'portal/portal_entrada.png', w: 375, h: 267, portalX: 271, base: 265, juliaX: 63, quadros: 12, fps: 8 },
  saida: { key: 'portal_saida', file: 'portal/portal_saida.png', w: 435, h: 267, portalX: 102, base: 265, juliaX: 363, quadros: 19, fps: 10 },
  // o portal sozinho: abre (aparece aos poucos), gira em loop e fecha
  girando: { key: 'portal_girando', file: 'portal/portal_girando.png', w: 176, h: 266, portalX: 88, base: 266, abrir: [0, 8], girar: [9, 40], fps: 10 },
} as const;
export const ENEMY_SCALE = 0.46; // ~88 px na tela, perto do tamanho do vírus antigo (78 px)

/** Imagens carregadas na abertura: [chave, arquivo em `public/img/`]. */
export const IMAGES: ReadonlyArray<readonly [string, string]> = [
  ['menu_logo', 'menu/logo.png'], // logo Flix Runner em blocos pixel, sem fundo (780x336, desenhado em 2x; original em assets/jogos/flix-runner/menu)
  ['menu_personagem', 'menu/personagem.png'], // personagem com a arma de wifi (571x680, desenhada em 2x)
  ['arma', 'itens/arma.png'], // arma de wifi (bônus), 100x104
  ['jetpack', 'itens/jetpack.png'],
  ...['moeda', 'ima', 'bonus', 'disparo-violeta'].map(id => [id, 'loja/' + id + '.png'] as const),
  ['vida', 'itens/vida.png'],
  ['bateria', 'itens/bateria.png'], // sinal de energia (bônus x3), 78x143
  // personagem de lado (recortado da folha do gestor): corrida (run_2 e run_3 têm as pernas trocadas), agachada, salto, queda e jetpack
  ...(['run_0', 'run_1', 'run_2', 'run_3', 'jump', 'fall', 'fly_0', 'fly_1', 'flyg_0', 'flyg_1'] as const).map((n) => [`pl_${n}`, `personagem/${n}.png`] as const),
  // salto com arma (4 quadros do gestor): agachar, subir, topo e descer
  ...[0, 1, 2, 3].map((i) => [`pl_jumpg_${i}`, `personagem/jumpg_${i}.png`] as const),
  // GIFs do gestor (quadros 258x246, pés na borda de baixo, personagem centrada): correndo com arma e deslizar (sem e com arma)
  ...[0, 1, 2, 3].map((i) => [`pl_rung_${i}`, `personagem/rung_${i}.png`] as const),
  ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [[`pl_slide_${i}`, `personagem/slide_${i}.png`] as const, [`pl_slideg_${i}`, `personagem/slideg_${i}.png`] as const]),
];
