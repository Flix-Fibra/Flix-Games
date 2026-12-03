import Phaser from 'phaser';
import { hudText } from '@flix/game-kit/src/phaserHud';
import { GAME_W, GROUND_Y, SPRITE_ANCHOR, SPRITE_SCALE } from './theme';
import { ajustarCamera } from './camera';
import { GolpeFinal } from './efeitosChefe';
import { HudChefe } from './hudChefe';
import { hitbox, onGround, type Player } from './logic';
import {
  ATAQUES_POR_RODADA, atingiu, dificuldade, ESCALA_CHEFE, NOMES_CHEFES, PE_NO_GIF, poseDeEspera,
  posicaoDaArena, QUADROS, QUADRO_DISPARO, quadroDoAtaque, ritmoAtaque, sortearAtaque, TEMPO_QUADRO, type Ataque,
} from './progressaoChefes';

type Fase = 'entrada' | 'ataque' | 'vulneravel' | 'soco';
const JANELA_DO_SOCO = 5;

export class DueloChefe {
  readonly inimigo: Phaser.GameObjects.Sprite;
  readonly nivel: ReturnType<typeof dificuldade>;
  fase: Fase = 'entrada';
  desviados = 0;
  socosDados = 0;
  private ataque?: Ataque;
  private ritmo?: ReturnType<typeof ritmoAtaque>;
  private repeticoes = 0;
  private acertouJulya = false;
  private tempo = 0;
  private quadro = 0;
  private tempoGuarda = 0;
  private descida = 0;
  private tempoParaLevantar = 0;
  private readonly arena: ReturnType<typeof posicaoDaArena>;
  private readonly faixa: Phaser.Textures.CanvasTexture;
  private readonly topo = GROUND_Y - PE_NO_GIF * ESCALA_CHEFE;
  private readonly sombra: Phaser.GameObjects.Ellipse;
  private readonly efeito: Phaser.GameObjects.Graphics;
  private readonly dica: Phaser.GameObjects.BitmapText;
  private readonly hud: HudChefe;
  private golpe?: GolpeFinal;
  private readonly fundo: Phaser.GameObjects.Rectangle;
  private readonly placa: Phaser.GameObjects.Rectangle;

  constructor(private readonly scene: Phaser.Scene, numero: number, private readonly rng: () => number,
    private readonly danoDoSoco = 1) {
    this.nivel = dificuldade(numero);
    this.arena = posicaoDaArena(GAME_W, this.nivel.chefe);
    const largura = Math.ceil((this.arena.direita - this.arena.esquerda) / ESCALA_CHEFE) + 1;
    this.faixa = scene.textures.createCanvas('faixa-chefe-' + Phaser.Utils.String.UUID(), largura, 240)!;
    this.faixa.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.fundo = scene.add.rectangle(GAME_W / 2, GROUND_Y / 2, GAME_W + 20, GROUND_Y + 200, 0x10152d, .23).setDepth(4);
    this.sombra = scene.add.ellipse(this.arena.centroChefe, GROUND_Y + 2, 115, 13, 0x100d20, .28).setDepth(5).setVisible(false);
    this.inimigo = scene.add.sprite(this.arena.origemChefe, this.topo, this.nivel.chefe + '-entrada', '0')
      .setOrigin(0).setScale(ESCALA_CHEFE).setDepth(11);
    this.efeito = scene.add.graphics().setDepth(14);
    this.placa = scene.add.rectangle(GAME_W / 2, 226, 320, 40, 0x101325, .86).setDepth(54).setVisible(false);
    this.dica = hudText(scene, GAME_W / 2, 226, '', 2.5).setOrigin(.5).setDepth(55).setVisible(false);
    const cabeca = this.topo + poseDeEspera(this.nivel.chefe).topo * ESCALA_CHEFE;
    this.hud = new HudChefe(scene, NOMES_CHEFES[this.nivel.chefe], this.arena.centroChefe, cabeca, this.nivel.socos);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.liberarFaixa, this);
  }

  private liberarFaixa(): void {
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.liberarFaixa, this);
    this.scene.textures.remove(this.faixa.key);
  }

  private pintarAtaque(quadro: number): void {
    const frame = this.scene.textures.getFrame(this.nivel.chefe + '-' + this.ataque, String(quadro))!;
    const { trajetoria: limites } = frame.customData as { trajetoria: [number, number][] };
    const tela = this.faixa;
    const ctx = tela.getContext();
    const direitaNoQuadro = frame.x + frame.cutWidth;
    const espaco = Math.round((this.arena.direita - this.arena.esquerda) / ESCALA_CHEFE) - direitaNoQuadro;
    ctx.clearRect(0, 0, tela.width, tela.height);
    ctx.imageSmoothingEnabled = false;
    // Os pesos vêm da arte: o corpo e os projéteis apenas transladam. O espaço
    // adicional entra nos vãos transparentes ou nos trechos extensíveis de cabo/raio.
    for (let i = 1; i < limites.length; i++) {
      const [x0, peso0] = limites[i - 1]!;
      const [x1, peso1] = limites[i]!;
      const a = x0 + Math.round(espaco * peso0 / 1000);
      const b = x1 + Math.round(espaco * peso1 / 1000);
      ctx.drawImage(frame.source.image as CanvasImageSource,
        frame.cutX + x0 - frame.x, frame.cutY, x1 - x0, frame.cutHeight,
        a, frame.y, b - a, frame.cutHeight);
    }
    tela.refresh();
  }

  private iniciarAtaque(): void {
    this.acertouJulya = false;
    const ataque = sortearAtaque(this.ataque, this.repeticoes, this.rng);
    this.repeticoes = ataque === this.ataque ? this.repeticoes + 1 : 1;
    this.ataque = ataque;
    this.ritmo = ritmoAtaque(this.nivel.chefe, ataque, this.nivel.velocidade);
    this.quadro = 0;
    this.tempo = 0;
    this.fase = 'ataque';
    this.sombra.setVisible(true);
    this.pintarAtaque(0);
    this.inimigo.setTexture(this.faixa.key).clearTint()
      .setOrigin(0).setPosition(this.arena.esquerda, this.topo).setAngle(0);
  }

  private abrirGuarda(): void {
    const chefe = this.nivel.chefe;
    const pose = poseDeEspera(chefe);
    this.fase = 'vulneravel';
    this.tempo = 0;
    this.inimigo.setTexture('pose_' + chefe).setOrigin(.5)
      .setPosition(this.arena.centroChefe, this.topo + pose.y * ESCALA_CHEFE).setTint(0xffdc90);
    this.placa.setVisible(true);
    this.dica.setTint(0xffdf68).setVisible(true);
    this.mostrarPrazo(JANELA_DO_SOCO);
    this.placa.setSize(this.dica.width + 32, 40);
  }

  private mostrarPrazo(segundos: number): void {
    const comando = this.scene.sys.game.device.input.touch ? 'TOQUE' : 'ESPAÇO';
    this.dica.setText(`${comando} PARA SOCAR  ${segundos}s`);
  }

  pintarJulya(dt: number, jogador: Player, julya: Phaser.GameObjects.Image, sombra: Phaser.GameObjects.Ellipse): boolean {
    const chao = onGround(jogador);
    if (jogador.ducking) {
      this.descida = Math.min(1, this.descida + dt / .27);
      this.tempoParaLevantar = .14;
    } else if (chao && this.tempoParaLevantar > 0) {
      const restante = Math.max(0, this.tempoParaLevantar - dt);
      this.descida *= restante / this.tempoParaLevantar;
      this.tempoParaLevantar = restante;
    } else {
      this.descida = this.tempoParaLevantar = 0;
    }

    if (this.descida > 0 || jogador.ducking) {
      const quadro = 3 + Math.min(3, Math.floor(this.descida * 3 + 1e-6));
      julya.setTexture('pl_duelo', quadro).setOrigin(.5, 246 / 256);
      this.tempoGuarda = 0;
    } else if (chao) {
      this.tempoGuarda = (this.tempoGuarda + dt) % 1.03;
      const quadro = this.tempoGuarda < .28 ? 0 : this.tempoGuarda < .51 ? 1 : this.tempoGuarda < .8 ? 2 : 1;
      julya.setTexture('pl_duelo', quadro).setOrigin(.5, 246 / 256);
    } else {
      const pose = jogador.vy > 0 ? 'jump' : 'fall';
      julya.setTexture('pl_' + pose).setOrigin(SPRITE_ANCHOR[pose]!, 1);
    }
    julya.setPosition(this.arena.xJulya, GROUND_Y - jogador.y).setScale(SPRITE_SCALE).setFlipX(false).setAlpha(1);
    const escala = Math.max(.35, 1 - jogador.y / 420);
    sombra.setX(this.arena.xJulya).setScale(escala).setAlpha(.32 * escala);
    return chao && !jogador.ducking && this.tempoParaLevantar > 0;
  }

  atualizar(dt: number, jogador: Player, julya: Phaser.GameObjects.Image, sombraJulya: Phaser.GameObjects.Ellipse,
    socar: boolean, som: (golpe: Ataque | 'soco') => void, levantando = false,
    absorverImpacto?: () => boolean): 'continua' | 'derrota' | 'vitoria' {
    this.tempo += dt;
    this.hud.avancar(dt);
    const g = this.efeito.clear();
    if (this.fase === 'soco') {
      if (this.golpe!.desenhar(this.tempo, g, julya, sombraJulya, this.inimigo, this.sombra, () => {
        this.socosDados = Math.min(this.nivel.socos, this.socosDados + this.danoDoSoco);
        this.hud.definirVida(this.nivel.socos - this.socosDados);
        som('soco');
      })) {
        julya.setDepth(10).setAngle(0);
        ajustarCamera(this.scene);
        if (this.socosDados >= this.nivel.socos) return 'vitoria';
        this.golpe = undefined;
        Object.assign(jogador, { y: 0, vy: 0, ducking: false, thrusting: false });
        this.iniciarAtaque();
        this.pintarJulya(0, jogador, julya, sombraJulya);
      }
      return 'continua';
    }
    if (this.fase === 'vulneravel') {
      if (this.tempo >= JANELA_DO_SOCO) {
        this.placa.setVisible(false);
        this.dica.setVisible(false);
        this.desviados = this.socosDados = 0;
        this.hud.definirVida(this.nivel.socos);
        this.ataque = undefined;
        this.repeticoes = 0;
        this.iniciarAtaque();
        return 'continua';
      }
      this.mostrarPrazo(Math.ceil(JANELA_DO_SOCO - this.tempo));
      this.inimigo.setAngle(Math.sin(this.tempo * 7) * 3);
      if (socar) {
        this.descida = this.tempoParaLevantar = this.tempoGuarda = 0;
        this.fase = 'soco';
        this.golpe = new GolpeFinal(julya, this.inimigo, false, this.socosDados + this.danoDoSoco >= this.nivel.socos, this.hud.topo);
        this.placa.setVisible(false);
        this.dica.setVisible(false);
        this.tempo = 0;
      }
      return 'continua';
    }
    const atual = this.fase === 'ataque' ? quadroDoAtaque(this.tempo, this.ritmo!) : Math.floor(this.tempo / TEMPO_QUADRO);
    const visivel = Math.min(QUADROS - 1, atual);
    if (this.fase === 'ataque') {
      if (this.quadro < QUADRO_DISPARO && visivel >= QUADRO_DISPARO) som(this.ataque!);
      const agachada = levantando || jogador.ducking;
      const box = hitbox(levantando ? { ...jogador, ducking: true } : jogador, this.arena.xJulya);
      for (let i = Math.min(this.quadro + 1, visivel); i <= visivel; i++) {
        if (!this.acertouJulya && atingiu(this.nivel.chefe, this.ataque!, i, agachada, box.y0, box.y1)) {
          if (absorverImpacto?.()) {
            this.acertouJulya = true;
            break;
          }
          if (this.quadro !== i) this.pintarAtaque(i);
          return 'derrota';
        }
      }
    }
    if (this.fase === 'entrada') this.inimigo.setFrame(String(visivel));
    else if (this.quadro !== visivel) this.pintarAtaque(visivel);
    this.quadro = visivel;
    if (atual >= QUADROS) {
      if (this.fase === 'ataque' && !this.acertouJulya && ++this.desviados % ATAQUES_POR_RODADA === 0) this.abrirGuarda();
      else this.iniciarAtaque();
    }
    return 'continua';
  }

  destroy(): void {
    this.inimigo.destroy();
    this.sombra.destroy();
    this.efeito.destroy();
    this.fundo.destroy();
    this.placa.destroy();
    this.dica.destroy();
    this.hud.destruir();
    this.liberarFaixa();
  }
}

