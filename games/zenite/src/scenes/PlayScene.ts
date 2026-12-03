import Phaser from 'phaser';
import { hudText, telaFimDeJogo } from '@flix/game-kit/src/phaserHud';
import type { HubBridge } from '@flix/game-sdk';
import { AVISO_RELOGIO, DT, RELOGIO, T, faseRelogio, ganchoAoAlcance, marcas, solido, ventoAgora, ventos, vertical } from '../logic';
import { ANTENAS, BOBINA, CHEFE_HP, ENERGIA_MAX, NUCLEO, MURO, ONDA, PARARAIOS, RAIO, blocoLevantado, calorDoBloco, etapaRuido, GOLPE_ATIVO, GOLPE_PREPARO, PREPARO_MERGULHO, Partida, type Chefe, type Evento, type Inimigo, type TipoItem } from '../sim';

import { ALTURA_TELA, LARGURA_TELA, ajustarCamera } from '../tela';
import { Toque, type Botao } from '../toque';
import { som } from '../som';
import { COR_HABILIDADE, abrirInfo, infoAlternador, infoControles, infoOndaDeChoque, infoFragmento, infoGancho, infoNucleo, infoImpulso, infoPulso, infoRepique, type ConteudoInfo } from '../info';

const AVISO_ITEM: Record<TipoItem, string> = {
  lampada: 'ENERGIA CHEIA',
  cura: 'KIT DE REPARO',
  pulso: 'PULSO EMP',
  nucleo: 'NÚCLEO DE VIDA',
  gancho: 'CABO-GANCHO! NO AR, APERTE PULO DE NOVO E SEGURE',
  repique: 'REPIQUE! APERTE PULO DE NOVO NO AR',
  fragmento: 'ENERGIA CHEIA',
  impulso: 'IMPULSO',
  alternador: 'ALTERNADOR',
};

const NOME_FASE: Record<string, string> = { F1: 'FASE 1 · GALPÃO DE BASE', F2: 'FASE 2 · DUTOS SUBTERRÂNEOS', F3: 'FASE 3 · SALA DOS SERVIDORES',
  F4: 'FASE 4 · TRELIÇA EXTERNA', F5: 'FASE 5 · ANTENA ZÊNITE' };
const FOLHA_INIMIGO: Record<Inimigo['tipo'], string> = { faisca: 'faisca-anda', drone: 'drone-voa', rato: 'rato-corre', bobina: 'bobina-parada', pacote: 'pacote-anda',
  pacotinho: 'pacote-anda', gaivota: 'gaivota-voa', pararaios: 'pararaios-parado',
  eco: 'eco-parado', polarizado: 'polarizado-r' };
const FIM_CHEFE: Record<string, string> = {
  'F1-5': 'GERADOR RELIGADO! SIGA PELA PORTA',
  'F2-6': 'FIBRA RECONECTADA! SIGA PELA PORTA',
  'F4-6': 'ANTENAS NO AR! SUBA PELA ESCADA',
  'F5-6': 'O RUÍDO SE CALOU!',
};

type Sprite = Phaser.GameObjects.Sprite;

export class PlayScene extends Phaser.Scene {
  private jogo!: Partida;
  private toque!: Toque;
  private teclas!: Record<string, Phaser.Input.Keyboard.Key>;
  private cenario!: Phaser.GameObjects.Container;
  /** desenho dos blocos de piso (linha:coluna), para a onda de choque levantar: objeto e o y original */
  private piso = new Map<string, { o: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle; y: number }[]>();
  private heroina!: Sprite;
  private inimigos = new Map<number, Sprite>();
  private chefe: Sprite | null = null;
  private muroDeCima: Sprite | null = null;
  private itens = new Map<string, Phaser.GameObjects.Image>();
  private portas: Phaser.GameObjects.Image[] = [];
  private saves: Phaser.GameObjects.Image[] = [];
  private ganchos: Phaser.GameObjects.Image[] = [];
  private paineis: { img: Phaser.GameObjects.Image; chave: string }[] = [];
  private ajudas: { img: Phaser.GameObjects.Image; brilho: Phaser.GameObjects.Ellipse; y: number }[] = [];
  private raiosImg: Phaser.GameObjects.Image[] = [];
  private textoAntenas!: Phaser.GameObjects.BitmapText;
  private relogios: { img: Phaser.GameObjects.Image; fase: 0 | 1 }[] = [];
  private polares: { img: Phaser.GameObjects.TileSprite; cor: 'R' | 'U' }[] = [];
  private nucleo: Phaser.GameObjects.Image | null = null;
  /** cópia do núcleo somada por cima (ADD), para ele clarear quando pulsa */
  private nucleoBrilho: Phaser.GameObjects.Image | null = null;
  private bolas: Phaser.GameObjects.Image[] = [];
  private repique = 0;
  private arcos = new Map<number, Phaser.GameObjects.Image>();
  private efeitos!: Phaser.GameObjects.Graphics;
  private hud!: Phaser.GameObjects.Graphics;
  private nomeSala!: Phaser.GameObjects.BitmapText;
  private aviso!: Phaser.GameObjects.BitmapText;
  private pausaTexto!: Phaser.GameObjects.BitmapText;
  private avisoAte = 0;
  private acumulado = 0;
  private antes = new Set<Botao>();
  private pendentes = new Set<Botao | 'mira' | 'troca'>();
  private subindo = false;
  private pausado = false;
  /** painel informativo aberto (o jogo fica parado até fechar) */
  private info: Phaser.GameObjects.Container | null = null;
  private ox = 0;
  private oy = 0;
  private runId = '';
  /** quando a partida atual (runId) começou, para a duração que vai ao ranking */
  private inicioRun = 0;

  constructor() {
    super('Play');
  }

  create(): void {
    ajustarCamera(this);
    this.inimigos = new Map();
    this.itens = new Map();
    this.chefe = null;
    this.acumulado = 0;
    this.pausado = false;
    this.info = null;
    this.antes = new Set();
    this.pendentes = new Set();
    this.jogo = this.novaPartida();
    this.arcos = new Map();
    this.bolas = [];
    this.nucleo = null;
    this.repique = 0;
    this.cenario = this.add.container(0, 0);
    this.heroina = this.add.sprite(0, 0, 'iara-combate', 0).setOrigin(0.5, 1).setScale(0.5).setDepth(20);
    this.efeitos = this.add.graphics().setDepth(30);
    this.hud = this.add.graphics().setDepth(80);
    this.nomeSala = hudText(this, LARGURA_TELA - 4, 3, '', 0.5).setOrigin(1, 0).setDepth(81).setTint(0xf6e7c1);
    this.aviso = hudText(this, LARGURA_TELA / 2, 50, '', 1).setOrigin(0.5, 0).setDepth(81).setTint(0x9ff4ff);
    this.textoAntenas = hudText(this, 4, 28, '', 0.5).setDepth(81).setTint(0xf6e7c1);
    this.raiosImg = [];
    this.pausaTexto = hudText(this, LARGURA_TELA / 2, 120, 'PAUSA', 2).setOrigin(0.5).setDepth(95).setVisible(false);
    this.toque = new Toque(this, this.registry.get('toque') as boolean);
    this.toque.mostrarPulso(this.jogo.temPulso);
    this.toque.mostrarImpulso(this.jogo.temImpulso);
    this.toque.mostrarAlternador(this.jogo.temAlternador);

    const teclado = this.input.keyboard!;
    this.teclas = teclado.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,SPACE,Z,K,X,J,C,L,SHIFT,V,F,Q') as Record<string, Phaser.Input.Keyboard.Key>;
    const pausar = () => {
      if (this.info) return;
      this.pausado = !this.pausado;
      this.pausaTexto.setVisible(this.pausado);
    };
    // com o painel informativo aberto, o Esc fecha o painel em vez de pausar
    const esc = () => (this.info ? this.fecharInfo() : pausar());
    teclado.on('keydown-P', pausar);
    teclado.on('keydown-ESC', esc);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      teclado.off('keydown-P', pausar);
      teclado.off('keydown-ESC', esc);
    });

    const bridge = this.registry.get('bridge') as HubBridge;
    this.runId = bridge.newRunId();
    bridge.sendStarted(this.runId);
    this.inicioRun = performance.now();
    this.montarSala();
    this.mostrarAviso('RELIGUE O GERADOR DA TORRE', 3000);
    // ?debug&info abre um painel logo de cara (=pulso, impulso, repique, alternador ou controles), para revisar sem jogar até ele
    const q = new URLSearchParams(window.location.search);
    if (q.has('debug') && q.has('info')) {
      const paineis: Record<string, (toque: boolean) => ConteudoInfo> = {
        pulso: infoPulso, impulso: infoImpulso, repique: infoRepique, controles: infoControles, alternador: infoAlternador,
        fragmento: infoFragmento, nucleo: infoNucleo, gancho: infoGancho, onda: infoOndaDeChoque,
      };
      this.abrirInfo(paineis[q.get('info') ?? ''] ?? infoPulso);
    }
  }

  /** Com ?debug&sala=F2-1 na URL dá para começar de qualquer sala, já com as habilidades dela. */
  private novaPartida(): Partida {
    const q = new URLSearchParams(window.location.search);
    const inicio = q.has('debug') ? q.get('sala') : null;
    if (!inicio) return new Partida();
    const j = new Partida(inicio);
    j.temPulso = inicio >= 'F1-5';
    j.temFragmento = inicio > 'F3-S';
    if (j.temFragmento) j.energiaMax = 2 * ENERGIA_MAX;
    j.energia = j.temPulso ? j.energiaMax : 0;
    j.temGancho = inicio >= 'F2-3';
    j.temRepique = inicio > 'F3-6';
    j.temImpulso = inicio >= 'F4-3';
    j.temAlternador = inicio >= 'F5-3';
    return j;
  }

  // ---------- cenário ----------

  private montarSala(): void {
    const s = this.jogo.base;
    this.cenario.removeAll(true);
    this.piso.clear();
    this.nucleo?.destroy();
    this.nucleo = null;
    this.nucleoBrilho?.destroy();
    this.nucleoBrilho = null;
    for (const b of this.bolas) b.destroy();
    this.bolas = [];
    for (const sp of this.inimigos.values()) sp.destroy();
    this.inimigos.clear();
    for (const a of this.arcos.values()) a.destroy();
    this.arcos.clear();
    this.itens.clear();
    this.chefe?.destroy();
    this.chefe = null;
    this.muroDeCima?.destroy();
    this.muroDeCima = null;
    this.ox = (LARGURA_TELA - s.width * T) / 2;
    // sala baixa fica no alto, sobrando espaço embaixo para os botões; sala alta é centralizada
    this.oy = Math.min(22, Math.floor((ALTURA_TELA - s.height * T) / 2) + 5);
    const { ox, oy, cenario } = this;
    const add = <O extends Phaser.GameObjects.GameObject>(o: O): O => {
      cenario.add(o);
      return o;
    };

    // cada fase tem os seus blocos e o seu fundo
    const f = s.id[1] === '1' ? '' : s.id[1]!;
    const fundo = add(this.add.tileSprite(0, 0, LARGURA_TELA, ALTURA_TELA, `fundo${f}`).setOrigin(0));
    fundo.setTileScale(0.5);
    fundo.tilePositionX = (Number(s.id.slice(-1)) || 0) * 330;

    // parede (também acima e abaixo da sala, mais escura)
    for (let lin = -2; lin <= Math.ceil(ALTURA_TELA / T); lin++) {
      const fora = lin < 0 || lin >= s.height;
      for (let col = 0; col < s.width; col++) {
        const base = Math.max(0, Math.min(s.height - 1, lin));
        if (!solido(s, col, base)) continue;
        const x = ox + col * T;
        const y = oy + lin * T;
        const quadro = (((lin % 4) + 4) % 4) * 4 + (col % 4);
        if (!fora && s.tiles[lin]![col] === 'X') {
          add(this.add.image(x, y, 'rachada').setOrigin(0).setDisplaySize(T, T));
          continue;
        }
        const bloco = add(this.add.image(x, y, `parede${f}`, quadro).setOrigin(0).setScale(0.5));
        if (fora) {
          bloco.setTint(0x6d7a90);
          continue;
        }
        // bloco de piso (com ar em cima): guarda tudo o que o desenha, para a onda de choque levantar junto
        const topo = !solido(s, col, lin - 1);
        const partes: (Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle)[] = [bloco];
        if (lin > 0 && topo) partes.push(add(this.add.image(x, y, `borda${f}`, col % 4).setOrigin(0).setScale(0.5)));
        if (col > 0 && !solido(s, col - 1, lin)) partes.push(add(this.add.rectangle(x, y, 1, T, 0x6f8fae, 0.8).setOrigin(0)));
        if (col < s.width - 1 && !solido(s, col + 1, lin)) partes.push(add(this.add.rectangle(x + T - 1, y, 1, T, 0x6f8fae, 0.8).setOrigin(0)));
        if (lin < s.height - 1 && !solido(s, col, lin + 1)) partes.push(add(this.add.rectangle(x, y + T - 1, T, 1, 0x6f8fae, 0.8).setOrigin(0)));
        if (topo) {
          // véu branco por cima do bloco: a onda de choque acende o bloco em branco (alfa = quanto está aceso)
          partes.push(add(this.add.rectangle(x, y, T, T, 0xffffff, 1).setOrigin(0).setAlpha(0)));
          this.piso.set(`${lin}:${col}`, partes.map((o) => ({ o, y: o.y })));
        }
      }
    }

    for (const m of marcas(s, 'H')) {
      add(this.add.image(ox + m.col * T, oy + m.lin * T, `escada${f}`, m.lin % 2).setOrigin(0).setScale(0.5));
    }
    // plataformas e fios em trechos contínuos
    s.tiles.forEach((linha, lin) => {
      for (const t of linha.matchAll(/=+|\^+/g)) {
        const x = ox + t.index * T;
        const largura = t[0].length * T;
        if (t[0][0] === '=') add(this.add.tileSprite(x, oy + lin * T, largura, 9, `plataforma${f}`).setOrigin(0).setTileScale(0.5));
        else add(this.add.tileSprite(x, oy + (lin + 1) * T, largura, f ? 15 : 12, `fio${f}`).setOrigin(0, 1).setTileScale(0.5));
      }
    });

    this.portas = this.jogo.portas.filter((p) => !vertical(s, p.lin)).map((p) =>
      add(this.add.image(ox + (p.col === 0 ? 0 : s.width * T), oy + (p.lin + 1) * T, 'porta-fechada')
        .setOrigin(p.col === 0 ? 0 : 1, 1).setScale(0.5)));
    // a parede rachada fica na frente da porta do segredo
    for (const m of marcas(s, 'X')) add(this.add.image(ox + m.col * T, oy + m.lin * T, 'rachada').setOrigin(0).setDisplaySize(T, T));
    this.polares = [];
    s.tiles.forEach((linha, lin) => {
      for (const t of linha.matchAll(/R+|U+/g)) {
        const cor = t[0][0] as 'R' | 'U';
        const img = add(this.add.tileSprite(ox + t.index * T, oy + lin * T, t[0].length * T, 9, 'plataforma5').setOrigin(0).setTileScale(0.5));
        img.setTint(cor === 'R' ? 0xff6a7a : 0x6ab8ff);
        this.polares.push({ img, cor });
      }
    });
    this.relogios = [];
    s.tiles.forEach((linha, lin) => {
      for (const t of linha.matchAll(/O+|o+/g)) {
        const fase = t[0][0] === 'O' ? 0 : 1;
        const img = add(this.add.image(ox + t.index * T, oy + lin * T, `relogio-${fase ? 'b' : 'a'}`).setOrigin(0)
          .setDisplaySize(t[0].length * T, 11));
        this.relogios.push({ img, fase });
      }
    });
    for (const m of marcas(s, 'A')) {
      add(this.add.image(ox + (m.col + 0.5) * T, oy + (m.lin === 0 ? m.lin + 1 : m.lin) * T, 'alcapao').setOrigin(0.5, m.lin === 0 ? 1 : 0).setScale(0.5));
    }
    for (const m of marcas(s, 'L')) {
      add(this.add.image(ox + (m.col + 0.5) * T, oy + (m.lin + 1) * T, this.jogo.atalhos.has(s.id.slice(0, 2)) ? 'alavanca-on' : 'alavanca-off').setOrigin(0.5, 1).setScale(0.5));
    }
    // abismo: escuro, sem fundo
    for (const m of marcas(s, '_')) {
      add(this.add.rectangle(ox + m.col * T, oy + (m.lin - 1) * T, T, 2 * T + 40, 0x01020a, 0.92).setOrigin(0));
    }
    this.ajudas = marcas(s, '?').map((m) => {
      const x = ox + (m.col + 0.5) * T;
      const y = oy + (m.lin + 0.5) * T;
      const brilho = add(this.add.ellipse(x, y, 26, 26, 0x38e8ff, 0.18).setBlendMode(Phaser.BlendModes.ADD));
      return { img: add(this.add.image(x, y, 'ajuda').setScale(0.5)), brilho, y };
    });
    this.paineis = marcas(s, 'K').map((m) => ({
      chave: `${s.id}:${m.col}:${m.lin}`,
      img: add(this.add.image(ox + (m.col + 0.5) * T, oy + (m.lin + 1) * T, 'painel-k').setOrigin(0.5, 1).setScale(0.5)),
    }));
    this.ganchos = marcas(s, 'G').map((m) => add(this.add.image(ox + (m.col + 0.5) * T, oy + (m.lin + 0.5) * T, 'gancho').setScale(0.5)));
    if (this.jogo.chefe?.tipo === 'firewall') {
      this.nucleo = this.add.image(ox + NUCLEO.x, oy + NUCLEO.y, 'nucleo').setOrigin(0.5, 1).setScale(0.5).setDepth(16);
      this.nucleoBrilho = this.add.image(ox + NUCLEO.x, oy + NUCLEO.y, 'nucleo').setOrigin(0.5, 1).setScale(0.5).setDepth(16)
        .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    }
    this.saves = marcas(s, 'S').map((m) =>
      add(this.add.image(ox + (m.col + 0.5) * T, oy + (m.lin + 1) * T, 'save-off').setOrigin(0.5, 1).setScale(0.5)));
    for (const it of this.jogo.itens) {
      // o fragmento do segredo flutua maior que os outros itens
      const img = add(this.add.image(ox + it.x, oy + it.y - 2, `item-${it.tipo}`).setOrigin(0.5, 1).setScale(it.tipo === 'fragmento' ? 0.9 : 0.5));
      this.tweens.add({ targets: img, y: img.y - 3, duration: 650, yoyo: true, repeat: -1 });
      this.itens.set(it.chave, img);
    }
    this.nomeSala.setText(s.name.toUpperCase());
    this.cameras.main.fadeIn(160, 4, 8, 18);
  }

  // ---------- laço ----------

  update(_t: number, delta: number): void {
    const dedos = this.toque.apertados();
    const t = this.teclas;
    const tecla = (...ks: string[]) => ks.some((k) => t[k]!.isDown);
    const nova = (...ks: string[]) => ks.map((k) => Phaser.Input.Keyboard.JustDown(t[k]!)).some(Boolean);
    // apertos novos ficam guardados até o próximo passo do jogo (telas de 120 Hz têm quadros sem passo)
    // o botão de pulso na tela mira enquanto está apertado (como o C); só o L dispara na hora
    for (const b of dedos) if (!this.antes.has(b) && b !== 'pulso') this.pendentes.add(b);
    // seta para cima: pula e sobe escada; espaço: troca o alvo da mira
    if (nova('UP', 'W', 'Z', 'K')) this.pendentes.add('pulo');
    if (nova('X', 'J')) this.pendentes.add('golpe');
    if (nova('L')) this.pendentes.add('pulso');
    if (nova('C')) this.pendentes.add('mira'); // toque rápido entre dois passos também conta
    if (nova('SPACE')) this.pendentes.add('troca');
    if (nova('F', 'Q')) {
      this.pendentes.add('alternar');
      if (!this.jogo.temAlternador && !this.info) this.mostrarAviso('VOCÊ AINDA NÃO DESBLOQUEOU O ALTERNADOR', 1800);
    }
    if (nova('SHIFT', 'V')) {
      this.pendentes.add('impulso');
      // antes de pegar o propulsor, o Shift não faz nada: avisa em vez de ficar mudo
      if (!this.jogo.temImpulso && !this.info) this.mostrarAviso('VOCÊ AINDA NÃO DESBLOQUEOU O IMPULSO', 1800);
    }
    this.antes = dedos;
    if (this.pausado || this.info) {
      this.pendentes.clear();
      return;
    }
    if (this.jogo.fim) return;

    this.acumulado = Math.min(this.acumulado + delta / 1000, 0.1);
    while (this.acumulado >= DT && !this.jogo.fim && !this.info) {
      this.acumulado -= DT;
      const cima = dedos.has('cima') || tecla('UP', 'W');
      const baixo = dedos.has('baixo') || tecla('DOWN', 'S');
      this.subindo = cima || baixo;
      const eventos = this.jogo.passo({
        esq: dedos.has('esq') || tecla('LEFT', 'A'),
        dir: dedos.has('dir') || tecla('RIGHT', 'D'),
        cima,
        baixo,
        pulo: dedos.has('pulo') || tecla('UP', 'W', 'Z', 'K') || this.pendentes.has('pulo'),
        cimaPula: tecla('UP', 'W') && !tecla('Z', 'K') && !dedos.has('pulo'),
        puloApertado: this.pendentes.has('pulo'),
        golpeApertado: this.pendentes.has('golpe'),
        pulsoApertado: this.pendentes.has('pulso'),
        miraSegurada: tecla('C') || dedos.has('pulso') || this.pendentes.has('mira'),
        trocaApertada: this.pendentes.has('cima') || this.pendentes.has('troca'),
        impulsoApertado: this.pendentes.has('impulso'),
        alternarApertado: this.pendentes.has('alternar'),
      });
      this.pendentes.clear();
      for (const e of eventos) this.reagir(e);
    }
    this.desenhar();
  }

  private efeito(nome: string, x: number, y: number, escala = 0.5): void {
    const s = this.add.sprite(this.ox + x, this.oy + y, nome).setScale(escala).setDepth(31).setBlendMode(Phaser.BlendModes.ADD);
    s.play(nome).once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.destroy());
  }

  /** Painel do pulso: para o jogo até a jogadora fechar com Esc (ou tocar no botão). */
  private abrirInfo(qual: (toque: boolean) => ConteudoInfo = infoPulso): void {
    if (this.info) return;
    this.aviso.setVisible(false);
    const toque = this.registry.get('toque') as boolean;
    this.info = abrirInfo(this, qual(toque), toque, () => this.fecharInfo());
  }

  private fecharInfo(): void {
    if (!this.info) return;
    this.info.destroy();
    this.info = null;
    this.acumulado = 0;
    this.pendentes.clear();
  }

  private mostrarAviso(texto: string, ms = 1800): void {
    this.aviso.setText(texto).setVisible(true);
    this.avisoAte = this.time.now + ms;
  }

  private reagir(e: Evento): void {
    som.tocar(e.tipo);
    if (e.tipo === 'sala') this.montarSala();
    else if (e.tipo === 'pouso') this.efeito('fx-poeira', e.x, e.y - 5);
    else if (e.tipo === 'impacto-solo') this.efeito('fx-impacto', e.x, e.y - 4);
    else if (e.tipo === 'pisao') this.efeito('fx-impacto', e.x, e.y);
    else if (e.tipo === 'acerto') this.efeito('fx-impacto', e.x, e.y);
    else if (e.tipo === 'bloqueado') this.efeito('fx-brilho', e.x, e.y, 0.35);
    else if (e.tipo === 'parede-trancada') {
      // o aviso aparece na própria parede, e não num painel mandando voltar a outra fase
      this.efeito('fx-brilho', e.x, e.y, 0.35);
      this.mostrarAviso('PARA QUEBRAR A PAREDE, VOCÊ PRECISA DESBLOQUEAR O IMPULSO', 2600);
    }
    else if (e.tipo === 'inimigo-morto' && e.alvo) {
      this.inimigos.get(e.alvo.id)?.destroy();
      this.inimigos.delete(e.alvo.id);
      this.arcos.get(e.alvo.id)?.destroy();
      this.arcos.delete(e.alvo.id);
      const voa = e.alvo.tipo === 'drone';
      const tipo = e.alvo.tipo === 'pacotinho' ? 'pacote' : e.alvo.tipo;
      const nome = `${tipo}-morre`;
      const s = this.add.sprite(this.ox + e.x, this.oy + e.y + (voa ? 10 : 0), nome).setOrigin(0.5, 1).setScale(0.5).setDepth(19);
      s.play(nome).once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.destroy());
      this.efeito('fx-estouro', e.x, e.y - 6);
    } else if (e.tipo === 'item') {
      this.efeito('fx-brilho', e.x, e.y - 8);
      for (const [chave, img] of this.itens) {
        if (!this.jogo.itens.some((i) => i.chave === chave)) {
          img.destroy();
          this.itens.delete(chave);
        }
      }
      if (e.item === 'pulso') {
        this.toque.mostrarPulso(true);
        this.abrirInfo(infoPulso);
      } else if (e.item === 'repique') {
        // o Firewall cai e, depois das explosões, o painel explica o pulo duplo
        this.time.delayedCall(1300, () => this.abrirInfo(infoRepique));
      } else if (e.item === 'alternador') {
        this.toque.mostrarAlternador(true);
        this.abrirInfo(infoAlternador);
      } else if (e.item === 'impulso') {
        this.toque.mostrarImpulso(true);
        this.abrirInfo(infoImpulso);
      } else if (e.item === 'fragmento') {
        // bônus secreto: explicado no painel, sem aviso na tela
        this.abrirInfo(infoFragmento);
      } else if (e.item === 'nucleo') {
        this.abrirInfo(infoNucleo);
      } else if (e.item === 'gancho') {
        this.abrirInfo(infoGancho);
      } else this.mostrarAviso(AVISO_ITEM[e.item], 1400);
    } else if (e.tipo === 'salva') {
      this.efeito('fx-pulso', e.x, e.y - 12, 0.7);
      this.mostrarAviso('PONTO SALVO', 1400);
    } else if (e.tipo === 'chefe-pouso') {
      this.cameras.main.shake(180, 0.006);
      this.efeito('fx-poeira', e.x, e.y - 6, 0.9);
    } else if (e.tipo === 'chefe-morto') {
      this.cameras.main.shake(500, 0.01);
      for (let i = 0; i < 5; i++) {
        this.time.delayedCall(i * 140, () => this.efeito('fx-estouro', e.x - 20 + i * 10, e.y - 10 - ((i * 17) % 30), 0.8));
      }
      // o Firewall solta o Repique logo em seguida, com o próprio aviso
      this.mostrarAviso(FIM_CHEFE[this.jogo.sala.id] ?? '', 4000);
    } else if (e.tipo === 'alavanca') {
      this.montarSala();
      this.mostrarAviso('ATALHO ABERTO', 2000);
    } else if (e.tipo === 'rachou') {
      this.cameras.main.shake(160, 0.006);
      this.efeito('fx-estouro', this.jogo.corpo.x, this.jogo.corpo.y - 14, 0.8);
      this.montarSala();
    } else if (e.tipo === 'impulso') this.efeito('fx-pulso', this.jogo.corpo.x - this.jogo.corpo.lado * 10, this.jogo.corpo.y - 14, 0.5);
    else if (e.tipo === 'abismo') this.cameras.main.shake(220, 0.008);
    else if (e.tipo === 'esquiva') this.efeito('fx-poeira', e.x, e.y, 0.5);
    // cada cubo de ajuda explica uma coisa: no Pátio de Bobinas, a onda de choque; nos outros, os controles
    else if (e.tipo === 'ajuda') this.abrirInfo(this.jogo.sala.id === 'F1-2' ? infoOndaDeChoque : infoControles);
    else if (e.tipo === 'chefe-protegido') this.mostrarAviso('AGUARDE O TRANSFORMADOR CAIR PARA ATACAR', 3000);
    else if (e.tipo === 'antena') {
      this.mostrarAviso(`ANTENA REALINHADA ${this.jogo.antenas.size}/${ANTENAS}`, 2000);
      this.efeito('fx-pulso', this.jogo.corpo.x, this.jogo.corpo.y - 14, 0.8);
    } else if (e.tipo === 'antenas') this.mostrarAviso(`REALINHE AS ${ANTENAS} ANTENAS (${this.jogo.antenas.size}/${ANTENAS})`, 2200);
    else if (e.tipo === 'raio') this.cameras.main.shake(90, 0.004);
    else if (e.tipo === 'polaridade') this.efeito('fx-brilho', this.jogo.corpo.x, this.jogo.corpo.y - 14, 0.6);
    else if (e.tipo === 'etapa') {
      this.cameras.main.shake(300, 0.008);
      const etapa = this.jogo.chefe ? etapaRuido(this.jogo.chefe.hp) : 1;
      this.mostrarAviso(etapa === 2 ? 'O RUÍDO CHAMA O VENTO' : 'O RUÍDO MEXE NA POLARIDADE', 2500);
    }
    else if (e.tipo === 'fase') {
      this.mostrarAviso(NOME_FASE[this.jogo.sala.id.slice(0, 2)] ?? '', 3500);
      this.registrarPontos(false);
    }
    else if (e.tipo === 'fim') this.terminar();
  }

  /**
   * Manda os pontos ao ranking. O jogo é longo: além do fim da torre, cada fase concluída já registra os pontos
   * acumulados (o hub só mostra um aviso discreto) e abre uma partida nova, que continua a contagem.
   * A duração é a do relógio desde o início desta partida: a API recusa duração maior que o tempo real.
   */
  private registrarPontos(fim: boolean): void {
    const j = this.jogo;
    const bridge = this.registry.get('bridge') as HubBridge;
    const durationMs = Math.round(performance.now() - this.inicioRun);
    bridge.sendGameOver({ runId: this.runId, score: j.pontos, durationMs, meta: { fase: Number(j.sala.id[1]) || 1, quedas: j.mortes } });
    if (fim) return;
    this.runId = bridge.newRunId();
    bridge.sendStarted(this.runId);
    this.inicioRun = performance.now();
  }

  private terminar(): void {
    const j = this.jogo;
    const segundos = Math.round(j.passos / 60);
    this.registrarPontos(true);
    telaFimDeJogo(this, {
      largura: LARGURA_TELA,
      altura: ALTURA_TELA,
      titulo: j.vencidos.has('F5-6') ? 'SINAL PURIFICADO!' : `FASE ${j.sala.id[1]} CONCLUÍDA`,
      pontos: j.pontos,
      linhas: [{ texto: `TEMPO ${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')} · QUEDAS ${j.mortes}` }],
      botao: 'JOGAR DE NOVO',
      px: { titulo: 1.5, pontos: 2.5, texto: 1, botao: 1 },
      depth: 100,
      onReiniciar: () => this.scene.restart(),
    });
  }

  // ---------- desenho ----------

  /**
   * Onda de choque: cada bloco do piso sobe ONDA.altura px enquanto está levantado. Ao subir, fica branco na hora (os
   * mais perto do centro primeiro); depois de descer, volta aos poucos à cor original. O branco é o véu (último item).
   */
  private desenharOndas(): void {
    const ondas = this.jogo.ondas;
    for (const [chave, partes] of this.piso) {
      const [lin, col] = chave.split(':').map(Number) as [number, number];
      let alto = false, aceso = 0;
      for (const o of ondas) {
        if (o.lin !== lin) continue;
        alto ||= blocoLevantado(o, col);
        aceso = Math.max(aceso, calorDoBloco(o, col));
      }
      for (const p of partes) p.o.y = alto ? p.y - ONDA.altura : p.y;
      partes[partes.length - 1]!.o.setAlpha(aceso);
    }
  }

  /** O chefe em pé num bloco levantado sobe junto com o chão (só isso: a onda não o fere). */
  private subidaDoChefe(): number {
    const b = this.jogo.chefe;
    if (!b) return 0;
    const alto = this.jogo.ondas.some((o) => Math.abs(b.y - o.lin * T) <= 2 && blocoLevantado(o, Math.floor(b.x / T)));
    return alto ? ONDA.altura : 0;
  }

  private desenhar(): void {
    const j = this.jogo;
    this.desenharOndas();
    const c = j.corpo;
    const { ox, oy } = this;
    const h = this.heroina;
    h.setPosition(Math.round((ox + c.x) * 2) / 2, Math.round((oy + c.y) * 2) / 2).setFlipX(c.lado < 0 && !c.naEscada);
    const quadro = (folha: string, n: number) => {
      h.anims.stop();
      h.setTexture(folha, n);
    };
    if (j.morta > 0) {
      if (h.anims.currentAnim?.key !== 'morte' || h.texture.key !== 'iara-dano') h.play('morte');
    } else if (j.recuo > 0) quadro('iara-dano', 0);
    else if (j.mergulho === 'queda') quadro('iara-aerea', j.golpe < PREPARO_MERGULHO ? 8 : 9);
    // com a onda de choque, fica travada na pose do impacto (caiu com força) até a recuperação
    else if (j.mergulho === 'impacto') quadro('iara-aerea', j.impactoForte || j.golpe <= 5 ? 10 : 11);
    else if (j.golpe >= 0) {
      const ativo = j.golpe >= GOLPE_PREPARO && j.golpe < GOLPE_PREPARO + GOLPE_ATIVO;
      if (j.etapaGolpe > 0) {
        const f = j.golpe < GOLPE_PREPARO ? (j.golpe < 3 ? 0 : 1) : ativo ? 2 : 3;
        quadro('iara-combate', 12 + (j.etapaGolpe - 1) * 4 + f);
      } else if (c.naEscada) quadro('iara-golpe-ar', j.golpe < GOLPE_PREPARO ? 0 : ativo ? 1 : 2);
      else quadro('iara-aerea', j.golpe < 3 ? 4 : j.golpe < GOLPE_PREPARO ? 5 : ativo ? 6 : 7);
    } else if (j.lancando > 0) quadro('iara-pulso', j.lancando > 12 ? 1 : 2);
    else if (c.dash > 0) quadro('iara-pulo', 2);
    else if (c.cabo) quadro('iara-gancho', c.cabo.ang * c.lado < 0 ? 0 : 1);
    else if (!c.noChao && c.repicou && c.vy < -60) quadro('iara-repique', c.vy < -190 ? 0 : 1);
    else if (c.naEscada) {
      h.play('escada', true);
      if (this.subindo) h.anims.resume();
      else h.anims.pause();
    } else if (!c.noChao) quadro('iara-aerea', c.vy < -225 ? 0 : c.vy < -75 ? 1 : c.vy < 80 ? 2 : 3);
    else if (c.vx !== 0) h.play('corrida', true);
    else h.play('parada', true);
    h.setAlpha(j.invencivel > 0 && j.morta === 0 && j.passos % 8 < 4 ? 0.35 : 1);
    if (j.temAlternador) h.setTint(j.polaridade === 'R' ? 0xffc4c4 : 0xc4dcff);
    else h.clearTint();

    const fechadas = j.portasFechadas();
    for (const p of this.portas) p.setTexture(!fechadas && Math.abs(ox + c.x - p.x) < 48 ? 'porta-aberta' : 'porta-fechada');
    for (const s of this.saves) {
      if (Math.abs(ox + c.x - s.x) < 12 && Math.abs(oy + c.y - s.y) < 4) s.setTexture('save-on');
    }

    // plataformas de relógio: acesas, piscando antes de trocar, ou apagadas
    const fase = faseRelogio(j.relogio);
    const piscando = j.relogio % RELOGIO >= RELOGIO - AVISO_RELOGIO && j.relogio % 10 < 5;
    for (const p of this.polares) p.img.setAlpha(p.cor === j.polaridade ? 1 : 0.22);
    for (const r of this.relogios) {
      const letra = r.fase ? 'b' : 'a';
      const ligada = r.fase === fase;
      r.img.setTexture(`relogio-${letra}${!ligada ? '-off' : piscando ? '-aviso' : ''}`).setAlpha(ligada ? 1 : 0.35)
        .setDisplaySize(r.img.displayWidth, 11);
    }

    const alvo = j.temGancho && !c.cabo ? ganchoAoAlcance(j.sala, c) : null;
    for (const a of this.ganchos) {
      const aceso = [alvo, c.cabo].some((k) => k && ox + k.ax === a.x && oy + k.ay === a.y);
      a.setTexture(aceso ? 'gancho-aceso' : 'gancho');
    }

    const g = this.efeitos.clear();
    // riscos de vento (o ventilador não aparece: só o vento que ele sopra)
    for (const v of ventos(j.base)) {
      g.lineStyle(1, 0xbfe8ff, 0.45);
      for (let k = 0; k < 9; k++) {
        const x = v.x1 - 14 - ((j.passos * 2.2 + k * 47) % (v.x1 - v.x0 - 20));
        const y = v.y0 + 10 + ((k * 29) % (v.y1 - v.y0 - 16));
        g.lineBetween(ox + x, oy + y, ox + x + 11, oy + y);
      }
    }
    if (c.cabo) {
      g.lineStyle(2, 0x0b1020, 1).lineBetween(ox + c.cabo.ax, oy + c.cabo.ay, ox + c.x, oy + c.y - 24);
      g.lineStyle(1, 0xa9c4d6, 1).lineBetween(ox + c.cabo.ax, oy + c.cabo.ay, ox + c.x, oy + c.y - 24);
    }
    if (j.mirando) this.desenharMira(g);
    if (c.dash > 0) {
      // rastro do Impulso
      for (let k = 1; k <= 3; k++) {
        g.fillStyle(0x38e8ff, 0.32 - k * 0.08).fillRect(ox + c.x - c.lado * k * 9 - 5, oy + c.y - 26, 10, 24);
      }
    }
    this.desenharVento(g);
    this.desenharRaios(g);
    for (const p of j.pulsos) {
      g.fillStyle(0x38e8ff, 0.35).fillCircle(ox + p.x, oy + p.y, 6);
      g.fillStyle(0xe8ffff, 1).fillCircle(ox + p.x, oy + p.y, 2.5);
    }
    let bola = 0;
    for (const f of j.faiscas) {
      if (j.chefe?.tipo === 'firewall') {
        if (f.espera > 0) continue;
        const img = (this.bolas[bola] ??= this.add.image(0, 0, 'bola').setScale(0.5).setDepth(30));
        img.setVisible(true).setPosition(ox + f.x, oy + f.y - 5);
        bola++;
        continue;
      }
      if (f.espera > 0) {
        g.fillStyle(0xff9a2f, j.passos % 10 < 5 ? 0.9 : 0.4).fillCircle(ox + f.x, oy + f.y - 3, 3);
        continue;
      }
      // raio rasteiro em zigue-zague
      g.lineStyle(2, j.passos % 6 < 3 ? 0x9ff4ff : 0xe86bff, 1).beginPath().moveTo(ox + f.x - 8, oy + f.y - 1);
      for (let i = 1; i <= 4; i++) g.lineTo(ox + f.x - 8 + i * 4, oy + f.y - (i % 2 ? 7 : 1));
      g.strokePath();
    }

    for (const img of this.bolas.slice(bola)) img.setVisible(false);

    // o cubo de ajuda flutua e pulsa
    for (const a of this.ajudas) {
      const sobe = Math.sin(j.passos / 22) * 2.5;
      a.img.setY(a.y + sobe);
      a.brilho.setY(a.y + sobe).setAlpha(0.12 + 0.1 * (1 + Math.sin(j.passos / 11)));
    }
    for (const p of this.paineis) {
      if (j.antenas.has(p.chave)) p.img.setTint(0x9dffb0);
      else p.img.setTint(j.passos % 40 < 20 ? 0xff8a8a : 0xffffff);
    }
    this.desenharInimigos(j.inimigos);
    this.desenharChefe();
    const subida = this.subidaDoChefe();
    if (subida && this.chefe) this.chefe.y -= subida;
    this.desenharHud();
    const naFase4 = j.sala.id.startsWith('F4') && j.sala.id < 'F4-6';
    this.textoAntenas.setVisible(naFase4).setText(`ANTENAS ${j.antenas.size}/${ANTENAS}`);
  }

  private desenharInimigos(lista: Inimigo[]): void {
    for (const i of lista) {
      let s = this.inimigos.get(i.id);
      if (!s) {
        s = this.add.sprite(0, 0, FOLHA_INIMIGO[i.tipo]).setOrigin(0.5, 1).setScale(0.5).setDepth(18);
        if (i.tipo !== 'bobina' && i.tipo !== 'pararaios' && i.tipo !== 'eco' && i.tipo !== 'polarizado') s.play(i.tipo === 'pacotinho' ? 'pacote' : i.tipo);
        if (i.tipo === 'polarizado') s.play(i.cor === 'U' ? 'polarizado-u' : 'polarizado-r');
        if (i.tipo === 'pacotinho') s.setScale(0.34);
        this.inimigos.set(i.id, s);
      }
      // o rato foi desenhado olhando para a direita, como os outros
      s.setPosition(this.ox + i.x, this.oy + i.y + 1).setFlipX(i.lado < 0);
      if (i.tipo === 'bobina') this.desenharBobina(i, s);
      if (i.tipo === 'gaivota') this.desenharGaivota(i, s);
      if (i.tipo === 'eco') {
        // o Eco anda quando o caminho dela anda; pisca como sinal ruim
        if (i.andando) {
          if (s.anims.currentAnim?.key !== 'eco' || !s.anims.isPlaying) s.play('eco');
        } else s.anims.stop(), s.setTexture('eco-parado');
        s.setAlpha(this.jogo.passos % 14 < 2 ? 0.45 : 0.85);
      }
      if (i.tipo === 'polarizado') {
        s.setFlipX(false);
        // na cor errada ele fica opaco: dá para ver que não vai apanhar
        s.setAlpha(i.cor === this.jogo.polaridade ? 1 : 0.6);
      }
      if (i.tipo === 'pararaios') {
        const f = i.t % PARARAIOS.ciclo;
        s.setTexture(f >= PARARAIOS.marca - 30 && f < PARARAIOS.marca + RAIO.aviso ? 'pararaios-aviso' : 'pararaios-parado').setFlipX(false);
      }
      if (i.dor > 6) s.setTintFill(0xffffff);
      else s.clearTint();
    }
  }

  private desenharGaivota(i: Inimigo, s: Sprite): void {
    s.setRotation(0);
    if (i.fase === 'aviso') {
      s.anims.stop();
      s.setTexture('gaivota-aviso', Math.floor(i.t / 6) % 2);
    } else if (i.fase === 'mergulho') {
      s.anims.stop();
      // a arte mergulha para baixo e para a direita
      s.setTexture('gaivota-mergulho', Math.floor(i.t / 5) % 2).setFlipX((i.vx ?? 0) < 0);
    } else if (s.anims.currentAnim?.key !== 'gaivota' || !s.anims.isPlaying) s.play('gaivota');
  }

  private desenharGaviao(b: Chefe): void {
    this.chefe ??= this.add.sprite(0, 0, 'gaviao-voa').setOrigin(0.5, 1).setScale(0.5).setDepth(17);
    const s = this.chefe;
    const furioso = b.hp <= CHEFE_HP.gaviao / 2;
    s.setPosition(this.ox + b.x, this.oy + b.y + 1).setFlipX(b.lado < 0).clearTint();
    if (b.estado === 'morto') s.setTexture('gaviao-morto');
    else if (b.dor > 8) s.setTexture('gaviao-dano');
    else if (b.estado === 'aberto') s.setTexture('gaviao-pousado');
    else if (b.estado === 'aviso') s.setTexture('gaviao-aviso');
    else if (b.estado === 'salto') s.setTexture('gaviao-mergulho');
    else s.setTexture(furioso ? 'gaviao-furia' : 'gaviao-voa');
    if (b.estado === 'aberto' && b.t > 100 && this.jogo.passos % 8 < 4) s.setTint(0xffd0d0); // vai levantar voo
  }

  private desenharRuido(b: Chefe): void {
    this.chefe ??= this.add.sprite(0, 0, 'ruido-parado').setOrigin(0.5, 1).setScale(0.5).setDepth(17);
    const s = this.chefe;
    s.setPosition(this.ox + b.x, this.oy + b.y + 1).setFlipX(b.lado < 0).setAlpha(1);
    if (b.estado === 'morto') s.setTexture('ruido-morto').setAlpha(Math.max(0.2, 1 - b.t / 160));
    else if (b.dor > 8) s.setTexture('ruido-dano');
    else if (b.estado === 'toca') s.setTexture('ruido-furia').setAlpha(this.jogo.passos % 10 < 5 ? 0.7 : 1);
    else if (b.estado === 'aberto') s.setTexture('ruido-aberto');
    else if (b.estado === 'aviso') s.setTexture('ruido-aviso');
    else if (b.estado === 'salto') s.setTexture('ruido-ataque');
    else if (b.estado === 'pouso') s.setTexture('ruido-move');
    else s.setTexture('ruido-parado');
  }

  private desenharBobina(i: Inimigo, s: Sprite): void {
    const f = i.t % BOBINA.ciclo;
    if (f >= BOBINA.aviso) s.setTexture('bobina-aviso', Math.floor(f / 6) % 2);
    else s.setTexture('bobina-parada', Math.floor(f / 20) % 2);
    const caixa = this.jogo.caixaArco(i);
    let arco = this.arcos.get(i.id);
    if (!caixa) {
      arco?.setVisible(false);
      return;
    }
    if (!arco) {
      arco = this.add.image(0, 0, 'arco').setScale(0.5).setDepth(19);
      this.arcos.set(i.id, arco);
    }
    arco.setVisible(true).setFlipX(i.lado > 0).setPosition(this.ox + (caixa.x0 + caixa.x1) / 2, this.oy + (caixa.y0 + caixa.y1) / 2);
  }

  private desenharMatriarca(b: Chefe): void {
    this.chefe ??= this.add.sprite(0, 0, 'matriarca-parada').setOrigin(0.5, 1).setScale(0.5).setDepth(17);
    const s = this.chefe;
    s.setPosition(this.ox + b.x, this.oy + b.y + 2).setFlipX(b.lado < 0).setVisible(b.estado === 'aberto' || b.estado === 'morto');
    if (b.estado === 'morto') s.setTexture('matriarca-morta');
    else if (b.dor > 0) s.setTexture('matriarca-dano');
    else if (b.t > 50 && b.t < 84) s.setTexture('matriarca-ataque');
    else if (b.hp <= CHEFE_HP.matriarca / 2) s.setTexture('matriarca-furia');
    else s.setTexture('matriarca-parada', Math.floor(Math.max(0, b.t) / 18) % 2);
    if (b.estado === 'aviso') {
      // poeira avisa por onde ela vai sair
      const g = this.efeitos;
      for (let k = 0; k < 7; k++) {
        const sobe = (b.t * 1.4 + k * 11) % 20;
        g.fillStyle(0x9aa7b8, 1 - sobe / 22).fillCircle(this.ox + b.x - 18 + k * 6, this.oy + b.y - sobe, 2.5);
      }
    }
  }

  private desenharMuro(b: Chefe): void {
    // dois blocos empilhados; a frente do muro é a borda direita
    this.chefe ??= this.add.sprite(0, 0, 'muro').setOrigin(1, 1).setScale(0.5).setDepth(17);
    const s = this.chefe;
    if (b.estado === 'morto') {
      s.setTexture('muro-furia').setAlpha(Math.max(0, 1 - b.t / 40));
      this.nucleo?.setTint(0x3a3f4d);
      this.nucleoBrilho?.setAlpha(0);
      return;
    }
    const furioso = b.hp <= CHEFE_HP.firewall / 2;
    const textura = furioso ? 'muro-furia' : 'muro';
    s.setTexture(textura).setPosition(this.ox + b.x, this.oy + b.y);
    const g = this.efeitos;
    // o resto do muro: cópias para cima e para fora da sala
    g.fillStyle(0x1a1526, 0.96).fillRect(this.ox, this.oy + T, Math.max(0, b.x - s.displayWidth + 4), b.y - T);
    if (b.estado === 'aviso') g.fillStyle(0xff8a2a, 0.35 + 0.3 * Math.sin(b.t / 3)).fillRect(this.ox + b.x - 4, this.oy + T, 5, b.y - T);
    if (b.dor > 8) {
      this.nucleo?.setTintFill(0xffffff);
      this.nucleoBrilho?.setAlpha(0);
    } else {
      // núcleo vivo: pulsa devagar entre um tom mais escuro e um mais claro (ciclo de cerca de 2,4 s)
      const pulso = (1 + Math.sin(this.time.now / 380)) / 2;
      const v = Math.round(0x8c + (0xff - 0x8c) * pulso);
      this.nucleo?.setTint((v << 16) | (v << 8) | v);
      this.nucleoBrilho?.setAlpha(0.5 * pulso);
    }
    // segunda fileira de blocos
    if (!this.muroDeCima) this.muroDeCima = this.add.sprite(0, 0, textura).setOrigin(1, 1).setScale(0.5).setDepth(17);
    this.muroDeCima.setTexture(textura).setPosition(this.ox + b.x, this.oy + b.y - s.displayHeight).setVisible(b.x > MURO.inicio);
  }

  private desenharChefe(): void {
    const b = this.jogo.chefe;
    if (!b) return;
    if (b.tipo === 'matriarca') {
      this.desenharMatriarca(b);
      return;
    }
    if (b.tipo === 'ruido') {
      this.desenharRuido(b);
      return;
    }
    if (b.tipo === 'gaviao') {
      this.desenharGaviao(b);
      return;
    }
    if (b.tipo === 'firewall') {
      this.desenharMuro(b);
      if (b.estado === 'morto') this.muroDeCima?.setAlpha(Math.max(0, 1 - b.t / 40));
      return;
    }
    this.chefe ??= this.add.sprite(0, 0, 'chefe-parado').setOrigin(0.5, 1).setScale(0.5).setDepth(17);
    const s = this.chefe;
    const furioso = b.hp <= CHEFE_HP.transformador / 2;
    s.setPosition(this.ox + b.x, this.oy + b.y + 1).setFlipX(b.lado < 0);
    if (b.estado === 'morto') s.setTexture('chefe-morto');
    else if (b.estado === 'aberto') s.setTexture('chefe-aberto');
    else if (b.estado === 'aviso') s.setTexture(furioso ? 'chefe-furia' : 'chefe-aviso', 0);
    else if (b.estado === 'salto') {
      if (b.t < 30) s.setTexture('chefe-salto', b.t < 15 ? 0 : 1);
      else s.setTexture('chefe-caindo');
    } else s.setTexture('chefe-parado');
    if (b.dor > 8) s.setTintFill(0xffffff);
    else if (furioso && b.estado !== 'morto') s.setTint(0xff9be8);
    else s.clearTint();
  }

  /** Vento da sala: só os riscos atravessando a sala enquanto a rajada sopra (sem bandeirolas no teto). */
  private desenharVento(g: Phaser.GameObjects.Graphics): void {
    const j = this.jogo;
    const s = j.base;
    if (!s.vento) return;
    const v = ventoAgora(s, j.relogio, j.ventoChefe);
    const { ox, oy } = this;
    if (!v.lado) return;
    // riscos de vento atravessando a sala
    for (let k = 0; k < 10; k++) {
      const largura = s.width * T;
      const anda = (j.passos * (3 + v.forca) + k * 97) % (largura + 40);
      const x = v.lado > 0 ? anda - 20 : largura - anda + 20;
      const y = 2 * T + ((k * 53) % ((s.height - 3) * T));
      g.lineStyle(1, 0xcfe8ff, 0.35).lineBetween(ox + x, oy + y, ox + x - v.lado * (10 + v.forca * 3), oy + y);
    }
  }

  /** Raios: no aviso a coluna pisca e o chão fica marcado; na descarga, o raio cai inteiro. */
  private desenharRaios(g: Phaser.GameObjects.Graphics): void {
    const j = this.jogo;
    const { ox, oy } = this;
    let n = 0;
    for (const r of j.raios) {
      if (r.t < RAIO.aviso) {
        const a = j.passos % 8 < 4 ? 0.55 : 0.25;
        for (let y = r.y0; y < r.y1; y += 8) g.lineStyle(1, 0xbfe9ff, a).lineBetween(ox + r.x, oy + y, ox + r.x, oy + Math.min(r.y1, y + 4));
        g.fillStyle(0xffe14a, a + 0.3).fillTriangle(ox + r.x - 6, oy + r.y1, ox + r.x + 6, oy + r.y1, ox + r.x, oy + r.y1 - 6);
        continue;
      }
      const img = (this.raiosImg[n] ??= this.add.image(0, 0, 'raio').setOrigin(0.5, 0).setDepth(29).setBlendMode(Phaser.BlendModes.ADD));
      img.setVisible(true).setPosition(ox + r.x, oy + r.y0).setDisplaySize(22, r.y1 - r.y0).setFlipX(j.passos % 6 < 3);
      g.fillStyle(0xffffff, 0.25).fillRect(ox + r.x - 9, oy + r.y0, 18, r.y1 - r.y0);
      n++;
    }
    for (const img of this.raiosImg.slice(n)) img.setVisible(false);
  }

  /** Linha vermelha tracejada da mão da heroína até o alvo, com um quadrado em volta dele. */
  private desenharMira(g: Phaser.GameObjects.Graphics): void {
    const j = this.jogo;
    const alvo = j.alvoAtual();
    const { ox, oy } = this;
    const boca = j.bocaDoPulso();
    if (!alvo) {
      // ninguém na sala: o disparo vai reto para a frente
      g.lineStyle(1, 0xff3048, 0.5).lineBetween(ox + boca.x, oy + boca.y, ox + boca.x + j.corpo.lado * 24, oy + boca.y);
      return;
    }
    const dx = alvo.x - boca.x;
    const dy = alvo.y - boca.y;
    const d = Math.hypot(dx, dy) || 1;
    const passo = 6;
    const anda = (j.passos * 0.5) % (passo * 2); // tracejado correndo na direção do alvo
    g.lineStyle(1.5, 0xff3048, 0.95);
    for (let a = anda - passo * 2; a < d; a += passo * 2) {
      const a0 = Math.max(0, a);
      const a1 = Math.min(d, a + passo);
      if (a1 <= a0) continue;
      g.lineBetween(ox + boca.x + (dx * a0) / d, oy + boca.y + (dy * a0) / d, ox + boca.x + (dx * a1) / d, oy + boca.y + (dy * a1) / d);
    }
    const r = 9 + Math.sin(j.passos / 6);
    g.lineStyle(1.5, 0xff3048, 1).strokeRect(ox + alvo.x - r, oy + alvo.y - r, r * 2, r * 2);
  }

  private desenharHud(): void {
    const j = this.jogo;
    const energia = j.temPulso || j.energia > 0;
    const g = this.hud.clear();
    // embaixo da vida e da energia, a barra de recarga da onda de choque (7 s)
    const yOnda = energia ? 20 : 13;
    const largura = 8 + Math.max(j.hpMax, ENERGIA_MAX) * 8;
    g.fillStyle(0x04070f, 0.65).fillRect(2, 2, largura, yOnda + 4);
    for (let i = 0; i < j.hpMax; i++) g.fillStyle(i < j.hp ? 0xff4d5e : 0x3a2430, 1).fillRect(6 + i * 8, 4, 6, 7);
    if (energia) {
      // a barra tem sempre a mesma largura: com a energia dobrada (fragmento), cada ponto ocupa metade
      const passo = (ENERGIA_MAX * 8) / j.energiaMax;
      for (let i = 0; i < j.energiaMax; i++) g.fillStyle(i < j.energia ? 0x38e8ff : 0x16303c, 1).fillRect(6 + i * passo, 13, passo - 2, 5);
    }
    const cheia = j.cargaOnda >= ONDA.recarga;
    const total = ENERGIA_MAX * 8 - 2;
    g.fillStyle(0x2a2408, 1).fillRect(6, yOnda, total, 3);
    // barra amarela de habilidade: cheia, pisca clara (a onda está disponível); recarregando, mais escura
    g.fillStyle(cheia ? (j.passos % 30 < 15 ? COR_HABILIDADE : 0xfff08a) : 0xb08a1c, 1)
      .fillRect(6, yOnda, Math.round((total * j.cargaOnda) / ONDA.recarga), 3);
    if (j.temAlternador) {
      const x = 10 + Math.max(j.hpMax, ENERGIA_MAX) * 8;
      g.fillStyle(0x04070f, 0.65).fillRect(x - 2, 2, 14, 18);
      g.fillStyle(j.polaridade === 'R' ? 0xff4d5e : 0x4da6ff, 1).fillRect(x, 4, 10, 14);
    }
    const b = j.chefe;
    if (b && b.estado !== 'morto') {
      g.fillStyle(0x04070f, 0.7).fillRect(138, 12, 204, 9);
      g.fillStyle(0xb946ff, 1).fillRect(140, 14, (200 * b.hp) / CHEFE_HP[b.tipo], 5);
    }
    if (this.time.now > this.avisoAte) this.aviso.setVisible(false);
  }
}
