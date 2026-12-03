import { MinasNativa } from '../minasNativa';
import { ResendeNativa } from '../resendeNativa';
import { extensaoDaCorrida, paisagemEmCamadas } from '../theme';
import Phaser from 'phaser';
import type { HubBridge } from '@flix/game-sdk';
import { RunnerAudio } from '../audio';
import { criarBotaoMusica, ESPACO_MUSICA } from '../botaoMusica';
import { apoiarDerrota } from '../pisoDerrota';
import { CenarioPanoramico, DetalhesDaRota, arquivoPanoramico, estadoPanoramico } from '../orla';
import { PreparacaoDeVideos, type EntradaDaPartida } from '../preparacaoDeVideos';
import { versionarFila } from '../recursosVersionados';
import { CenarioEmVideo, arquivoPercurso, arquivoPortal, temFilme } from '../cenarioEmVideo';
import { ImagemDecodificada } from '../imagemDecodificada';
import { Rota } from '../rota';
import { ARO_ARENA, criarPortalVitoria, MARGEM_PORTAL_VITORIA } from '../portalVitoria';
import { abrirPainelMelhoria } from '../painelMelhoria';
import { ajustarCamera } from '../camera';
import { registrarChefeVencido } from '../chefesVencidos';
import { acessarCarteira, criarCarteira, type Carteira } from '../economia';
import { MoedasNaPista } from '../moedasNaPista';
import { abrirGuia } from '../guia';
import { DueloChefe } from '../chefe';
import { posicaoJulyaNaArena } from '../progressaoChefes';
import { desenharPlacaArcade, hudText, telaFimDeJogo } from '@flix/game-kit/src/phaserHud';
import {
  criarMelhorias, melhorarItem, danoSoco, cargaJet, cargaEnergia, cargaArma, FIRE_COOLDOWN, JETPACK_WARN_MS, SHOT_R, SHOT_SPEED, VIRUS_HIT_R, VIRUS_LOW, VIRUS_R, WAVE_HIT_R,
  addKill, distanceM, custoDeContinuar, scoreOf, circleHitsBox, circlesOverlap, createPlayer, createRun, giveEnergy, giveGun, giveJetpack, hitbox, multiplier, mulberry32, useShot,
  nextPickupGap, nextPickupHeight, nextVirusGap, nextVirusHeight, virusDensityAt, onGround, pickPickupKind, speedAt, stepPlayer, tickRun,
  encontrosDaFase, integrantesDoGrupo, VIRUS_EXTRA_SPEED, ACELERACAO_MANUAL, type Controls, type Melhoria, type PickupKind,
} from '../logic';
import {
  BRIDGE, TERRESTRES, AEREOS, ENEMY_SCALE, FONT, GAME_H, GAME_W, GROUND_Y, MARGEM_X, PLAYER_X, PORTAL, SCENE_REPEAT, SCENE_W, SKY_H, SKY_SCROLL, SPRITE_ANCHOR, START_OFFSET, SPRITE_SCALE,
} from '../theme';

// Portal na troca de estado: quando o centro do portal chega aqui, a animação da Julia entrando começa exatamente
// onde a personagem está (PLAYER_X). Metade das medidas da folha: a arte é desenhada em 2x.
const PORTAL_GATILHO = PLAYER_X + (PORTAL.entrada.portalX - PORTAL.entrada.juliaX) / 2;
// Na saída, o portal fica à esquerda e a Julia termina a animação em PLAYER_X.
const PORTAL_SAIDA_X = PLAYER_X - 190;
const GESTOS_TCHAU = [0, 1, 2, 3, 4, 3, 4, 3] as const;
const POUSO_SAIDA = .56; // fração da travessia em que as mãos tocam o chão, já fora do aro
const PORTAL_CHAO = 4; // a base do portal um pouco abaixo da linha dos pés, como a sombra
const PORTAL_SEM_INIMIGOS = 340; // sem inimigos nem bônus novos atrás do portal: só para quando ele está a menos disto da borda direita

const QUADRO_DANO_S = .11;
const QUADROS_DANO = 5;
const DURACAO_DANO = QUADROS_DANO * QUADRO_DANO_S;
const STRIDE_PX = 24.5; // distância percorrida a cada troca de quadro da corrida (4 quadros)
// Botão ATIRAR (toque): próprio, no canto inferior direito, só aparece com munição. Pular e abaixar são por gesto (arrastar).
// dependem da largura do mundo (GAME_W), que pode mudar entre partidas (tela cheia no computador): recalculadas no create()
let FIRE_BTN = { x: 0, y: GAME_H - 64, w: 140, h: 76 };
const ARRASTO = 16; // quanto o dedo precisa andar (unidades do jogo) para valer como "arrastar para cima/baixo"
const SLIDE_STEP = 0.06; // segundos por quadro ao entrar no deslize
const GETUP_S = 0.14; // tempo do quadro de levantar ao soltar o botão de abaixar
const PICKUP_R = 32; // raio de colisão dos bônus
const TOWER_H = 520; // altura da torre 5G na tela (o jogo tem 540); a base fica na borda inferior
const WAVE_INTERVAL = 0.11; // segundos entre ondas de wifi com o jetpack subindo

/**
 * Três planos: o fundo (cidades e ponte, profundidade 0 a 2), o meio (personagem, bônus, vírus e tiros, 5 a 11) e a frente
 * (torre 5G, 12): a personagem passa por trás da torre. A interface fica acima de tudo (50 em diante).
 */
const DEPTH = { city: 0, bridge: 2, shadow: 5, item: 8, virus: 9, player: 10, shot: 11, tower: 12, hud: 50, over: 90 } as const;

interface Wave {
  img: Phaser.GameObjects.Image;
  age: number;
  life: number;
  vx: number;
  vy: number;
  s0: number;
  s1: number;
}
interface Pickup { kind: PickupKind; x: number; h: number; img: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image }
/** Inimigo (o nome interno continua "vírus": a regra é a mesma; só o desenho mudou). `chao`: anda no chão, sem flutuar. */
interface Virus { x: number; h: number; phase: number; img: Phaser.GameObjects.Sprite; sombra: Phaser.GameObjects.Ellipse; chao: boolean; pisar: number }
/**
 * Quanto cada inimigo de chão desce no desenho para as patas pisarem na linha do chão, em cima da sombra (medido na
 * arte: o Pacote Corrompido tem mais espaço vazio embaixo). A colisão continua no mesmo lugar.
 */
const PISAR: Record<string, number> = { en_rompe_fibra: 8, en_pacote_corrompido: 12 };
interface Shot { x: number; y: number; img: Phaser.GameObjects.Image }

const PICKUP_LOOK: Record<PickupKind, { tex: string; scale: number; glow: number; toast: string }> = {
  router: { tex: 'jetpack', scale: 0.50, glow: 0x66b8ff, toast: 'WI-FI JETPACK!' },
  energy: { tex: 'bateria', scale: 0.42, glow: 0x66ff99, toast: 'ENERGIA! DISTÂNCIA x3' },
  gun: { tex: 'arma', scale: 0.55, glow: 0x66ddff, toast: 'ARMA WI-FI! 8 TIROS (ESPAÇO)' },
};

type BarId = 'jet' | 'energy' | 'gun';
// Barras dos bônus (topo, no centro), na ordem em que aparecem: ícone = arte do próprio bônus, barra em gomos e texto.
const BARS: Array<{ id: BarId; nome: string; tex: string; color: number }> = [
  { id: 'energy', nome: 'DISTÂNCIA x3', tex: 'bateria', color: 0x2fd4a0 },
  { id: 'gun', nome: 'ARMA WI-FI', tex: 'arma', color: 0x35d0ff },
  { id: 'jet', nome: 'WI-FI JETPACK', tex: 'jetpack', color: 0xffc83a },
];
const GOMOS = 10;
let BAR_X = 0; // começo da barra (o ícone fica à esquerda, o texto à direita)
const GOMO_W = 11;
const GOMO_GAP = 3;
const BAR_W = GOMOS * GOMO_W + (GOMOS - 1) * GOMO_GAP;
const LARGURA_PLACAR_DIREITO = 202 + ESPACO_MUSICA;
const LINHA_Y = 24; // centro da primeira linha de barras
const LINHA_H = 26;

/** Corrida lateral infinita (G01): correr, saltar, abaixar, pegar bônus (jetpack, energia x3, arma de wifi) e fugir ou abater vírus. */
export class PlayScene extends Phaser.Scene {
  private bridge!: HubBridge;
  private audio!: RunnerAudio;
  private duelo?: DueloChefe;
  private portais = 0;
  private chefes = 0;
  private jetReservado = 0;
  private protecaoRestante = 0;
  private reacaoRestante = 0;
  private mascaraDano?: Phaser.GameObjects.Image;
  private quadroMascara?: Phaser.Textures.Frame;
  private coracoes: Phaser.GameObjects.Image[] = [];
  private contadorVidas!: Phaser.GameObjects.BitmapText;
  private hudDano!: Phaser.GameObjects.BitmapText;
  private toqueSoco = false;
  private runId = '';
  private state: 'playing' | 'portal' | 'dead' | 'vitoria' | 'melhoria' = 'playing';
  private melhorias = criarMelhorias();
  private portalPremio?: Phaser.GameObjects.Container;
  private painelMelhoria?: Phaser.GameObjects.Container;
  /** Portal vindo pela direita (fim do estado) e o que fica para trás depois da saída. */
  private ladoPortal: 'inicio' | 'fim' = 'fim';
  private portalVindo: Phaser.GameObjects.Sprite | null = null;
  private portalIndo: Phaser.GameObjects.Sprite | Phaser.GameObjects.Container | null = null;
  private overShown = false;
  private resultadoEnviado = false;
  private continuou = false;

  /** Cenário em 3 posições que se revezam (cidade, torre 5G na emenda e ponte); `bgX` é a distância total percorrida. */
  private cities: Phaser.GameObjects.Image[] = [];
  private towers: Phaser.GameObjects.Image[] = [];
  private bridges: Phaser.GameObjects.Image[] = [];
  private rota!: Rota;
  private detalhesDaRota!: DetalhesDaRota;
  private videosDaRota!: PreparacaoDeVideos;
  private etapaPlanejada = -1;
  private acelerouNaFase = false;
  private proximoPercurso?: { etapa: number; arquivo: string };
  private bgX = 0;
  private rotaDaUltimaPartidaPerdida?: Rota;
  private acelerar = false;
  private dedoAcelerador?: Phaser.Input.Pointer;
  private botaoAcelerar?: Phaser.GameObjects.Container;

  private readonly soltarAcelerador = () => {
    this.acelerar = false;
    this.dedoAcelerador = undefined;
    this.botaoAcelerar?.setVisible(false);
  };
  private resendePreparada?: ResendeNativa;
  private orla: CenarioPanoramico | CenarioEmVideo | MinasNativa | ResendeNativa | null = null;
  private entradaAposChefe?: CenarioPanoramico | CenarioEmVideo | MinasNativa | ResendeNativa;

  private player = createPlayer();
  private run = createRun();
  private sprite!: Phaser.GameObjects.Image;
  private skies: Phaser.GameObjects.Image[] = [];
  private shadow!: Phaser.GameObjects.Ellipse;

  private rng = mulberry32(Date.now() & 0xffff);
  private pickups: Pickup[] = [];
  private viruses: Virus[] = [];
  private shots: Shot[] = [];
  private nextPickupIn = 0;
  private nextVirusIn = 0;
  private encontros: ReturnType<typeof encontrosDaFase> = [];
  private dicasCorrida: Phaser.GameObjects.BitmapText[] = [];
  private fireTimer = 0;
  private wasAir = false;
  private landT = 0; // agachada de aterrissagem do salto com arma
  private slideT = 0; // tempo deslizando (0 = de pé)
  private getupT = 0; // levantando depois do deslize
  private helpOpen = false;
  private letreiro!: Phaser.GameObjects.Image;
  private animacaoLetreiro?: Phaser.Tweens.TweenChain;
  private helpPanel?: Phaser.GameObjects.Container;
  private firePressed = false;
  private fireBtn!: Phaser.GameObjects.Container;

  private waves: Wave[] = [];
  private wavePool: Phaser.GameObjects.Image[] = [];
  private waveTimer = 0;

  private seconds = 0;
  private stride = 0;
  private animT = 0;
  private jumpBuffer = 0;

  private keys!: Record<'space' | 'up' | 'w' | 'down' | 's' | 'enter' | 'd' | 'right', Phaser.Input.Keyboard.Key>;
  private readonly teclasDoQuadro = new Set<Phaser.Input.Keyboard.Key>();
  private agachouNoToque = false;
  private jumpPointers = new Set<number>();
  private duckPointers = new Set<number>();
  /** Dedos na tela (fora do botão de tiro): ponto de referência do arrasto e o gesto atual. */
  private gestos = new Map<number, { ref: number; modo: 'cima' | 'baixo' | null }>();

  private carteira: Carteira = criarCarteira();
  private moedasNaPista!: MoedasNaPista;
  private moedasDaCorrida = 0;
  private hudMoedas!: Phaser.GameObjects.BitmapText;
  private hudScore!: Phaser.GameObjects.BitmapText;
  private hudMult!: Phaser.GameObjects.BitmapText;
  private hudDist!: Phaser.GameObjects.BitmapText;
  private hudKills!: Phaser.GameObjects.BitmapText;
  private bars: Array<{ id: BarId; icon: Phaser.GameObjects.Image; g: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.BitmapText; desenho: string }> = [];
  private toast!: Phaser.GameObjects.BitmapText;

  constructor() {
    super('Play');
  }

  create(entrada?: EntradaDaPartida): void {
    versionarFila(this.load);
    FIRE_BTN = { ...FIRE_BTN, x: GAME_W - MARGEM_X - 66 };
    // Reserva espaço para o texto de munição e o ícone de ouro em telas estreitas.
    const limiteDaBarra = GAME_W - MARGEM_X - LARGURA_PLACAR_DIREITO - BAR_W - 186;
    BAR_X = Math.min(GAME_W / 2 - 84, limiteDaBarra);
    this.bridge = this.registry.get('bridge') as HubBridge;
    this.state = 'playing';
    this.audio = new RunnerAudio(this);
    this.portalVindo = this.portalIndo = null;
    this.orla = null;
    this.resendePreparada = undefined;
    this.entradaAposChefe = undefined;
    this.helpOpen = false;
    this.overShown = false;
    this.resultadoEnviado = false;
    this.continuou = false;
    this.player = createPlayer();
    this.run = createRun();
    this.portais = this.chefes = this.jetReservado = 0;
    this.reacaoRestante = this.protecaoRestante = 0;
    this.melhorias = criarMelhorias();
    this.carteira = this.registry.get('carteira') ?? criarCarteira();
    this.run.gunAmmo = this.carteira.niveis.municao * 2;
    this.melhorias.vida += this.carteira.niveis.vida;
    this.melhorias.router = this.carteira.niveis.jet;
    this.moedasNaPista = new MoedasNaPista(this, this.carteira.niveis.ima);
    this.moedasDaCorrida = 0;
    this.portalPremio = this.painelMelhoria = undefined;
    this.duelo = undefined;
    this.toqueSoco = this.firePressed = false;
    this.seconds = this.stride = this.animT = this.jumpBuffer = this.waveTimer = this.fireTimer = 0;
    this.rota = this.rotaDaUltimaPartidaPerdida ?? new Rota();
    this.soltarAcelerador();
    this.bgX = START_OFFSET;
    this.waves = [];
    this.wavePool = [];
    this.pickups = [];
    this.viruses = [];
    this.shots = [];
    this.gestos.clear();
    this.jumpPointers.clear();
    this.duckPointers.clear();
    this.nextPickupIn = 500; // o primeiro bônus aparece cedo
    this.nextVirusIn = 900;
    this.encontros = encontrosDaFase(this.bgX, this.fimDoPercurso(), this.rng, this.chefes);

    this.cities = [];
    this.towers = [];
    this.bridges = [];
    this.skies = [];
    this.detalhesDaRota = new DetalhesDaRota(this);
    this.videosDaRota = new PreparacaoDeVideos(this, entrada);
    this.etapaPlanejada = -1;
    this.acelerouNaFase = false;
    this.proximoPercurso = undefined;
    this.positionScenery();
    this.buildPlayer();
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.pintarProtecao, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.pintarProtecao, this);
      this.mascaraDano = undefined;
      this.quadroMascara = undefined;
      if (this.textures.exists('silhueta_dano')) this.textures.remove('silhueta_dano');
    });
    this.buildHud();
    this.updateHud();
    this.letreiro = this.add.image(GAME_W / 2, 145, 'letreiro_' + this.rota.cenario(0).letreiro)
      .setDepth(DEPTH.hud - 1).setVisible(false);
    this.animacaoLetreiro = undefined;
    this.helpPanel = undefined;
    this.bindInput();

    const onRestart = () => {
      this.enviarResultadoFinal();
      this.scene.restart();
    };
    window.addEventListener('pagehide', this.enviarResultadoFinal);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('pagehide', this.enviarResultadoFinal));
    this.game.events.on('hub-restart', onRestart);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off('hub-restart', onRestart));

    this.runId = this.bridge.newRunId();
    this.bridge.sendStarted(this.runId);
  }

  // ---- montagem ---------------------------------------------------------------------------------------------------

  /**
   * Cenário infinito: a lista `SCENES` com cada cenário repetido `SCENE_REPEAT` vezes e uma torre 5G sobre cada emenda, que esconde o
   * corte entre as imagens (sem fade). Só três posições existem; elas trocam de imagem conforme o cenário rola.
   */
  private criarCamadasEstaticas(key: string): void {
    this.skies = [0, 1].map(() => this.add.image(0, 0, key + '_ceu')
      .setOrigin(0, 0).setDepth(DEPTH.city - 1).setDisplaySize(SCENE_W, SKY_H));
    this.cities = [];
    this.towers = [];
    this.bridges = [];
    for (let i = 0; i < 3; i++) {
      this.cities.push(this.add.image(0, 0, key).setOrigin(0, 0).setDepth(DEPTH.city));
      // a torre é o plano da frente: a personagem passa por trás dela
      const t = this.add.image(0, GAME_H, 'torre').setOrigin(0.5, 1).setDepth(DEPTH.tower);
      t.setScale(TOWER_H / t.height);
      this.towers.push(t);
      // cenário com rio: a ponte fica por cima da água, com o piso na linha do chão, e a personagem corre sobre ela
      this.bridges.push(this.add.image(0, GROUND_Y - BRIDGE.deckTop, 'ponte').setOrigin(0, 0).setDepth(DEPTH.bridge));
    }
  }

  private buildPlayer(): void {
    this.shadow = this.add.ellipse(PLAYER_X, GROUND_Y + 2, 56, 10, 0x000000, 0.32).setDepth(DEPTH.shadow);
    this.sprite = this.add.image(PLAYER_X, GROUND_Y, 'pl_run_0').setOrigin(SPRITE_ANCHOR.run_0, 1).setScale(SPRITE_SCALE).setDepth(DEPTH.player);

  }

  private buildHud(): void {
    // Placar de fliperama: fonte pixel branca com contorno escuro, direto sobre o cenário (sem caixa)
    // px: 1 pixel da letra = px unidades do jogo (a câmera amplia 2x; px × 2 inteiro mantém a letra nítida)
    hudText(this, MARGEM_X, 6, 'PONTOS', 2).setDepth(DEPTH.hud);
    this.hudScore = hudText(this, MARGEM_X - 2, 22, '0000', 3.5).setDepth(DEPTH.hud);
    this.hudDist = hudText(this, MARGEM_X, 60, '0 m', 2).setDepth(DEPTH.hud);
    this.coracoes = Array.from({ length: 3 }, (_, i) => {
      const coracao = this.add.image(MARGEM_X + i * 22, 86, 'vida').setOrigin(0).setDepth(DEPTH.hud);
      return coracao.setScale(20 / coracao.width);
    });
    this.contadorVidas = hudText(this, MARGEM_X + 23, 83, '', 2).setDepth(DEPTH.hud).setVisible(false);
    this.hudDano = hudText(this, MARGEM_X, 111, '', 2).setTint(0xffc588).setDepth(DEPTH.hud);
    this.hudMult = hudText(this, 0, 28, 'x3', 2).setTint(0x5cff9a).setDepth(DEPTH.hud).setVisible(false);
    const abatesX = GAME_W - MARGEM_X - ESPACO_MUSICA;
    hudText(this, abatesX, 6, 'ABATES', 2).setOrigin(1, 0).setDepth(DEPTH.hud);
    this.hudKills = hudText(this, abatesX + 2, 22, '0', 3.5).setOrigin(1, 0).setDepth(DEPTH.hud);

    const ouroX = GAME_W - MARGEM_X - LARGURA_PLACAR_DIREITO;
    this.add.image(ouroX, 31, 'moeda').setOrigin(0, .5).setDisplaySize(42, 42).setDepth(DEPTH.hud);
    hudText(this, ouroX + 46, 6, 'OURO', 2).setDepth(DEPTH.hud);
    this.hudMoedas = hudText(this, ouroX + 44, 22, '0', 3.5).setDepth(DEPTH.hud);
    criarBotaoMusica(this, 28, DEPTH.hud);

    // uma linha por bônus ativo, empilhadas no topo, no centro: [ícone] [gomos] [texto]
    this.bars = BARS.map((b) => {
      const icon = this.add.image(BAR_X - 18, 0, b.tex).setDepth(DEPTH.hud).setVisible(false);
      icon.setScale(24 / Math.max(icon.width, icon.height));
      return {
        id: b.id,
        icon,
        g: this.add.graphics().setDepth(DEPTH.hud).setVisible(false),
        label: hudText(this, BAR_X + BAR_W + 12, 0, '', 2.5).setOrigin(0, 0.5).setDepth(DEPTH.hud).setVisible(false),
        desenho: '',
      };
    });

    // nome do bônus que acabou de pegar, logo abaixo das barras (some sozinho)
    this.toast = hudText(this, GAME_W / 2, 0, '', 2).setOrigin(0.5).setDepth(DEPTH.hud + 10).setAlpha(0);

    // controles sempre à vista, nos cantos de baixo
    const toque = this.sys.game.device.input.touch;
    this.dicasCorrida = [];
    if (toque) {
      const placa = this.add.graphics();
      desenharPlacaArcade(placa, 160, 74, 2.5, true, -37);
      const rotulo = hudText(this, 0, 0, 'ACELERAR', 2.5).setOrigin(.5);
      this.botaoAcelerar = this.add.container(MARGEM_X + 80, GAME_H - 102, [placa, rotulo]).setSize(160, 74)
        .setDepth(DEPTH.hud).setVisible(false);
      this.dicasCorrida.push(hudText(this, MARGEM_X, GAME_H - 38, 'ARRASTE PARA CIMA: PULAR', 1.7).setOrigin(0, .5).setDepth(DEPTH.hud));
      this.dicasCorrida.push(hudText(this, MARGEM_X, GAME_H - 17, 'PARA BAIXO: ABAIXAR', 1.7).setOrigin(0, .5).setDepth(DEPTH.hud));
    } else {
      this.dicasCorrida.push(hudText(this, MARGEM_X, GAME_H - 20, 'W / ▲  PULAR     S / ▼  ABAIXAR', 1.8).setOrigin(0, .5).setDepth(DEPTH.hud));
      this.dicasCorrida.push(hudText(this, GAME_W - MARGEM_X, GAME_H - 20, 'SEGURE D PARA ACELERAR', 1.8).setOrigin(1, .5).setDepth(DEPTH.hud));
    }
    // botão ATIRAR enquanto houver munição: no toque é um botão próprio; no teclado, a dica do espaço
    const fb = this.add.graphics();
    if (toque) {
      const { w, h } = FIRE_BTN;
      desenharPlacaArcade(fb, w, h, 2.5, true, -h / 2);
    }
    const ft = toque ? hudText(this, 0, -2, 'ATIRAR', 2.5).setOrigin(0.5) : hudText(this, 66, 0, 'ESPAÇO: ATIRAR', 2).setOrigin(1, 0.5) // termina na margem direita;
    this.fireBtn = this.add.container(FIRE_BTN.x, toque ? FIRE_BTN.y : GAME_H - 48, [fb, ft]).setDepth(DEPTH.hud).setVisible(false);
  }

  /** Posição do dedo/mouse no mundo do jogo (960x540), descontando o zoom da câmera. */
  private noMundo(p: Phaser.Input.Pointer): Phaser.Math.Vector2 {
    return this.cameras.main.getWorldPoint(p.x, p.y);
  }

  private anunciarCenario(): void {
    const index = Math.floor(this.bgX / (SCENE_W * SCENE_REPEAT));
    this.animacaoLetreiro?.stop();
    const placa = this.letreiro.setTexture('letreiro_' + this.rota.cenario(index).letreiro).setVisible(true);
    const escala = Math.min(66 / placa.height, GAME_W * .45 / placa.width);
    const centro = GAME_W / 2;
    placa.setPosition(centro - 65, 145).setScale(escala * .78, escala * .86).setAlpha(0);
    this.animacaoLetreiro = this.tweens.chain({
      targets: placa,
      tweens: [
        { x: centro + 5, scaleX: escala * 1.045, scaleY: escala, alpha: 1, duration: 190, ease: 'Cubic.easeOut' },
        { x: centro, scaleX: escala, duration: 110, ease: 'Sine.easeOut' },
        { x: centro + 54, scaleX: escala * 1.06, scaleY: escala * .12, alpha: 0, delay: 1350, duration: 220, ease: 'Quad.easeIn' },
      ],
      onComplete: () => {
        placa.setVisible(false);
        this.animacaoLetreiro = undefined;
      },
    });
  }

  private toggleHelp(open: boolean): void {
    if (this.helpOpen === open) return;
    this.helpOpen = open;
    if (open) {
      this.soltarAcelerador();
      ajustarCamera(this);
    }
    if (open) this.animacaoLetreiro?.pause();
    else this.animacaoLetreiro?.resume();
    if (open) this.audio.pause();
    if (open) this.orla?.pausar();
    if (open) {
      this.helpPanel = abrirGuia(this, () => this.toggleHelp(false), true, !!this.duelo);
      this.jumpBuffer = 0;
      this.firePressed = this.toqueSoco = false;
      this.teclasDoQuadro.clear();
    } else {
      this.helpPanel?.destroy();
      this.helpPanel = undefined;
    }
    if (open) {
      this.gestos.clear();
      this.jumpPointers.clear();
      this.duckPointers.clear();
    }
  }

  private bindInput(): void {
    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      space: kb.addKey(K.SPACE), up: kb.addKey(K.UP), w: kb.addKey(K.W), down: kb.addKey(K.DOWN), s: kb.addKey(K.S), enter: kb.addKey(K.ENTER), d: kb.addKey(K.D), right: kb.addKey(K.RIGHT),
    };
    const teclaDoGuia = (evento: KeyboardEvent) => {
      if (evento.repeat || this.game.isPaused || this.state !== 'playing') return;
      if (evento.code === 'KeyH') this.toggleHelp(!this.helpOpen);
      else if (evento.code === 'Escape' && this.helpOpen) this.toggleHelp(false);
    };
    window.addEventListener('keydown', teclaDoGuia);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', teclaDoGuia));
    // Soltar uma tecla entre quadros apaga JustDown no Phaser. Preserve a borda até a simulação consumir o quadro.
    const limpar = () => {
      this.teclasDoQuadro.clear();
      this.agachouNoToque = false;
    };
    limpar();
    for (const key of [this.keys.up, this.keys.w, this.keys.down, this.keys.s, this.keys.space]) {
      key.on('down', () => {
        if (this.state === 'playing' && !this.helpOpen && !this.game.isPaused) this.teclasDoQuadro.add(key);
      });
    }
    this.game.events.on(Phaser.Core.Events.BLUR, this.soltarAcelerador);
    this.game.events.on(Phaser.Core.Events.PAUSE, this.soltarAcelerador);
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, limpar);
    this.game.events.on(Phaser.Core.Events.BLUR, limpar);
    this.game.events.on(Phaser.Core.Events.PAUSE, limpar);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.soltarAcelerador);
      this.game.events.off(Phaser.Core.Events.PAUSE, this.soltarAcelerador);
      this.botaoAcelerar = undefined;
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, limpar);
      this.game.events.off(Phaser.Core.Events.BLUR, limpar);
      this.game.events.off(Phaser.Core.Events.PAUSE, limpar);
    });
    for (const key of [this.keys.d, this.keys.right]) {
      key.on('down', () => {
        if (this.emCorrida() && !this.game.isPaused) this.acelerar = true;
      });
    }
    kb.addCapture([K.SPACE, K.UP, K.DOWN, K.RIGHT]);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.state !== 'playing') return;
      if (this.helpOpen) return;
      // posição no mundo de 960x540 (p.x/p.y vêm na tela desenhada em 2x, RENDER, e erravam os botões)
      const { x, y } = this.noMundo(p);
      const acelerar = this.botaoAcelerar;
      if (acelerar?.visible && Math.abs(x - acelerar.x) <= acelerar.width / 2 && Math.abs(y - acelerar.y) <= acelerar.height / 2) {
        this.dedoAcelerador ??= p;
        return;
      }
      // botão ATIRAR: só ele dispara; nunca vira pulo nem abaixar
      if (this.duelo?.fase === 'vulneravel') { this.toqueSoco = true; return; }
      if (!this.duelo && this.run.gunAmmo > 0 && Math.abs(x - FIRE_BTN.x) < FIRE_BTN.w / 2 + 8 && Math.abs(y - FIRE_BTN.y) < FIRE_BTN.h / 2 + 8) {
        this.firePressed = true;
        return;
      }
      this.gestos.set(p.id, { ref: y, modo: null });
    });
    // arrastar: para cima pula (segurando, pula mais alto / voa com o jetpack); para baixo abaixa enquanto segurar.
    // Dá para trocar no meio: voltar o dedo na direção contrária troca o gesto.
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const g = this.gestos.get(p.id);
      if (!g || this.state !== 'playing' || this.helpOpen) return;
      const { y } = this.noMundo(p);
      if (g.modo === 'cima') g.ref = Math.min(g.ref, y);
      else if (g.modo === 'baixo') g.ref = Math.max(g.ref, y);
      const dy = y - g.ref;
      if (dy <= -ARRASTO && g.modo !== 'cima') {
        g.modo = 'cima';
        g.ref = y;
        this.duckPointers.delete(p.id);
        this.jumpPointers.add(p.id);
        this.jumpBuffer = 0.12;
      } else if (dy >= ARRASTO && g.modo !== 'baixo') {
        g.modo = 'baixo';
        g.ref = y;
        this.jumpPointers.delete(p.id);
        this.duckPointers.add(p.id);
        this.agachouNoToque = true;
      }
    });
    const up = (p: Phaser.Input.Pointer) => {
      if (this.dedoAcelerador === p) this.dedoAcelerador = undefined;
      this.gestos.delete(p.id);
      this.jumpPointers.delete(p.id);
      this.duckPointers.delete(p.id);
    };
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up);
    this.input.on('gameout', () => {
      this.dedoAcelerador = undefined;
      this.gestos.clear();
      this.jumpPointers.clear();
      this.duckPointers.clear();
    });
  }

  // ---- laço -------------------------------------------------------------------------------------------------------

  update(_t: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;

    if (this.state === 'dead') {
      this.desenharImpacto(dt);
      this.updateWaves(dt);
      return;
    }

    if (this.helpOpen) return; // jogo parado enquanto a ajuda está aberta
    if (this.state === 'playing' && this.protecaoRestante > 0) {
      this.protecaoRestante = Math.max(0, this.protecaoRestante - dt);
      if (this.protecaoRestante === 0) this.sprite.clearTint();
    }
    this.audio.music(speedAt(this.seconds), this.duelo?.nivel.chefe);
    if (this.state === 'vitoria' || this.state === 'melhoria') {
      this.orla?.animarPortal(this.ladoPortal, dt);
      if (this.state === 'vitoria') this.correrAoPortal(dt);
      return;
    }
    if (this.state === 'portal') {
      this.audio.jet(false, dt);
      this.orla?.animarPortal(this.ladoPortal, dt);
      return;
    }

    if (this.duelo) {
      this.orla?.animarPortal(this.ladoPortal, dt);
      this.atualizarDuelo(dt, deltaMs / 1000);
      if (this.duelo?.fase !== 'soco') this.desenharImpacto(dt);
      return;
    }
    this.seconds += dt;
    const ritmo = speedAt(this.seconds);
    const speed = this.velocidadeDaCorrida(ritmo);
    if (speed > ritmo) this.acelerouNaFase = true;

    // controles
    const k = this.keys;
    if ((!this.run.gunAmmo && this.teclasDoQuadro.has(k.space)) || this.teclasDoQuadro.has(k.up) || this.teclasDoQuadro.has(k.w)) {
      this.jumpBuffer = 0.12;
    }
    // com munição, o espaço atira (pular fica em ↑/W/toque); sem munição, o espaço volta a pular
    const gunArmed = this.run.gunAmmo > 0;
    const spaceJump = !gunArmed && k.space.isDown;
    const fire = gunArmed && (this.teclasDoQuadro.has(k.space) || this.firePressed);
    this.firePressed = false;
    // Um toque curto entre quadros também produz um impulso quando o jetpack já está no ar.
    const impulsoDoJet = this.player.jetMs > 0 && this.jumpBuffer > 0;
    const saltoNoChao = this.jumpBuffer > 0 && onGround(this.player);
    const jumpHeld = impulsoDoJet || saltoNoChao || spaceJump || k.up.isDown || k.w.isDown || this.jumpPointers.size > 0;
    const duckHeld = this.abaixando();
    const ctl: Controls = { jumpHeld, duckHeld, jumpPressed: saltoNoChao };
    if (saltoNoChao || impulsoDoJet) this.jumpBuffer = 0;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    const groundedBefore = onGround(this.player);
    const duckBefore = this.player.ducking;
    const previousStep = Math.floor(this.stride / (4 * STRIDE_PX));
    stepPlayer(this.player, ctl, dt);
    tickRun(this.run, dt, ritmo);
    this.stride += speed * dt;
    const grounded = onGround(this.player);
    this.audio.jet(this.player.thrusting && this.player.jetMs > 0, dt);
    if (groundedBefore && !grounded && !this.player.thrusting) this.audio.play('salto');
    if (grounded && !groundedBefore) this.audio.play('pouso');
    else if (grounded && this.player.ducking && !duckBefore) this.audio.play('deslize');
    else if (grounded && !this.player.ducking && this.player.jetMs <= 0 && this.getupT <= 0) {
      const step = Math.floor(this.stride / (4 * STRIDE_PX));
      if (step !== previousStep) this.audio.play(step % 2 ? 'passo-a' : 'passo-b');
    }

    this.scrollScenery(speed * dt, speed);
    this.updatePortal();
    if (this.state !== 'playing') return; // entrou no portal neste quadro
    this.updateSpawns(speed, dt);
    this.moedasNaPista.tentarGerar(speed * dt, this.portalX(), this.pickups, this.nextPickupIn);
    this.updateGun(dt, fire);
    this.updateShots(dt);
    this.updatePickups(speed, dt);
    const moedas = this.moedasNaPista.atualizar(this.player, speed * dt, dt);
    if (moedas) this.ganharMoedas(moedas);
    this.updateViruses(speed, dt);
    this.updatePlayerSprite(dt);
    this.desenharImpacto(dt);
    this.updateWaves(dt);
    this.updateHud();
  }

  // ---- portal na troca de estado ----------------------------------------------------------------------------------

  /** Índice do primeiro trecho do próximo estado (cada estado tem SCENE_REPEAT trechos seguidos). */
  private proximoEstado(): number {
    return (Math.floor(Math.floor(this.bgX / SCENE_W) / SCENE_REPEAT) + 1) * SCENE_REPEAT;
  }

  private fimDoPercurso(): number {
    return this.proximoEstado() * SCENE_W - GAME_W - 80;
  }

  /** O pedestal fica no mesmo ponto do piso durante toda a aproximação e a saída. */
  private portalX(lado: 'entrada' | 'saida' = 'entrada'): number {
    const entrada = lado === 'entrada';
    const ancora = entrada ? PORTAL_GATILHO : PORTAL_SAIDA_X;
    if (this.orla) return ancora + this.orla.deslocamentoDoPiso(entrada ? 1 : 0);
    const referencia = entrada ? this.fimDoPercurso() : (this.proximoEstado() - SCENE_REPEAT) * SCENE_W + START_OFFSET;
    return ancora + referencia - Math.floor(this.bgX);
  }

  private proximoPortalLevaAoBoss(): boolean {
    return (this.portais + 1) % 5 === 0;
  }

  private portalSozinho(x: number, depth: number, arena: boolean): Phaser.GameObjects.Sprite {
    const P = PORTAL.girando;
    return this.add.sprite(x, GROUND_Y + PORTAL_CHAO, arena ? ARO_ARENA : P.key)
      .setOrigin(P.portalX / P.w, P.base / P.h).setScale(.5).setDepth(depth)
      .play(arena ? 'portal_arena_abre' : 'portal_abre').chain(arena ? 'portal_arena_gira' : 'portal_gira');
  }

  /** O portal surge na direita, vem com o cenário e, ao chegar na personagem, ela entra nele. */
  private updatePortal(): void {
    if (this.portalIndo) {
      this.portalIndo.x = this.portalX('saida');
      if (this.portalIndo.x < -150) {
        this.portalIndo.destroy();
        this.portalIndo = null;
      }
    }
    const x = this.portalX();
    if (!this.portalVindo && x < GAME_W + 120) this.portalVindo = this.portalSozinho(x, DEPTH.item, this.proximoPortalLevaAoBoss());
    if (!this.portalVindo) return;
    this.portalVindo.x = x;
    if (x <= PORTAL_GATILHO) this.entrarNoPortal();
  }

  /**
   * Troca de estado: Julia corre para dentro do portal, a tela escurece, o cenário vira o do próximo estado, um portal
   * abre no escuro e ela sai dele correndo. Nada a acerta durante a passagem; pontos e velocidade continuam de onde estavam.
   */
  private entrarNoPortal(): void {
    this.soltarAcelerador();
    this.state = 'portal';
    this.audio.play(this.proximoPortalLevaAoBoss() ? 'portal-boss' : 'portal-entrada');
    this.ladoPortal = 'fim';
    this.moedasNaPista.limpar();
    this.orla?.animarPortal(this.ladoPortal, 0);
    for (const v of this.viruses) { v.img.destroy(); v.sombra.destroy(); }
    this.viruses = [];
    for (let i = this.pickups.length - 1; i >= 0; i--) this.destroyPickup(i);
    this.gestos.clear();
    this.jumpPointers.clear();
    this.duckPointers.clear();
    Object.assign(this.player, { y: 0, vy: 0, ducking: false });
    this.sprite.setVisible(false);

    this.atravessarPortal(PORTAL_GATILHO, true, () => this.trocarPeloPortal(false), this.proximoPortalLevaAoBoss());
  }

  private trocarPeloPortal(vitoria: boolean): void {
    const arena = !vitoria && this.proximoPortalLevaAoBoss();
    if (arena) this.detalhesDaRota.anteciparAposArena(this.rota.cenario(this.proximoEstado() / SCENE_REPEAT + 1).key);
    this.soltarAcelerador();
    this.state = 'portal';
    if (vitoria) this.entradaAposChefe?.animarPortal('inicio', 0);
    const cortina = this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H,
      arena ? 0x251242 : 0x000000).setDepth(DEPTH.tower + 5).setAlpha(0);
    this.tweens.add({ targets: cortina, alpha: 1, duration: 180, onComplete: () => {
      this.portalVindo?.destroy();
      this.portalVindo = null;
      this.portalIndo?.destroy();
      this.portalIndo = null;
      this.portalPremio?.destroy();
      this.portalPremio = undefined;
      if (!arena) {
        if (vitoria && this.entradaAposChefe) {
          this.orla?.destroy();
          this.orla = this.entradaAposChefe;
          this.entradaAposChefe = undefined;
          this.orla.exibirEntrada();
        }
        this.bgX = this.proximoEstado() * SCENE_W + START_OFFSET;
        this.encontros = encontrosDaFase(this.bgX, this.fimDoPercurso(), this.rng, this.chefes);
        this.ladoPortal = 'inicio';
        this.positionScenery();
      }
      this.orla?.animarPortal(this.ladoPortal, 0);
      this.tweens.add({ targets: cortina, alpha: 0, duration: 240, onComplete: () => cortina.destroy() });
      if (vitoria) {
        this.portalIndo = criarPortalVitoria(this, PORTAL_SAIDA_X, GROUND_Y + PORTAL_CHAO, DEPTH.item);
        this.time.delayedCall(500, () => this.sairDoPortal(false, true));
      } else {
        const xPortal = arena ? Math.min(PORTAL_SAIDA_X, posicaoJulyaNaArena(GAME_W) - 80) : PORTAL_SAIDA_X;
        const abre = this.portalSozinho(xPortal, DEPTH.tower + 2, arena);
        this.portalIndo = abre;
        abre.anims.timeScale = 1.6;
        abre.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
          abre.anims.timeScale = 1;
          this.sairDoPortal(arena, false);
        });
      }
    }});
  }

  private sairDoPortal(arena: boolean, vitoria: boolean): void {
    this.audio.play('portal-saida');
    // O percurso de Goiás já traz o letreiro animado na própria filmagem.
    if (!arena && this.rota.cenario(Math.floor(this.bgX / (SCENE_W * SCENE_REPEAT))).letreiro !== 'go') this.anunciarCenario();
    const destinoX = arena ? posicaoJulyaNaArena(GAME_W) : PLAYER_X;
    this.atravessarPortal(this.portalIndo!.x, false, () => {
      this.sprite.setX(destinoX).setFlipX(false).setVisible(true).setAlpha(1).setCrop();
      this.shadow.setX(destinoX).setVisible(true);
      this.nextVirusIn = Math.max(this.nextVirusIn, 250);
      this.nextPickupIn = Math.max(this.nextPickupIn, 400);
      this.state = 'playing';
      if (!vitoria) {
        this.portais++;
        this.ganharMoedas(5, 'PORTAL');
      }
      if (arena) {
        this.portalIndo?.destroy();
        this.portalIndo = null;
        this.comecarDuelo();
      } else {
        this.updatePlayerSprite(0);
        this.portalIndo?.setDepth(DEPTH.item);
        this.dicasCorrida.forEach(dica => dica.setVisible(true));
      }
      this.updateHud();
    }, arena, destinoX);
  }

  /** A parte da silhueta que cruza o centro do anel passa para o outro lado. */
  private atravessarPortal(portalX: number, entrando: boolean, terminou: () => void, roxo = false, destinoX = PLAYER_X): void {
    const julia = this.add.image(PLAYER_X, GROUND_Y, this.sprite.texture.key)
      .setDepth(DEPTH.tower + 3);
    const luz = this.add.image(PLAYER_X, GROUND_Y, this.sprite.texture.key)
      .setDepth(julia.depth + 1).setTintFill(roxo ? 0xe6baff : 0xff9082).setAlpha(.64);
    const origemY = this.sprite.y;
    const pausaX = portalX - 31; // deixa a mão e o rosto do lado visível do aro
    const pintar = (t: number) => {
      let x = Phaser.Math.Linear(portalX - 54, destinoX, t);
      if (entrando) {
        if (t < .34) x = Phaser.Math.Linear(PLAYER_X, pausaX, t / .34);
        else if (t < .76) x = pausaX;
        else x = Phaser.Math.Linear(pausaX, portalX + 54, (t - .76) / .24);
      }
      let y = GROUND_Y;
      if (!entrando) {
        const voo = Math.min(t / POUSO_SAIDA, 1);
        y -= 4 * 39 * voo * (1 - voo);
        // Mergulha de braços à frente, vira no ar e completa a cambalhota no piso.
        const rolar = Math.max(0, (t - POUSO_SAIDA) / (1 - POUSO_SAIDA));
        if (destinoX !== PLAYER_X) {
          const pousoX = portalX + 50;
          x = voo < 1 ? Phaser.Math.Linear(portalX - 54, pousoX, voo) : Phaser.Math.Linear(pousoX, destinoX, rolar);
        }
        const pose = voo < 1 ? (voo < .5 ? 3 : 4) : 5 + Math.min(4, Math.floor(5 * rolar));
        julia.setTexture('poses_portal', pose).setOrigin(.5, 191 / 202).setScale(.5);
      } else {
        const chegada = Phaser.Math.Clamp(t / .34, 0, 1);
        const proximidade = Phaser.Math.Clamp(1 - Math.abs(portalX - x) / 67, 0, 1);
        const passoNoAro = Phaser.Math.SmoothStep(t, .76, .88);
        const alturaDaBorda = 19 * passoNoAro * proximidade * proximidade * (3 - 2 * proximidade);
        y = Phaser.Math.Linear(origemY, GROUND_Y, chegada * chegada * (3 - 2 * chegada)) - alturaDaBorda;
        if (t < .045) {
          julia.setTexture(this.sprite.texture.key).setOrigin(this.sprite.originX, 1).setScale(SPRITE_SCALE);
        } else if (t < .34) {
          const passo = Math.floor(this.stride / STRIDE_PX + t * 21) % 4;
          const key = 'run_' + passo;
          julia.setTexture('pl_' + key).setOrigin(SPRITE_ANCHOR[key] ?? .5, 1).setScale(SPRITE_SCALE);
        } else {
          // Ela vira para o jogador, levanta a mão e acena duas vezes antes de atravessar.
          const pose = t < .76
            ? GESTOS_TCHAU[Math.floor((t - .34) / .42 * GESTOS_TCHAU.length)]!
            : 5 + Math.min(2, Math.floor((t - .76) / .24 * 3));
          julia.setTexture('tchau', pose).setOrigin(.5, 191 / 202).setScale(.5);
        }
      }
      julia.setPosition(x, y);
      const w = julia.frame.realWidth;
      const corte = Phaser.Math.Clamp(Math.round((portalX - x) / julia.scaleX + julia.displayOriginX), 0, w);
      const largura = entrando ? corte : w - corte;
      julia.setVisible(largura > 0).setCrop(entrando ? 0 : corte, 0, largura, julia.frame.realHeight);
      luz.setVisible(corte > 0 && corte < w);
      if (luz.visible) {
        const borda = Math.min(Math.ceil(1.5 / julia.scaleX), largura);
        luz.setTexture(julia.texture.key, julia.frame.name).setOrigin(julia.originX, julia.originY)
          .setPosition(x, y).setScale(julia.scaleX).setCrop(entrando ? corte - borda : corte, 0, borda, julia.frame.realHeight);
      }
      const visivel = largura / w;
      this.shadow.setPosition(entrando ? Math.min(x, portalX) : Math.max(x, portalX), GROUND_Y + 2)
        .setVisible(visivel > 0).setScale(visivel).setAlpha(.28 * visivel);
    };
    pintar(0);
    this.tweens.addCounter({
      from: 0, to: 1, duration: entrando ? 2000 : 1100,
      onUpdate: tween => pintar(tween.getValue() ?? 0),
      onComplete: () => { luz.destroy(); julia.destroy(); terminou(); },
    });
  }

  private comecarDuelo(): void {
    this.jetReservado = this.player.jetMs;
    this.player.jetMs = 0;
    this.audio.jet(false, 1);
    for (const s of this.shots) s.img.destroy();
    this.shots = [];
    for (const w of this.waves) { w.img.setVisible(false); this.wavePool.push(w.img); }
    this.waves = [];
    this.jumpBuffer = 0;
    this.firePressed = this.toqueSoco = false;
    this.dicasCorrida.forEach(dica => dica.setVisible(false));
    this.duelo = new DueloChefe(this, this.chefes + 1, this.rng, danoSoco(this.melhorias.soco));
    this.slideT = this.getupT = 0;
    this.duelo.pintarJulya(0, this.player, this.sprite, this.shadow);
    this.updateHud();
  }

  emCorrida(): boolean {
    return this.state === 'playing' && !this.duelo && !this.helpOpen;
  }

  private abaixando(): boolean {
    const { down, s } = this.keys;
    return down.isDown || s.isDown || this.teclasDoQuadro.has(down) || this.teclasDoQuadro.has(s)
      || this.duckPointers.size > 0 || this.agachouNoToque;
  }

  private atualizarDuelo(dt: number, segundosAtivos: number): void {
    const duelo = this.duelo!;
    const k = this.keys;
    const espaco = this.teclasDoQuadro.has(k.space);
    const socar = espaco || this.toqueSoco;
    this.toqueSoco = false;
    let levantando = false;
    if (duelo.fase !== 'soco') {
      if (this.teclasDoQuadro.has(k.up) || this.teclasDoQuadro.has(k.w) ||
          (espaco && duelo.fase !== 'vulneravel')) this.jumpBuffer = .12;
      const noChao = onGround(this.player);
      const pulou = noChao && this.jumpBuffer > 0;
      this.jumpBuffer = pulou ? 0 : Math.max(0, this.jumpBuffer - dt);
      stepPlayer(this.player, {
        jumpPressed: pulou, jumpHeld: pulou || k.up.isDown || k.w.isDown || k.space.isDown || this.jumpPointers.size > 0,
        duckHeld: this.abaixando(),
      }, dt);
      if (noChao && !onGround(this.player)) this.audio.play('salto');
      levantando = duelo.pintarJulya(dt, this.player, this.sprite, this.shadow);
    }
    const passo = duelo.fase === 'vulneravel' ? segundosAtivos : dt;
    const resultado = duelo.atualizar(passo, this.player, this.sprite, this.shadow, socar,
      golpe => {
        if (golpe === 'soco') this.audio.play('abate', .8);
        else this.audio.play(`ataques/${duelo.nivel.chefe}-${golpe}`);
      }, levantando, this.absorverImpacto);
    if (resultado === 'continua') return;
    this.duelo = undefined;
    if (resultado === 'derrota') {
      this.die(duelo.nivel.chefe, true);
      // Deixa o golpe visível durante a reação da Julya, antes da tela de derrota.
      this.time.delayedCall(180, () => duelo.destroy());
      return;
    }
    registrarChefeVencido(duelo.nivel.chefe);
    duelo.destroy();
    this.chefes++;
    this.ganharMoedas(25 * this.chefes, 'BOSS');
    addKill(this.run);
    this.player.jetMs = this.jetReservado;
    this.jetReservado = 0;
    Object.assign(this.player, { y: 0, vy: 0, ducking: false, thrusting: false });
    this.state = 'vitoria';
    const chave = this.rota.cenario(this.proximoEstado() / SCENE_REPEAT).key;
    const proxima = chave.slice(4);
    if (proxima === 'mg') this.entradaAposChefe = new MinasNativa(this, true);
    else if (proxima === 'resende') this.entradaAposChefe = new ResendeNativa(this, true);
    else if (temFilme(proxima)) this.entradaAposChefe = new CenarioEmVideo(this, proxima, this.percursoDaEtapa(this.proximoEstado() / SCENE_REPEAT, proxima), this.videosDaRota, true);
    else {
      const uf = estadoPanoramico(chave);
      if (uf) this.entradaAposChefe = new CenarioPanoramico(this, DEPTH.tower, uf, true, this.videosDaRota);
    }
    const x = GAME_W - MARGEM_PORTAL_VITORIA;
    this.portalPremio = criarPortalVitoria(this, x, GROUND_Y + PORTAL_CHAO, DEPTH.item);
    this.gestos.clear();
    this.jumpPointers.clear();
    this.duckPointers.clear();
    this.jumpBuffer = 0;
    this.firePressed = this.toqueSoco = false;
    this.updateHud();
  }

  private correrAoPortal(dt: number): void {
    const portal = this.portalPremio!;
    const dx = 218 * dt;
    this.stride += dx;
    const pose = 'run_' + Math.floor(this.stride / STRIDE_PX) % 4;
    const x = this.sprite.x + dx;
    this.sprite.setTexture('pl_' + pose).setOrigin(SPRITE_ANCHOR[pose] ?? .5, 1)
      .setPosition(x, GROUND_Y).setFlipX(false).setScale(SPRITE_SCALE);
    const frame = this.sprite.frame;
    const largura = Phaser.Math.Clamp(Math.ceil((portal.x - x) / SPRITE_SCALE + this.sprite.displayOriginX), 0, frame.realWidth);
    this.sprite.setCrop(0, 0, largura, frame.realHeight);
    const visivel = largura / frame.realWidth;
    this.shadow.setX(Math.min(x, portal.x)).setScale(visivel).setAlpha(.32 * visivel);
    if (largura > 0) return;
    this.sprite.setVisible(false).setCrop();
    this.shadow.setVisible(false);
    this.audio.play('portal-entrada');
    this.state = 'melhoria';
    this.painelMelhoria = abrirPainelMelhoria(this, this.melhorias, kind => this.escolherMelhoria(kind));
  }

  private escolherMelhoria(kind: Melhoria): void {
    if (this.state !== 'melhoria') return;
    melhorarItem(this.melhorias, kind, this.player, this.run);
    if (this.painelMelhoria?.active) this.painelMelhoria.destroy();
    this.painelMelhoria = undefined;
    this.audio.play('bonus');
    this.trocarPeloPortal(true);
    this.updateHud();
  }

  private velocidadeDaCorrida(base: number): number {
    const teclado = this.acelerar && (this.keys.d.isDown || this.keys.right.isDown);
    return teclado || this.dedoAcelerador?.isDown ? base * ACELERACAO_MANUAL : base;
  }

  private scrollScenery(dx: number, velocidade: number): void {
    this.bgX = Math.min(this.bgX + dx, this.fimDoPercurso());
    this.positionScenery(velocidade);
  }

  private percursoDaEtapa(etapa: number, uf: Parameters<typeof arquivoPercurso>[0]): string {
    return this.proximoPercurso?.etapa === etapa
      ? this.proximoPercurso.arquivo : arquivoPercurso(uf, speedAt(this.seconds));
  }

  private prepararTransicao(etapa: number, atual: string, velocidade: number): void {
    if (this.etapaPlanejada === etapa) return;
    this.etapaPlanejada = etapa;
    const seguinte = this.rota.cenario(etapa + 1).key;
    const uf = seguinte.slice(4);
    const arquivos: string[] = [];
    if (uf === 'resende' && atual === 'mg' && !this.resendePreparada) this.resendePreparada = new ResendeNativa(this, true);
    if (temFilme(atual)) arquivos.push(arquivoPortal(atual, 'fim'));
    this.proximoPercurso = undefined;
    if (temFilme(uf)) {
      arquivos.push(arquivoPortal(uf, 'inicio'));
      const tempo = this.seconds;
      const base = speedAt(tempo);
      // Estima o tempo até o portal com a velocidade atual
      // e escolhe uma única edição para toda a fase seguinte.
      const segundosAtePortal = (this.fimDoPercurso() - this.bgX) / velocidade;
      const ritmo = speedAt(tempo + segundosAtePortal) * (this.acelerouNaFase ? ACELERACAO_MANUAL : Math.max(1, velocidade / base));
      const arquivo = arquivoPercurso(uf, ritmo);
      this.proximoPercurso = { etapa: etapa + 1, arquivo };
      arquivos.push(arquivo);
    } else {
      const panoramico = estadoPanoramico(seguinte);
      if (panoramico) arquivos.push(arquivoPanoramico(this, panoramico));
    }
    this.acelerouNaFase = false;
    this.videosDaRota.planejar(arquivos, temFilme(atual) && this.state === 'portal' ? arquivoPortal(atual, 'inicio') : undefined);
  }

  /** Posiciona as três imagens visíveis e a torre 5G no início de cada uma. */
  private positionScenery(velocidade = speedAt(this.seconds)): void {
    const off = Math.floor(this.bgX);
    const first = Math.floor(off / SCENE_W);
    const estado = Math.floor(first / SCENE_REPEAT);
    const key = this.rota.cenario(estado).key;
    const id = key.slice(4);
    const uf = paisagemEmCamadas(id) || temFilme(id) ? id : estadoPanoramico(key);
    if (this.orla && this.orla.estado !== uf) {
      this.orla.destroy();
      this.orla = null;
    }
    this.detalhesDaRota.preparar(estado, key, this.rota.cenario(estado + 1).key);
    if (uf) {
      if (!this.orla) {
        for (const layer of [...this.skies, ...this.cities, ...this.towers, ...this.bridges]) layer.setVisible(false);
        if (uf === 'mg') this.orla = new MinasNativa(this);
        else if (uf === 'resende') {
          this.orla = this.resendePreparada ?? new ResendeNativa(this);
          this.resendePreparada = undefined;
          this.orla.exibirEntrada();
        } else this.orla = temFilme(uf) ? new CenarioEmVideo(this, uf, this.percursoDaEtapa(estado, uf), this.videosDaRota) : new CenarioPanoramico(this, DEPTH.tower, uf, false, this.videosDaRota);
      }
      const extensao = extensaoDaCorrida();
      const deslocamento = this.bgX - estado * SCENE_REPEAT * SCENE_W - START_OFFSET;
      this.prepararTransicao(estado, id, velocidade);
      this.orla.posicionar(Phaser.Math.Clamp(deslocamento / extensao, 0, 1), velocidade / extensao, this.state === 'playing');
      return;
    }
    this.prepararTransicao(estado, id, velocidade);
    if (!this.cities.length) this.criarCamadasEstaticas(key);
    for (const layer of this.skies) layer.setVisible(true);
    const skyKey = key + '_ceu';
    const skyOffset = Math.floor(this.bgX * SKY_SCROLL) % SCENE_W;
    this.skies.forEach((layer, i) => {
      if (layer.texture.key !== skyKey) layer.setTexture(skyKey).setDisplaySize(SCENE_W, SKY_H);
      layer.x = i * SCENE_W - skyOffset;
    });
    for (let j = 0; j < 3; j++) {
      const k = first + j; // índice do trecho no cenário infinito
      const scene = this.rota.cenario(Math.floor(k / SCENE_REPEAT));
      const x = k * SCENE_W - off;
      if (!this.textures.exists(scene.key)) {
        this.cities[j]!.setVisible(false);
        this.towers[j]!.setVisible(false);
        this.bridges[j]!.setVisible(false);
        continue;
      }
      this.cities[j]!.setTexture(scene.key).setPosition(x, 0).setVisible(x < GAME_W && x + SCENE_W > 0);
      const t = this.towers[j]!;
      t.setPosition(x, GAME_H).setVisible(Math.abs(x - GAME_W / 2) < GAME_W / 2 + t.displayWidth / 2);
      const br = this.bridges[j]!;
      br.setPosition(x + BRIDGE.x, GROUND_Y - BRIDGE.deckTop).setVisible(scene.bridge && br.x < GAME_W && br.x + br.width > 0);
    }
  }

  // ---- personagem -----------------------------------------------------------------------------------------------

  /** Ponta da arma de wifi na tela (de onde sai o tiro). */
  private muzzle(): { x: number; y: number } {
    const p = this.player;
    if (p.jetMs > 0 && !p.ducking) {
      // A boca da arma está em (252, 113) nos dois quadros de voo armado, de 266 × 232.
      return { x: PLAYER_X + (252 - 266 * .54) * SPRITE_SCALE, y: GROUND_Y - p.y - (232 - 113) * SPRITE_SCALE };
    }
    return { x: PLAYER_X + 27, y: GROUND_Y - p.y - (p.ducking ? 25 : 43) };
  }

  private updatePlayerSprite(dt: number): void {
    const p = this.player;
    const jet = p.jetMs > 0;
    const grounded = onGround(p);
    const gun = !this.duelo && this.run.gunAmmo > 0;
    this.animT += dt;

    const pre = gun ? 'slideg' : 'slide';
    if (!p.ducking && this.slideT > 0) {
      this.slideT = 0;
      this.getupT = grounded && !jet ? GETUP_S : 0;
    }
    if (!grounded || jet) this.getupT = 0;
    if (!grounded && !jet) this.wasAir = true;
    else if (grounded && this.wasAir) {
      this.wasAir = false;
      this.landT = gun ? 0.09 : 0;
    }
    this.landT = Math.max(0, this.landT - dt);
    let name: string;
    if (p.ducking) {
      // deslizando (vale com jetpack, arma ou no ar): quadros 1 a 3 do GIF e fica no último enquanto segurar
      this.slideT += dt;
      this.getupT = 0;
      name = `${pre}_${1 + Math.min(2, Math.floor(this.slideT / SLIDE_STEP))}`;
    } else if (this.getupT > 0 && grounded && !jet) {
      this.getupT -= dt; // levanta: quadros 4 e 5 do GIF
      name = `${pre}_${this.getupT > GETUP_S / 2 ? 4 : 5}`;
    } else if (jet) name = `${gun ? 'flyg' : 'fly'}_${Math.floor(this.animT * (p.thrusting ? 4 : 2.5)) % 2}`; // troca lenta, para não piscar
    else if (!grounded && gun) name = p.vy > 500 ? 'jumpg_1' : p.vy > -150 ? 'jumpg_2' : 'jumpg_3'; // subindo, topo, descendo
    else if (!grounded) name = p.vy > 0 ? 'jump' : 'fall';
    else if (gun && this.landT > 0) name = 'jumpg_0'; // aterrissando agachada
    else if (gun) name = `rung_${Math.floor(this.stride / STRIDE_PX) % 4}`;
    else name = `run_${Math.floor(this.stride / STRIDE_PX) % 4}`;
    const textura = `pl_${name}`;
    if (this.sprite.texture.key !== textura) this.sprite.setTexture(textura).setOrigin(SPRITE_ANCHOR[name] ?? 0.5, 1);
    this.sprite.setScale(SPRITE_SCALE);

    const feetY = GROUND_Y - p.y;
    this.sprite.y = feetY;
    const sh = Math.max(0.35, 1 - p.y / 420);
    this.shadow.setScale(sh, sh).setAlpha(0.32 * sh);

    // pisca nos últimos segundos do jetpack
    const warn = jet && p.jetMs < JETPACK_WARN_MS;
    this.sprite.setAlpha(warn && Math.floor(this.animT * 10) % 2 === 0 ? 0.55 : 1);

    // ondas de wifi para baixo, saindo do roteador nas costas
    if (jet && p.thrusting) {
      this.waveTimer -= dt;
      while (this.waveTimer <= 0) {
        this.waveTimer += WAVE_INTERVAL;
        this.emitWave(PLAYER_X - 24, feetY - 41);
      }
    } else {
      this.waveTimer = 0;
    }
  }

  private emitWave(x: number, y: number): void {
    const img =
      this.wavePool.pop() ?? this.add.image(0, 0, 'wifi_wave').setDepth(DEPTH.item).setBlendMode(Phaser.BlendModes.ADD);
    const s0 = 0.35 + this.rng() * 0.1;
    img.setPosition(x + (this.rng() - 0.5) * 8, y).setScale(s0).setAlpha(0.95).setVisible(true);
    this.waves.push({ img, age: 0, life: 0.55 + this.rng() * 0.1, vx: -40, vy: 420, s0, s1: 1.15 });
  }

  private updateWaves(dt: number): void {
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]!;
      w.age += dt;
      const t = w.age / w.life;
      if (t >= 1) {
        w.img.setVisible(false);
        this.wavePool.push(w.img);
        this.waves.splice(i, 1);
        continue;
      }
      w.img.x += w.vx * dt;
      w.img.y += w.vy * dt;
      const esc = w.s0 + (w.s1 - w.s0) * t;
      w.img.setScale(esc).setAlpha(0.95 * (1 - t * t));
      // o "vapor" do jetpack mata os vírus que encosta (conta como abate, igual ao tiro)
      if (this.state !== 'dead') {
        const hit = this.viruses.findIndex((v) => circlesOverlap(w.img.x, w.img.y, WAVE_HIT_R * esc, v.x, GROUND_Y - v.h, VIRUS_R));
        if (hit >= 0) {
          this.atingirInimigo(hit);
          w.img.setVisible(false);
          this.wavePool.push(w.img);
          this.waves.splice(i, 1);
        }
      }
    }
  }

  // ---- surgimento de bônus e vírus ------------------------------------------------------------------------------

  /** Nada (bônus ou vírus) perto do ponto de surgimento: evita sobrepor. */
  private clearAtSpawn(): boolean {
    const x = GAME_W + 60;
    return [...this.pickups, ...this.viruses].every((e) => Math.abs(e.x - x) > 280);
  }

  private updateSpawns(speed: number, dt: number): void {
    // caminho livre até o portal; a contagem continua correndo, para o próximo inimigo vir logo depois dele
    const livre = this.portalX() >= GAME_W + PORTAL_SEM_INIMIGOS;
    this.nextPickupIn -= speed * dt;
    this.nextVirusIn -= speed * dt;
    const encontro = this.encontros[0];
    if (encontro && encontro.inicio - this.bgX <= speed * .85) {
      if (this.bgX < encontro.inicio) return;
      const velocidadeInimigo = speed + VIRUS_EXTRA_SPEED;
      const frente = GAME_W + 60;
      // Um item que anda mais devagar ainda pode estar cruzando o caminho do grupo.
      const chegada = (frente - PLAYER_X) / velocidadeInimigo;
      if (this.pickups.some(item => (item.x - PLAYER_X) / speed > chegada - .45)) return;
      if (this.viruses.some(v => v.x > frente - velocidadeInimigo * .65)) return;
      const grupo = integrantesDoGrupo(encontro.alturas, speed);
      const comprimento = grupo[grupo.length - 1]!.deslocamento;
      this.encontros.shift();
      if ((this.fimDoPercurso() - this.bgX) / speed < chegada + comprimento / velocidadeInimigo + .4) return;
      for (const { h, deslocamento } of grupo) this.spawnVirus(h, frente + deslocamento);
      const respiro = speed * (comprimento / velocidadeInimigo + .85);
      this.nextVirusIn = respiro + nextVirusGap(this.rng, virusDensityAt(this.seconds)) * .5;
      this.nextPickupIn = Math.max(this.nextPickupIn, respiro);
      return;
    }
    if (!livre) return;
    if (this.nextPickupIn <= 0) {
      if (this.clearAtSpawn() && this.moedasNaPista.livreParaItem(GAME_W + 60)) {
        this.spawnPickup(pickPickupKind(this.rng));
        this.nextPickupIn = nextPickupGap(this.rng);
      } else {
        this.nextPickupIn = 150;
      }
    }
    if (this.nextVirusIn <= 0) {
      if (this.clearAtSpawn()) {
        this.spawnVirus();
        this.nextVirusIn = nextVirusGap(this.rng, virusDensityAt(this.seconds));
      } else {
        this.nextVirusIn = 150;
      }
    }
  }

  // ---- bônus ----------------------------------------------------------------------------------------------------------

  private spawnPickup(kind: PickupKind): void {
    const look = PICKUP_LOOK[kind];
    const x = GAME_W + 60;
    const h = nextPickupHeight(this.rng);
    const glow = this.add.image(x, GROUND_Y - h, 'glow').setDepth(DEPTH.item - 1).setScale(1.2).setTint(look.glow).setBlendMode(Phaser.BlendModes.ADD);
    const img = this.add.image(x, GROUND_Y - h, look.tex).setScale(look.scale).setDepth(DEPTH.item);
    this.pickups.push({ kind, x, h, img, glow });
  }

  private updatePickups(speed: number, dt: number): void {
    const box = hitbox(this.player, PLAYER_X);
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const it = this.pickups[i]!;
      it.x -= speed * dt;
      const bob = Math.sin(this.seconds * 4 + it.h) * 6;
      const y = GROUND_Y - it.h - bob;
      it.img.setPosition(it.x, y);
      it.glow.setPosition(it.x, y).setAlpha(0.5 + Math.sin(this.seconds * 6) * 0.2);
      if (circleHitsBox(it.x, it.h + bob, PICKUP_R, box)) {
        this.collect(it.kind);
        this.destroyPickup(i);
      } else if (it.x < -80) {
        this.destroyPickup(i);
      }
    }
  }

  private destroyPickup(i: number): void {
    const it = this.pickups[i]!;
    it.img.destroy();
    it.glow.destroy();
    this.pickups.splice(i, 1);
  }

  private collect(kind: PickupKind): void {
    this.audio.play('bonus', kind === 'energy' ? 1.12 : 1);
    const toque = this.sys.game.device.input.touch;
    const dicas = {
      router: toque ? 'JETPACK: ARRASTE PARA CIMA E SEGURE' : 'JETPACK: SEGURE W OU ▲ PARA VOAR',
      gun: toque ? 'PISTOLA: TOQUE EM ATIRAR' : 'PISTOLA: ESPAÇO PARA ATIRAR',
      energy: 'ENERGIA: CADA METRO VALE 3',
    };
    this.showToast(dicas[kind]);
    if (kind === 'router') {
      giveJetpack(this.player, this.melhorias.router);
      // Só a onda de wifi em volta da personagem. Sem pulinho automático: ele jogava a personagem em cima de um
      // inimigo voando e ela morria sem ter apertado nada. Quem decide subir é o jogador (segurar PULAR).
      for (let i = 0; i < 3; i++) this.time.delayedCall(i * 80, () => this.emitWave(this.sprite.x - 14, this.sprite.y - 63));
    } else if (kind === 'energy') {
      giveEnergy(this.run, this.melhorias.energy);
    } else {
      giveGun(this.run, this.melhorias.gun);
      this.fireTimer = 0;
    }
  }

  /** Depois de perder, volta à tela de início (que sorteia um novo cenário). */
  private goMenu(): void {
    this.scene.start('Menu');
  }

  private ganharMoedas(base: number, motivo?: string): void {
    const partida = this.runId;
    void acessarCarteira({ acao: 'creditar', base }).then(({ ganho }) => {
      if (!this.sys.isActive() || this.runId !== partida) return;
      this.moedasDaCorrida += ganho;
      this.hudMoedas.setText(String(this.moedasDaCorrida));
      if (motivo) this.showToast(motivo + ' +' + ganho + ' MOEDAS');
    }).catch(() => {
      if (this.sys.isActive() && this.runId === partida) this.showToast('FALHA AO SALVAR MOEDAS');
    });
  }

  private showToast(text: string): void {
    this.toast.setText(text).setAlpha(1).setScale(0.6);
    this.tweens.killTweensOf(this.toast);
    this.tweens.add({ targets: this.toast, scale: 1, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 2200, duration: 500 });
  }

  // ---- arma de wifi e tiros -------------------------------------------------------------------------------------

  /** Espaço (ou o botão de tiro, no toque) dispara em linha reta; são GUN_SHOTS disparos. Para acertar, alinhe a altura com o vírus. */
  private updateGun(dt: number, fire: boolean): void {
    this.fireTimer = Math.max(0, this.fireTimer - dt);
    if (!fire || this.fireTimer > 0 || !useShot(this.run)) return;
    this.audio.play('laser');
    this.fireTimer = FIRE_COOLDOWN;
    const m = this.muzzle();
    const img = this.add.image(m.x, m.y, this.carteira.violeta ? 'disparo-violeta' : 'wifi_wave').setAngle(-90).setScale(0.45).setDepth(DEPTH.shot).setBlendMode(Phaser.BlendModes.ADD);
    this.shots.push({ x: m.x, y: m.y, img });
  }

  private updateShots(dt: number): void {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]!;
      s.x += SHOT_SPEED * dt;
      s.img.setPosition(s.x, s.y).setScale(0.45 + (s.x - PLAYER_X) / 2400);
      const hit = this.viruses.findIndex((v) => circlesOverlap(s.x, s.y, SHOT_R, v.x, GROUND_Y - v.h, VIRUS_R));
      if (hit >= 0) {
        this.atingirInimigo(hit);
        s.img.destroy();
        this.shots.splice(i, 1);
      } else if (s.x > GAME_W + 60) {
        s.img.destroy();
        this.shots.splice(i, 1);
      }
    }
  }

  // ---- vírus ----------------------------------------------------------------------------------------------------------

  private spawnVirus(h = nextVirusHeight(this.rng), x = GAME_W + 60): void {
    // Na altura de pular vem um inimigo de chão; na de abaixar, um que flutua
    const chao = h === VIRUS_LOW;
    const opcoes = chao ? TERRESTRES : AEREOS;
    const e = opcoes[Math.floor(this.rng() * opcoes.length)]!;
    const img = this.add.sprite(x, GROUND_Y - h, e.key).setScale(ENEMY_SCALE).setDepth(DEPTH.virus).setFlipX(e.virar);
    img.play({ key: e.key, startFrame: Math.floor(this.rng() * 4) });
    // sombra no chão, como a da personagem: sem ela o inimigo parece flutuar (a do que voa é menor e mais fraca)
    const sombra = this.add.ellipse(x, GROUND_Y + 3, chao ? 72 : 46, chao ? 14 : 9, 0x000000, chao ? 0.42 : 0.2).setDepth(DEPTH.shadow);
    this.viruses.push({ x, h, phase: this.rng() * 6.28, img, sombra, chao, pisar: chao ? (PISAR[e.key] ?? 8) : 0 });
  }

  private updateViruses(speed: number, dt: number): void {
    // ao soltar o abaixar, a personagem ainda aparece agachada por GETUP_S (quadros de levantar): a caixa segue o desenho,
    // senão um inimigo que ela vê passar por cima a acerta (ex.: soltar o dedo para tocar em ATIRAR)
    const levantando = (this.getupT > 0 || this.slideT > 0) && onGround(this.player); // slideT: soltou neste quadro
    const box = hitbox(levantando ? { ...this.player, ducking: true } : this.player, PLAYER_X);
    for (let i = this.viruses.length - 1; i >= 0; i--) {
      const v = this.viruses[i]!;
      v.x -= (speed + VIRUS_EXTRA_SPEED) * dt;
      v.sombra.setX(v.x);
      if (v.chao) v.img.setPosition(v.x, GROUND_Y - v.h + v.pisar); // no chão: só anda (a animação do GIF já mexe as patas)
      else v.img.setPosition(v.x, GROUND_Y - v.h + Math.sin(this.seconds * 5 + v.phase) * 3).setAngle(Math.sin(this.seconds * 3 + v.phase) * 6);
      if (circleHitsBox(v.x, v.h, VIRUS_HIT_R, box)) {
        if (!this.absorverImpacto()) {
          this.die(v.img.texture.key);
          return;
        }
      }
      if (v.x < -100) {
        v.img.destroy();
        v.sombra.destroy();
        this.viruses.splice(i, 1);
      }
    }
  }

  private atingirInimigo(i: number): void {
    const v = this.viruses[i]!;
    this.audio.play('abate');
    const pts = addKill(this.run);
    this.viruses.splice(i, 1);
    v.img.stop();
    v.sombra.destroy();
    this.tweens.add({ targets: v.img, scale: ENEMY_SCALE * 1.6, alpha: 0, duration: 180, onComplete: () => v.img.destroy() });
    const t = this.add
      .text(v.x, GROUND_Y - v.h - 30, `+${pts}`, { fontFamily: FONT, fontSize: '30px', color: multiplier(this.run) > 1 ? '#5CFF9A' : '#FFD43B', stroke: '#06214d', strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);
    this.tweens.add({ targets: t, y: t.y - 50, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  // ---- fim de jogo ----------------------------------------------------------------------------------------------

  /** Pontuação mostrada e enviada ao hub. */
  get score(): number {
    return scoreOf(this.run);
  }

  private readonly absorverImpacto = (): boolean => {
    if (this.protecaoRestante > 0) return true;
    this.reacaoRestante = DURACAO_DANO;
    if ((this.duelo ? this.jetReservado : this.player.jetMs) > 0) {
      this.jetReservado = this.player.jetMs = 0;
      this.player.thrusting = false;
      this.showToast('JETPACK PERDIDO');
      this.audio.jet(false, 1);
    } else {
      this.melhorias.vida = Math.max(0, this.melhorias.vida - 1);
      if (this.melhorias.vida === 0) return false;
    }
    this.protecaoRestante = .85;
    this.cameras.main.shake(100, .003);
    this.updateHud();
    return true;
  };

  private desenharImpacto(dt: number): void {
    if (this.reacaoRestante <= 0) return;
    const t = 1 - this.reacaoRestante / DURACAO_DANO;
    const quadro = Math.min(QUADROS_DANO - 1, Math.floor(t * QUADROS_DANO));
    const recuo = 25 * Math.sin(Math.PI * Math.pow(t, .62));
    const salto = 10 * Math.sin(Math.PI * Math.min(1, t / .65));
    // O recuo é visual. O pulo, a queda e a colisão continuam na posição simulada.
    this.sprite.setTexture('pl_dano', quadro).setScale(SPRITE_SCALE).setAlpha(1)
      .setDisplayOrigin(112 + recuo / SPRITE_SCALE, 255 + salto / SPRITE_SCALE);
    this.reacaoRestante = Math.max(0, this.reacaoRestante - dt);
    this.shadow.setX(this.sprite.x - (this.reacaoRestante > 0 ? recuo : 0));
  }

  private pintarProtecao(): void {
    const fatal = this.state === 'dead' && !this.overShown;
    const ativo = this.sprite.visible && (fatal || (this.state === 'playing' && this.protecaoRestante > 0));
    if (!ativo) {
      this.mascaraDano?.setVisible(false);
      if (this.sprite.isTinted) this.sprite.clearTint();
      return;
    }
    const pulso = fatal ? 1 : (.5 + .5 * Math.cos(this.protecaoRestante * 20));
    if (this.game.renderer.type === Phaser.WEBGL) {
      const tom = Math.round(110 - 56 * pulso);
      this.sprite.setTint(0xff0000 | (tom << 8) | tom);
      return;
    }

    // Canvas ignora setTint. Reaproveita a silhueta enquanto a pose for a mesma.
    const frame = this.sprite.frame;
    const key = 'silhueta_dano';
    if (!this.mascaraDano) {
      this.textures.createCanvas(key, frame.realWidth, frame.realHeight);
      this.mascaraDano = this.add.image(0, 0, key);
    }
    const mascara = this.mascaraDano;
    if (this.quadroMascara !== frame) {
      const textura = mascara.texture as Phaser.Textures.CanvasTexture;
      textura.setSize(frame.realWidth, frame.realHeight);
      const ctx = textura.context;
      ctx.clearRect(0, 0, textura.width, textura.height);
      ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
        frame.x, frame.y, frame.cutWidth, frame.cutHeight);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#ff182a';
      ctx.fillRect(0, 0, textura.width, textura.height);
      ctx.globalCompositeOperation = 'source-over';
      mascara.setSizeToFrame();
      this.quadroMascara = frame;
    }
    mascara.setVisible(true).setPosition(this.sprite.x, this.sprite.y).setOrigin(this.sprite.originX, this.sprite.originY)
      .setScale(this.sprite.scaleX, this.sprite.scaleY).setRotation(this.sprite.rotation).setFlip(this.sprite.flipX, this.sprite.flipY)
      .setDepth(this.sprite.depth + .01).setAlpha(this.sprite.alpha * (.32 + .25 * pulso));
  }

  private podeContinuar(): boolean {
    return !this.continuou && this.score > 0;
  }

  private readonly enviarResultadoFinal = (): void => {
    if (this.state !== 'dead' || this.resultadoEnviado) return;
    this.resultadoEnviado = true;
    this.bridge.sendGameOver({
      runId: this.runId,
      score: this.score,
      durationMs: Math.round(this.seconds * 1000),
      meta: { kills: this.run.kills, distanceM: distanceM(this.run) },
    });
  };

  private die(inimigo: string, chefe = false): void {
    if (this.state === 'dead') return;
    this.rotaDaUltimaPartidaPerdida = this.rota;
    this.soltarAcelerador();
    this.state = 'dead';
    this.videosDaRota.limpar();
    this.etapaPlanejada = -1;
    this.acelerouNaFase = false;
    this.proximoPercurso = undefined;
    this.animacaoLetreiro?.stop();
    this.animacaoLetreiro = undefined;
    this.letreiro.setVisible(false);
    this.orla?.pausar();
    this.audio.pause();
    this.audio.play('derrota');
    this.toggleHelp(false);
    this.gestos.clear();
    this.jumpPointers.clear();
    this.duckPointers.clear();
    this.sprite.setTint(0xff5a5a).setAlpha(1);
    this.cameras.main.shake(250, 0.012);
    this.updateHud();
    if (!this.podeContinuar()) this.enviarResultadoFinal();
    const arte = 'derrota_' + inimigo;
    if (!this.textures.exists(arte)) {
      this.load.addFile(new ImagemDecodificada(this.load, arte, 'img/derrotas/' + inimigo + '.webp'));
      if (!this.load.isLoading()) this.load.start();
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.textures.exists(arte)) this.textures.remove(arte);
    });
    this.time.delayedCall(600, () => this.showGameOver(inimigo, chefe));
  }

  private showGameOver(inimigo: string, chefe = false): void {
    this.overShown = true;
    // Tela padrão dos jogos Flix (fliperama). O botão de recomeçar é sempre o do jogo; a mensagem `restart` do hub continua valendo.
    const k = this.run.kills;
    const arte = 'derrota_' + inimigo;
    const ilustracao = this.textures.exists(arte) ? this.add.image(0, 0, arte) : this.add.image(0, 0, this.textures.exists('pose_' + inimigo) ? 'pose_' + inimigo : inimigo);
    telaFimDeJogo(this, {
      ilustracaoDireita: ilustracao,
      largura: GAME_W,
      altura: GAME_H,
      pontos: this.score,
      linhas: [{ texto: `${distanceM(this.run)} m · ${k} ${k === 1 ? 'ABATE' : 'ABATES'}` }, { texto: `${this.moedasDaCorrida} MOEDAS` }],
      px: { titulo: 3.5, pontos: 6, texto: 2, botao: 2.5 },
      depth: DEPTH.over,
      continuacao: this.podeContinuar() ? {
        detalhe: 'COM 1 VIDA / -50% DOS PONTOS',
        aoEscolher: painel => this.continuarFase(painel, chefe),
      } : undefined,
      onReiniciar: () => {
        this.enviarResultadoFinal();
        this.goMenu();
      },
    });
    if (this.textures.exists(arte)) {
      apoiarDerrota(this, ilustracao, inimigo);
    } else {
      // Em rede lenta, o placar e o reinício ficam disponíveis enquanto a arte chega.
      const evento = 'filecomplete-image-' + arte;
      const aplicar = () => {
        ilustracao.setTexture(arte);
        ilustracao.setScale(Math.min(GAME_W * .44 / ilustracao.width, GAME_H * .76 / ilustracao.height));
        apoiarDerrota(this, ilustracao, inimigo);
      };
      this.load.once(evento, aplicar);
      ilustracao.once(Phaser.GameObjects.Events.DESTROY, () => this.load.off(evento, aplicar));
    }
  }

  private continuarFase(painel: Phaser.GameObjects.Container, chefe: boolean): void {
    const custo = custoDeContinuar(this.run);
    if (!painel.active || this.state !== 'dead' || this.resultadoEnviado) return;
    this.continuou = true;
    this.state = 'playing';
    this.overShown = false;
    painel.destroy();
    this.run.descontoContinuacoes += custo;
    this.melhorias.vida = 1;
    this.protecaoRestante = 1.5;
    this.reacaoRestante = 0;
    Object.assign(this.player, { y: 0, vy: 0, ducking: false, thrusting: false });
    this.sprite.setVisible(true).setAlpha(1).clearTint();
    this.shadow.setVisible(true);
    this.jumpBuffer = this.slideT = this.getupT = this.landT = 0;
    this.firePressed = this.toqueSoco = this.wasAir = false;
    if (chefe) this.comecarDuelo();
    else this.updatePlayerSprite(0);
    this.updateHud();
    const perda = hudText(this, MARGEM_X, 45, '-' + custo + ' PONTOS', 2)
      .setTint(0xff6477).setDepth(DEPTH.hud + 1);
    this.tweens.add({ targets: perda, x: perda.x + 24, alpha: 0, delay: 450, duration: 850,
      onComplete: () => perda.destroy() });

  }

  // ---- HUD ----------------------------------------------------------------------------------------------------------

  private updateHud(): void {
    const r = this.run;
    this.hudScore.setText(String(this.score).padStart(4, '0')); // o x3 da energia aparece na barra dela
    this.hudMult.setVisible(false); // o x3 agora aparece na barra da energia
    this.hudKills.setText(String(r.kills));
    const vidas = this.melhorias.vida;
    const agrupadas = vidas > this.coracoes.length;
    this.coracoes.forEach((coracao, i) => coracao.setVisible(agrupadas ? i === 0 : i < vidas));
    this.contadorVidas.setVisible(agrupadas);
    if (agrupadas) this.contadorVidas.setText('x' + vidas);
    this.hudDano.setText('DANO DO SOCO ' + danoSoco(this.melhorias.soco));
    this.hudDist.setText(`${distanceM(r)} m`);
    this.botaoAcelerar?.setVisible(this.emCorrida())
      .setAlpha(this.dedoAcelerador?.isDown ? 1 : .85);
    this.fireBtn.setVisible(this.state === 'playing' && !this.duelo && r.gunAmmo > 0);

    const left: Record<BarId, { ms: number; max: number }> = {
      jet: { ms: this.duelo ? this.jetReservado : this.player.jetMs, max: cargaJet(this.melhorias.router) },
      energy: { ms: r.energyMs, max: cargaEnergia(this.melhorias.energy) },
      gun: { ms: r.gunAmmo, max: cargaArma(this.melhorias.gun) },
    };
    let row = 0;
    for (const b of this.bars) {
      const info = left[b.id];
      const on = info.ms > 0;
      for (const o of [b.icon, b.g, b.label]) o.setVisible(on);
      if (!on) continue;
      const y = LINHA_Y + row * LINHA_H;
      row++;
      const segundos = Math.ceil(info.ms / 1000);
      b.icon.setY(y);
      b.label.setY(y).setText(b.id === 'gun' ? `${info.ms} ${info.ms === 1 ? 'TIRO' : 'TIROS'}` : b.id === 'energy' ? `x3 · ${segundos}s` : `${segundos}s`);
      if (b.id === 'jet' && this.duelo) b.label.setText('PROTEÇÃO');
      const total = b.id === 'gun' ? info.max : GOMOS;
      const cheios = b.id === 'gun' ? info.ms : Math.ceil(info.ms / info.max * total);
      const warn = info.ms < (b.id === 'jet' ? JETPACK_WARN_MS : b.id === 'gun' ? 3 : 2000) && Math.floor(this.animT * 8) % 2 === 0;
      const desenho = `${y}|${cheios}|${total}|${warn}`;
      if (desenho === b.desenho) continue; // só redesenha quando muda
      b.desenho = desenho;
      const cor = warn ? 0xff4a5a : BARS.find((x) => x.id === b.id)!.color;
      const g = b.g.clear();
      g.fillStyle(0x0b1530, 1).fillRect(BAR_X - 3, y - 9, BAR_W + 6, 18); // contorno
      if (total > BAR_W / 3) {
        // Em partidas longas o contador numérico continua exato, mesmo sem espaço para uma divisão por tiro.
        g.fillStyle(0x2a3550).fillRect(BAR_X, y - 6, BAR_W, 12);
        g.fillStyle(cor).fillRect(BAR_X, y - 6, BAR_W * cheios / total, 12);
      } else {
        const passo = (BAR_W + GOMO_GAP) / total;
        const gap = Math.min(GOMO_GAP, passo / 3);
        for (let i = 0; i < total; i++) {
          const x = BAR_X + i * passo;
          g.fillStyle(i < cheios ? cor : 0x2a3550).fillRect(x, y - 6, passo - gap, 12);
          if (i < cheios) g.fillStyle(0xffffff, .35).fillRect(x, y - 6, passo - gap, 3);
        }
      }
    }
    this.toast.setY(LINHA_Y + Math.max(1, row) * LINHA_H - 2);
  }

}
