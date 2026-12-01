/**
 * Placar em pixel art para jogos em Phaser: registra a fonte de ./hudFont como bitmap font e cria textos com ela.
 * Importar direto deste arquivo (não do index) para os jogos sem Phaser não dependerem dele.
 */
import Phaser from 'phaser';
import { HUD_CELL_H, HUD_CELL_W, HUD_CHARS, buildHudAtlas, hudSafe } from './hudFont';
// No RetroFont do Phaser o "tamanho" da fonte é a LARGURA da célula: fontSize = HUD_CELL_W × px dá escala exata px.

export const HUD_FONT = 'flix-hud';
const POR_LINHA = 16;

/** Registra a fonte uma vez por jogo (textura com filtro "nearest" para não borrar ao ampliar). */
export function registerHudFont(scene: Phaser.Scene): void {
  if (scene.cache.bitmapFont.exists(HUD_FONT)) return;
  if (!scene.textures.exists(HUD_FONT)) scene.textures.addCanvas(HUD_FONT, buildHudAtlas(POR_LINHA));
  scene.textures.get(HUD_FONT).setFilter(Phaser.Textures.FilterMode.NEAREST);
  const data = Phaser.GameObjects.RetroFont.Parse(scene, {
    image: HUD_FONT,
    width: HUD_CELL_W,
    height: HUD_CELL_H,
    chars: HUD_CHARS,
    charsPerRow: POR_LINHA,
    spacing: { x: 0, y: 0 },
    offset: { x: 0, y: 0 },
    lineSpacing: 2,
  } as unknown as Phaser.Types.GameObjects.BitmapText.RetroFontConfig);
  scene.cache.bitmapFont.add(HUD_FONT, data);
}

/**
 * Texto do placar. `px` = tamanho de 1 pixel da arte na tela (altura da letra = 7 × px). Use px que, vezes o zoom
 * da câmera, dê número inteiro: senão o filtro "nearest" some com linhas da letra.
 * Branco com contorno escuro; para outra cor use setTint (o contorno escurece junto e continua legível).
 */
export function hudText(scene: Phaser.Scene, x: number, y: number, text: string, px: number): Phaser.GameObjects.BitmapText {
  registerHudFont(scene);
  return scene.add.bitmapText(x, y, HUD_FONT, hudSafe(text), HUD_CELL_W * px).setLetterSpacing(-1); // espaço em unidades da fonte: as letras se encostam pelo contorno
}

export { hudSafe };

/** Moldura em degraus dos botões do fliperama, centrada na horizontal. */
export function desenharPlacaArcade(g: Phaser.GameObjects.Graphics, bw: number, bh: number, p: number, azul: boolean, topo = 0): void {
  g.clear();
  const caixa = (inset: number, cor: number) => {
    g.fillStyle(cor, 1);
    g.fillRect(-bw / 2 + inset + p, topo + inset, bw - 2 * inset - 2 * p, bh - 2 * inset);
    g.fillRect(-bw / 2 + inset, topo + inset + p, bw - 2 * inset, bh - 2 * inset - 2 * p);
  };
  caixa(0, azul ? 0x07172b : 0x2a0710);
  caixa(p, azul ? 0x62caff : 0xf0606f);
  caixa(2 * p, azul ? 0x1269b2 : 0xd4142c);
  g.fillStyle(azul ? 0x093c75 : 0x8e0c1e, 1).fillRect(-bw / 2 + 2 * p, topo + bh - 3 * p, bw - 4 * p, p);
}



export interface TelaFimDeJogo {
  /** Área visível do jogo (coordenadas da cena). */
  largura: number;
  altura: number;
  pontos: number | string;
  /** Linhas abaixo de "PONTOS" (ex.: "25 m · 0 abates", "NOVO RECORDE!"), com cor opcional. */
  linhas?: { texto: string; cor?: number }[];
  /** Tamanho do pixel da arte de cada parte (veja hudText: px × zoom da câmera deve dar inteiro). */
  px: { titulo: number; pontos: number; texto: number; botao: number };
  depth: number;
  /** Imagem opcional acima do título (ex.: retrato do avatar). */
  retrato?: Phaser.GameObjects.Image;
  ilustracaoDireita?: Phaser.GameObjects.Image;
  /**
   * Altura máxima do retrato, em px da cena (padrão: 20% da altura). O retrato pode vir em qualquer tamanho (o
   * personagem da plataforma é bem maior que o avatar antigo): acima disso, ele é reduzido.
   */
  retratoMax?: number;
  /**
   * Quantos pixels da imagem formam um pixel da arte (padrão 1). O retrato do personagem da plataforma já vem
   * ampliado 2x: com 2, a redução usa passos de meio (1,5x, 2,5x...) sem deixar pixels de tamanhos diferentes.
   */
  retratoPixel?: number;
  titulo?: string;
  /** Texto embaixo do número grande (padrão "PONTOS"; jogos de menor-é-melhor podem usar "TACADAS", por exemplo). */
  rotulo?: string;
  botao?: string;
  /** Cor e opacidade do véu sobre o jogo. */
  veu?: [number, number];
  /** true se a câmera do jogo rola (a tela fica presa à câmera). Não usar com câmera com zoom centralizado. */
  presaNaCamera?: boolean;
  continuacao?: { detalhe: string; aoEscolher: (painel: Phaser.GameObjects.Container) => void };
  onReiniciar: () => void;
}

/**
 * Tela de fim de jogo padrão dos jogos Flix (estilo fliperama): véu azul-escuro sobre o jogo, "FIM DE JOGO" em creme,
 * pontos grandes, linhas de detalhe e o botão REINICIAR em pixel art (vermelho Flix). Enter/espaço também reiniciam.
 * O botão é sempre do jogo, dentro e fora do hub (docs/hub-iframe.md).
 */
export function telaFimDeJogo(scene: Phaser.Scene, o: TelaFimDeJogo): Phaser.GameObjects.Container {
  const cx = o.ilustracaoDireita ? o.largura * .28 : o.largura / 2;
  const c = scene.add.container(0, 0).setDepth(o.depth);
  if (o.presaNaCamera) c.setScrollFactor(0);
  const [corVeu, alfaVeu] = o.veu ?? [0x0a1640, 0.62];
  c.add(scene.add.rectangle(o.largura / 2, o.altura / 2, o.largura, o.altura, corVeu, alfaVeu).setInteractive()); // bloqueia toques no jogo
  if (o.ilustracaoDireita) {
    const arte = o.ilustracaoDireita;
    const escala = Math.min(o.largura * .44 / arte.width, o.altura * .76 / arte.height);
    c.add(arte.setOrigin(.5).setPosition(o.largura * .73, o.altura * .5).setScale(escala));
  }

  // monta a pilha de cima para baixo e depois centraliza na tela
  type Item = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform & { displayHeight: number };
  const itens: { obj: Item; gap: number }[] = [];
  if (o.retrato) {
    const r = o.retrato.setOrigin(0.5, 0).setPosition(cx, 0);
    const max = o.retratoMax ?? Math.round(o.altura * 0.2);
    if (r.displayHeight > max) {
      const s = max / r.height;
      const passo = 1 / (o.retratoPixel ?? 1);
      r.setScale(s >= passo ? Math.floor(s / passo) * passo : s); // pixel da arte inteiro: a pixel art fica nítida
    }
    itens.push({ obj: r, gap: 4 * o.px.texto });
  }
  const t = (s: string, px: number, cor = 0xffffff) => hudText(scene, cx, 0, s, px).setOrigin(0.5, 0).setTint(cor);
  itens.push({ obj: t(o.titulo ?? 'FIM DE JOGO', o.px.titulo, 0xf6e7c1), gap: 4 * o.px.texto });
  itens.push({ obj: t(String(o.pontos), o.px.pontos), gap: -2 * o.px.texto });
  itens.push({ obj: t(o.rotulo ?? 'PONTOS', o.px.texto), gap: 4 * o.px.texto });
  for (const l of o.linhas ?? []) itens.push({ obj: t(l.texto, o.px.texto, l.cor), gap: 2 * o.px.texto });
  if (itens.length) itens[itens.length - 1]!.gap = 6 * o.px.texto;

  const p = o.continuacao && o.largura < 960 ? Math.min(2, o.px.botao) : o.px.botao;
  const criarBotao = (texto: string, azul: boolean) => {
    const rotulo = t(texto, p);
    const bw = Math.round(rotulo.width + 16 * p);
    const bh = Math.round(7 * p + 12 * p);
    const g = scene.add.graphics();
    desenharPlacaArcade(g, bw, bh, p, azul);
    rotulo.setPosition(0, bh / 2 - 6 * p - p / 2); // a célula da fonte tem 2 linhas de acento em cima
    return scene.add.container(cx, 0, [g, rotulo]).setSize(bw, bh);
  };
  const botao = criarBotao(o.botao ?? 'REINICIAR', false);
  const continuar = o.continuacao && criarBotao('CONTINUAR FASE', true);
  if (continuar) {
    const espaco = 8 * p;
    botao.x = cx - (continuar.width + espaco) / 2;
    continuar.x = cx + (botao.width + espaco) / 2;
  }
  itens.push({ obj: botao, gap: continuar ? 12 : 0 });
  if (continuar && o.continuacao) {
    const detalhe = t(o.continuacao.detalhe, 1.5, 0xbfeaff).setX(continuar.x);
    itens.push({ obj: detalhe, gap: 0 });
  }

  // A pilha inteira sempre cabe na tela, com margem: o botão nunca fica para fora (o retrato é a parte que encolhe)
  const somar = () => itens.reduce((s, i) => s + i.obj.displayHeight + i.gap, 0);
  const margem = 4 * o.px.texto;
  let total = somar();
  if (o.retrato && total > o.altura - 2 * margem) {
    const sobra = total - (o.altura - 2 * margem);
    o.retrato.setScale(Math.max(0, (o.retrato.displayHeight - sobra) / o.retrato.height));
    total = somar();
  }
  let y = Math.round(o.altura / 2 - total / 2);
  for (const i of itens) {
    i.obj.y = y;
    y += i.obj.displayHeight + i.gap;
    c.add(i.obj);
  }

  let foi = false;
  const reiniciar = () => {
    if (foi) return;
    foi = true;
    o.onReiniciar();
  };
  const ativarBotao = (visual: Phaser.GameObjects.Container, acao: () => void) => {
    const zona = scene.add.zone(visual.x, visual.y + visual.height / 2, visual.width, visual.height)
      .setInteractive({ useHandCursor: true });
    c.add(zona);
    zona.on('pointerover', () => visual.setScale(1.05));
    zona.on('pointerout', () => visual.setScale(1));
    zona.on('pointerup', acao);
  };
  ativarBotao(botao, reiniciar);
  const escolherContinuacao = () => {
    if (foi || !o.continuacao) return;
    foi = true;
    o.continuacao.aoEscolher(c);
  };
  if (continuar) {
    c.add(continuar.setY(botao.y));
    ativarBotao(continuar, escolherContinuacao);
    scene.input.keyboard?.on('keydown-C', escolherContinuacao);
  }
  // teclas só depois de um instante: quem estava apertando espaço na hora de perder não pula a tela sem querer
  const esperaTeclado = scene.time.delayedCall(700, () => {
    scene.input.keyboard?.once('keydown-ENTER', reiniciar);
    scene.input.keyboard?.once('keydown-SPACE', reiniciar);
  });
  c.once(Phaser.GameObjects.Events.DESTROY, () => {
    esperaTeclado.remove();
    if (continuar) scene.input.keyboard?.off('keydown-C', escolherContinuacao);
    scene.input.keyboard?.off('keydown-ENTER', reiniciar);
    scene.input.keyboard?.off('keydown-SPACE', reiniciar);
  });
  return c;
}
