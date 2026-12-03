import Phaser from 'phaser';
import { hudText } from '@flix/game-kit/src/phaserHud';
import { ALTURA_TELA, LARGURA_TELA } from './tela';

const CIANO = 0x7ff6ff;
const MAGENTA = 0xff3cc8;
const VIDRO = 0x0a2c48;

/** O que o painel mostra: título, a figura da esquerda, as teclas (moldura + o que fazem) e as notas embaixo. */
export interface ConteudoInfo {
  titulo: string;
  imagem: string;
  /** quadro da folha, quando a imagem é uma folha de animação */
  quadro?: number;
  legenda: string;
  teclas: [string, string][];
  notas: string[];
  /** desenha embaixo da figura a vida, a energia e a barra de habilidade, como no canto da tela */
  barraHud?: boolean;
}

/** cores da vida, da energia e da barra de habilidade (a mesma do HUD da partida) */
export const COR_VIDA = 0xff4d5e;
export const COR_ENERGIA = 0x38e8ff;
export const COR_HABILIDADE = 0xffd23a;

/** Onda de choque (cubo de ajuda na entrada do Pátio de Bobinas). */
export const infoOndaDeChoque = (toque: boolean): ConteudoInfo => ({
  titulo: 'NOVA HABILIDADE · ONDA DE CHOQUE',
  imagem: 'iara-aerea',
  quadro: 10,
  legenda: 'ONDA DE CHOQUE',
  teclas: [],
  notas: [...(toque
    ? ['AO PULAR, APERTE ▼ E ATAQUE', 'SIMULTANEAMENTE PARA CAUSAR', 'UMA ONDA DE CHOQUE.']
    : ['AO PULAR, APERTE S (OU ▼)', 'E ATAQUE SIMULTANEAMENTE PARA', 'CAUSAR UMA ONDA DE CHOQUE.']),
  'A ONDA DE CHOQUE SÓ ESTARÁ', 'DISPONÍVEL QUANDO A BARRA', 'AMARELA DE HABILIDADE ESTIVER', 'CHEIA.'],
  barraHud: true,
});

/** Pulso EMP; `toque` troca o nome das teclas pelos botões da tela. */
export const infoPulso = (toque: boolean): ConteudoInfo => ({
  titulo: 'NOVA ARMA · PULSO EMP',
  imagem: 'item-pulso',
  legenda: 'ARMA DE PULSO',
  teclas: toque
    ? [['SEGURE PULSO', 'MIRAR'], ['▲', 'TROCAR ALVO'], ['SOLTE PULSO', 'DISPARAR']]
    : [['SEGURE C', 'MIRAR'], ['ESPAÇO', 'TROCAR ALVO'], ['SOLTE C', 'DISPARAR']],
  notas: ['DISPARO: -1 ENERGIA.', 'DERRUBAR UM INIMIGO COM QUALQUER', 'ARMA RESTAURA +1 ENERGIA.'],
});

/** Controles básicos (cubo de ajuda do começo do jogo). */
export const infoControles = (toque: boolean): ConteudoInfo => ({
  titulo: 'CONTROLES',
  imagem: 'ajuda',
  legenda: 'AJUDA',
  teclas: toque
    ? [['SETAS', 'ANDAR E ESCADA'], ['PULO', 'PULAR'], ['GOLPE', '3 TOQUES: COMBO']]
    : [['SETAS', 'ANDAR E ESCADA'], ['SETA ▲', 'PULAR'], ['X OU J', '3 APERTOS: COMBO']],
  notas: ['SEGURE O PULO PARA IR MAIS ALTO.', toque ? 'PULO + GOLPE: ATAQUE AÉREO.' : 'SETA ▲ + X OU J: ATAQUE AÉREO.',
    'NO PULO, ▼ + GOLPE: ONDA DE CHOQUE.', toque ? '▼: DESCER. PAUSA: HUB.' : '▼: DESCER. P OU ESC: PAUSA.'],
});

/** Repique (pulo duplo), ganho ao derrubar o Firewall. */
export const infoRepique = (toque: boolean): ConteudoInfo => ({
  titulo: 'NOVA HABILIDADE · REPIQUE',
  imagem: 'iara-repique',
  quadro: 0,
  legenda: 'PULO DUPLO',
  teclas: toque
    ? [['PULO', 'PULAR'], ['NO AR', 'PULO DE NOVO']]
    : [['SETA ▲', 'PULAR'], ['NO AR', 'SETA ▲ DE NOVO']],
  notas: ['UM PULO EXTRA A CADA SALTO.', 'RECARREGA NO CHÃO E NO GANCHO.', 'PERTO DO GANCHO, AGARRA O CABO.'],
});

/** Alternador (polaridade vermelha e azul). */
export const infoAlternador = (toque: boolean): ConteudoInfo => ({
  titulo: 'NOVA HABILIDADE · ALTERNADOR',
  imagem: 'item-alternador',
  legenda: 'POLARIDADE',
  teclas: [[toque ? 'COR' : 'F', 'TROCAR A COR'], ['VERMELHA', 'PISA NO VERMELHO'], ['AZUL', 'PISA NO AZUL']],
  notas: ['PLATAFORMA DA OUTRA COR SOME.', 'O POLARIZADO SÓ APANHA QUANDO', 'VOCÊ ESTÁ NA COR DELE.'],
});

/** Impulso (propulsor). */
export const infoImpulso = (toque: boolean): ConteudoInfo => ({
  titulo: 'NOVA HABILIDADE · IMPULSO',
  imagem: 'item-impulso',
  legenda: 'PROPULSOR',
  teclas: [[toque ? 'IMPULSO' : 'SHIFT', 'AVANÇAR RÁPIDO'], ['NO AR', 'UMA VEZ POR PULO'], ['NO CHÃO', 'A CADA POUSO']],
  notas: ['QUEBRA PAREDES RACHADAS:', 'AVANCE CONTRA ELAS.'],
});

/** Cabo-gancho, ganho na Caixa de Emenda (fase 2). */
export const infoGancho = (toque: boolean): ConteudoInfo => ({
  titulo: 'NOVA HABILIDADE · CABO-GANCHO',
  imagem: 'item-gancho',
  legenda: 'CABO-GANCHO',
  teclas: toque
    ? [['PULO NO AR', 'LANÇA O CABO'], ['SETAS', 'BALANÇAR'], ['SOLTE PULO', 'SALTAR']]
    : [['SETA ▲ NO AR', 'LANÇA O CABO'], ['SETAS', 'BALANÇAR'], ['SOLTE ▲', 'SALTAR']],
  notas: ['SÓ PERTO DE UM PONTO DE GANCHO.', 'SEGURE O PULO PARA FICAR PRESA.', 'MAIS BALANÇO, SALTO MAIS LONGE.'],
});

/** Núcleo de vida (segredos das fases 1 e 2). */
export const infoNucleo = (): ConteudoInfo => ({
  titulo: 'BÔNUS · NÚCLEO DE VIDA',
  imagem: 'item-nucleo',
  legenda: 'NÚCLEO',
  teclas: [['VIDA', 'MÁXIMA +3'], ['NA HORA', 'VIDA CHEIA']],
  notas: ['A BARRA DE VIDA GANHA', '3 QUADRADINHOS ATÉ O FIM DO JOGO.'],
});

/** Fragmento do Arquivo Morto (segredo da fase 3): bônus de energia, explicado no painel em vez de aviso na tela. */
export const infoFragmento = (): ConteudoInfo => ({
  titulo: 'BÔNUS SECRETO · ENERGIA DUPLA',
  imagem: 'item-fragmento',
  legenda: 'FRAGMENTO',
  teclas: [['ENERGIA', 'TOTAL EM DOBRO'], ['INIMIGO', '+2 DE ENERGIA'], ['BÔNUS', 'ENERGIA CHEIA']],
  notas: ['A BARRA DE ENERGIA DOBRA.', 'CADA INIMIGO PEQUENO DERRUBADO', 'DÁ O DOBRO DE ENERGIA.'],
});

/**
 * Painel holográfico que explica uma arma ou habilidade nova. O jogo fica parado enquanto ele está aberto;
 * fecha com Esc (ou tocando no botão, no celular).
 */
export function abrirInfo(cena: Phaser.Scene, info: ConteudoInfo, toque: boolean, fechar: () => void): Phaser.GameObjects.Container {
  const W = 368;
  const H = 172;
  const x0 = (LARGURA_TELA - W) / 2;
  const y0 = 30;
  const raiz = cena.add.container(0, 0).setDepth(120);

  // tela escurecida atrás do vidro
  raiz.add(cena.add.rectangle(0, 0, LARGURA_TELA, ALTURA_TELA, 0x02040a, 0.7).setOrigin(0));

  const painel = cena.add.container(x0 + W / 2, y0 + H / 2);
  raiz.add(painel);
  const g = cena.add.graphics();
  painel.add(g);
  const L = -W / 2;
  const T = -H / 2;
  // vidro com brilho na borda
  g.fillStyle(VIDRO, 0.78).fillRect(L, T, W, H);
  g.fillStyle(CIANO, 0.06).fillRect(L + 3, T + 3, W - 6, H - 6);
  g.lineStyle(1, CIANO, 0.9).strokeRect(L, T, W, H);
  g.lineStyle(3, CIANO, 0.15).strokeRect(L - 2, T - 2, W + 4, H + 4);
  // cantos mais fortes
  g.lineStyle(2, CIANO, 1);
  for (const [cx, cy, sx, sy] of [[L, T, 1, 1], [L + W, T, -1, 1], [L, T + H, 1, -1], [L + W, T + H, -1, -1]] as const) {
    g.lineBetween(cx, cy, cx + sx * 14, cy);
    g.lineBetween(cx, cy, cx, cy + sy * 14);
  }
  // linhas de varredura
  for (let y = T + 2; y < T + H; y += 3) g.lineStyle(1, CIANO, 0.05).lineBetween(L + 1, y, L + W - 1, y);
  // barras do cabeçalho, como nas telas de vidro
  g.fillStyle(MAGENTA, 0.9).fillRect(L + 10, T + 9, 92, 4);
  g.fillStyle(CIANO, 0.9).fillRect(L + 106, T + 9, 150, 4);
  g.fillStyle(CIANO, 0.35).fillRect(L + 260, T + 9, W - 270, 4);
  g.lineStyle(1, CIANO, 0.4).lineBetween(L + 10, T + 34, L + W - 10, T + 34);

  painel.add(hudText(cena, L + 10, T + 17, info.titulo, 1).setTint(0xf6e7c1));
  painel.add(hudText(cena, L + W - 10, T + 19, 'SISTEMA ZÊNITE', 0.5).setOrigin(1, 0).setTint(CIANO).setAlpha(0.7));

  // lado esquerdo: a arma numa moldura com grade
  const ax = L + 70;
  const ay = T + 98;
  const moldura = cena.add.graphics();
  moldura.fillStyle(0x041624, 0.85).fillRect(ax - 52, ay - 52, 104, 104);
  for (let k = -48; k <= 48; k += 12) {
    moldura.lineStyle(1, CIANO, 0.08).lineBetween(ax + k, ay - 52, ax + k, ay + 52);
    moldura.lineStyle(1, CIANO, 0.08).lineBetween(ax - 52, ay + k, ax + 52, ay + k);
  }
  moldura.lineStyle(1, CIANO, 0.7).strokeRect(ax - 52, ay - 52, 104, 104);
  moldura.fillStyle(MAGENTA, 0.9).fillRect(ax - 52, ay + 46, 30, 3);
  painel.add(moldura);
  const brilho = cena.add.ellipse(ax, ay + 4, 96, 70, CIANO, 0.12).setBlendMode(Phaser.BlendModes.ADD);
  const arma = cena.add.image(ax, info.barraHud ? ay - 14 : ay, info.imagem, info.quadro);
  arma.setScale(Math.min(2.5, (info.barraHud ? 56 : 80) / arma.height, 90 / arma.width)); // o pulso fica em 2,5x, como antes
  painel.add([brilho, arma]);
  if (info.barraHud) {
    // a vida, a energia e a barra de habilidade cheia, desenhadas como no canto da tela
    const hud = cena.add.graphics();
    const x = ax - 42, y = ay + 20;
    hud.fillStyle(0x04070f, 0.8).fillRect(x - 4, y - 2, 88, 26);
    for (let i = 0; i < 8; i++) hud.fillStyle(COR_VIDA, 1).fillRect(x + i * 8, y, 6, 7);
    for (let i = 0; i < 10; i++) hud.fillStyle(COR_ENERGIA, 1).fillRect(x + i * 8, y + 9, 6, 5);
    hud.fillStyle(COR_HABILIDADE, 1).fillRect(x, y + 17, 78, 3);
    painel.add(hud);
  }
  const varredura = cena.add.rectangle(ax, ay - 50, 102, 2, CIANO, 0.5).setBlendMode(Phaser.BlendModes.ADD);
  painel.add(varredura);
  painel.add(hudText(cena, ax, ay + 58, info.legenda, 0.5).setOrigin(0.5, 0).setTint(CIANO));

  // lado direito: como usar
  const tx = L + 140;
  let ty = T + 44;
  const linhas = info.teclas;
  for (const [k, texto] of linhas) {
    const chip = hudText(cena, tx + 4, ty + 3, k, 1).setTint(0xf6e7c1);
    const fundo = cena.add.rectangle(tx, ty, chip.width + 8, 14, 0x041624, 0.9).setOrigin(0).setStrokeStyle(1, CIANO, 1);
    painel.add([fundo, chip]);
    painel.add(hudText(cena, tx + 84, ty + 3, texto, 1).setTint(0xffffff));
    ty += 20;
  }
  ty += 4;
  g.lineStyle(1, MAGENTA, 0.6).lineBetween(tx, ty, L + W - 12, ty);
  ty += 8;
  for (const texto of info.notas) {
    painel.add(hudText(cena, tx, ty, texto, 1).setTint(0x9ff4ff));
    ty += 15;
  }

  // botão de fechar, embaixo do painel
  const by = y0 + H + 20;
  const rotulo = hudText(cena, LARGURA_TELA / 2, by, toque ? 'TOQUE AQUI: FECHAR' : 'ESC: FECHAR', 1).setOrigin(0.5).setTint(0xffffff);
  const botao = cena.add.rectangle(LARGURA_TELA / 2, by, rotulo.width + 22, 18, MAGENTA, 0.25).setStrokeStyle(1, MAGENTA, 1);
  botao.setInteractive({ useHandCursor: true }).on('pointerdown', fechar);
  raiz.add([botao, rotulo]);

  // abre como uma tela de vidro ligando
  painel.setScale(1, 0.04).setAlpha(0);
  const animacoes = [
    cena.tweens.add({ targets: painel, scaleY: 1, alpha: 1, duration: 220, ease: 'Cubic.easeOut' }),
    cena.tweens.add({ targets: varredura, y: ay + 50, duration: 1400, repeat: -1, ease: 'Linear' }),
    // a figura flutua, menos na onda de choque (a Iara parada na pose do impacto, com a barra embaixo)
    ...(info.barraHud ? [] : [cena.tweens.add({ targets: arma, y: ay - 4, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })]),
    cena.tweens.add({ targets: brilho, alpha: 0.35, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
    cena.tweens.add({ targets: [botao, rotulo], alpha: 0.55, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
  ];
  // as animações sem fim param junto com o painel
  raiz.once(Phaser.GameObjects.Events.DESTROY, () => animacoes.forEach((t) => t.remove()));
  return raiz;
}
