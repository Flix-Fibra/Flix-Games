import Phaser from 'phaser';
import { ImagemDecodificada } from './imagemDecodificada';
import type { PreparacaoDeVideos } from './preparacaoDeVideos';
import { urlDoRecurso } from './recursosVersionados';
import { RENDER } from './camera';
import { GAME_H, GAME_W, GROUND_Y, extensaoDaCorrida } from './theme';

// Enquadramento do filme sobre o panorama de 5580 x 540. O ponto fixo é a calçada onde Júlia pisa.
const MARGEM_PANORAMA = 92;
const zoom = () => (GAME_W + extensaoDaCorrida()) / (3 * LARGURA_TRECHO - 2 * MARGEM_PANORAMA);
const DURACAO = 22;
const LARGURA_TRECHO = 1860;
const PISTA = [
  { nome: 'taxi', inicio: -205, velocidade: 395, base: 534, eixos: [84, 282], eixoY: 125, raio: 28 },
  { nome: 'van', inicio: 7530, velocidade: -167, base: 527, eixos: [134, 322], eixoY: 158, raio: 33 },
  { nome: 'hatch', inicio: -2450, velocidade: 420, base: 536, eixos: [63, 248], eixoY: 105, raio: 28 },
] as const;

const diretorios = { rj: 'orla', es: 'capixaba', sp: 'paulista', pe: 'pernambuco', pi: 'piaui', rr: 'roraima', sc: 'catarinense', am: 'amazonas', ba: 'bahia', ce: 'ceara' } as const;
type EstadoPanoramico = keyof typeof diretorios;
export function estadoPanoramico(key: string): EstadoPanoramico | undefined {
  if (key === 'cen_rj') return 'rj';
  if (key === 'cen_es') return 'es';
  if (key === 'cen_sp') return 'sp';
  if (key === 'cen_pe') return 'pe';
  if (key === 'cen_pi') return 'pi';
  if (key === 'cen_rr') return 'rr';
  if (key === 'cen_sc') return 'sc';
  if (key === 'cen_am') return 'am';
  if (key === 'cen_ba') return 'ba';
  if (key === 'cen_ce') return 'ce';
}
const PISTA_ES = [
  { ...PISTA[2], inicio: -640, velocidade: 465 },
  { ...PISTA[1], inicio: 5370, velocidade: -160 },
] as const;

const PISTA_SP = [
  { nome: 'onibus', inicio: -850, velocidade: 440, base: 533, eixos: [177, 500], eixoY: 166, raio: 30 },
  { ...PISTA[1], inicio: 4440, velocidade: -158 },
  { ...PISTA[2], inicio: -4540, velocidade: 475 },
] as const;

export function carregarOrla(scene: Phaser.Scene): void {
  const dir = 'img/cenarios/orla/';
  scene.load.image('rj_panorama', 'img/cenarios/rj-panorama.webp');
  for (const uf of ['es', 'sp', 'pe', 'pi', 'rr', 'sc', 'am', 'ba', 'ce'] as const) {
    const pasta = 'img/cenarios/' + diretorios[uf] + '/';
    scene.load.image(uf + '_panorama', pasta + 'panorama.webp');
  }
  scene.load.image('sp_onibus', 'img/cenarios/paulista/onibus.webp');
  scene.load.image('sp_roda_onibus', 'img/cenarios/paulista/onibus-roda.webp');
  for (const { nome } of PISTA) {
    scene.load.image('rj_' + nome, dir + nome + '.webp');
    scene.load.image('rj_roda_' + nome, dir + nome + '-roda.webp');
  }
}

const chavesDetalhe = Object.keys(diretorios).flatMap(uf => [0, 1, 2].map(i => uf + '_detalhes_' + i));

/** Somente a paisagem atual e a próxima precisam das camadas de alta definição. */
export class DetalhesDaRota {
  private readonly usados = new Set<string>();
  private etapa = -1;

  constructor(private readonly scene: Phaser.Scene) {
    scene.load.on(Phaser.Loader.Events.FILE_COMPLETE, this.aoCarregar, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.load.off(Phaser.Loader.Events.FILE_COMPLETE, this.aoCarregar, this);
      this.usados.clear();
      this.liberarAnteriores();
    });
  }

  private aoCarregar(key: string): void {
    if (chavesDetalhe.includes(key) && !this.usados.has(key)) this.scene.textures.remove(key);
  }

  private liberarAnteriores(): void {
    for (const key of chavesDetalhe) {
      if (!this.usados.has(key) && this.scene.textures.exists(key)) this.scene.textures.remove(key);
    }
  }

  preparar(etapa: number, atual: string, proxima: string): void {
    if (etapa === this.etapa) return;
    this.etapa = etapa;
    this.usados.clear();
    this.carregar([atual, proxima]);
    this.liberarAnteriores();
  }

  anteciparAposArena(cenario: string): void {
    // A fase depois da próxima será solicitada no corte da vitória. Antecipe-a
    // durante a entrada na arena somente quando há lugar para suas três faixas.
    if (this.usados.size <= 3) this.carregar([cenario]);
  }

  private carregar(cenarios: string[]): void {
    let carregar = false;
    for (const cenario of cenarios) {
      const uf = estadoPanoramico(cenario);
      if (!uf) continue;
      for (let i = 0; i < 3; i++) {
        const key = uf + '_detalhes_' + i;
        if (this.usados.has(key)) continue;
        this.usados.add(key);
        if (!this.scene.textures.exists(key)) {
          this.scene.load.addFile(new ImagemDecodificada(this.scene.load, key, 'img/cenarios/' + diretorios[uf] + '/detalhes-' + i + '.webp'));
          carregar = true;
        }
      }
    }
    if (carregar && !this.scene.load.isLoading()) this.scene.load.start();
  }
}

function posicaoPanorama(progresso: number): number {
  return -MARGEM_PANORAMA * zoom() - progresso * extensaoDaCorrida();
}

function panoramaOrla(scene: Phaser.Scene, estado: EstadoPanoramico) {
  return scene.add.image(posicaoPanorama(0), GROUND_Y, estado + '_panorama')
    .setOrigin(0, GROUND_Y / GAME_H).setScale(2 * zoom());
}

// Cada faixa cobre 1860 unidades da orla e traz dois pixels de margem contra vazamento de cor.
const MARGEM = 2;
const FILME_HD = { arquivo: 'ambiente-hd.mp4', largura: 2494, altura: 563, passo: 568 };
const FILME_COMPACTO = { arquivo: 'ambiente.mp4', largura: 1488, altura: 336, passo: 340 };
const FILME_ES = { arquivo: 'ambiente.mp4', largura: 1860, altura: 172, passo: 176 };
const FILME_SP = { arquivo: 'ambiente.mp4', largura: 1860, altura: 268, passo: 272 };
const FILME_AM = { arquivo: 'ambiente.mp4', largura: 1860, altura: 434, passo: 438 };
const FILME_RR = { arquivo: 'ambiente.mp4', largura: 1860, altura: 336, passo: 340 };
const FORMATOS = { es: FILME_ES, sp: FILME_SP, pe: FILME_ES, pi: FILME_ES, rr: FILME_RR, sc: FILME_RR, am: FILME_AM, ba: FILME_AM, ce: FILME_AM } as const;
const TEMPO_ENTRADA_CAMADA_MS = 140;

function formatoPanoramico(scene: Phaser.Scene, estado: EstadoPanoramico) {
  if (estado !== 'rj') return FORMATOS[estado];
  const renderer = scene.game.renderer;
  const compacto = RENDER === 1 || renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer && renderer.getMaxTextureSize() < FILME_HD.largura + MARGEM * 2;
  return compacto ? FILME_COMPACTO : FILME_HD;
}

export function arquivoPanoramico(scene: Phaser.Scene, estado: EstadoPanoramico): string {
  return 'img/cenarios/' + diretorios[estado] + '/' + formatoPanoramico(scene, estado).arquivo;
}

interface Veiculo {
  grupo: Phaser.GameObjects.Container;
  rodas: Phaser.GameObjects.Image[];
  largura: number;
}

export class CenarioPanoramico {
  private readonly panorama: Phaser.GameObjects.Image;
  private readonly filme: Phaser.GameObjects.Video;
  private readonly faixas: Phaser.GameObjects.Image[] = [];
  private readonly detalhes: (Phaser.GameObjects.Image | undefined)[] = [];
  private readonly inicioDetalhe: number[] = [];
  private inicioFilme = 0;
  private readonly trafego: Veiculo[];
  private readonly pista: typeof PISTA | typeof PISTA_ES | typeof PISTA_SP | readonly [];
  private readonly aves?: Phaser.GameObjects.Graphics;
  private rodando = false;
  private progresso = 0;
  private tempoParado = 0;

  constructor(private readonly scene: Phaser.Scene, profundidadeTrafego: number, readonly estado: EstadoPanoramico, private aguardandoEntrada = false, preparacao?: PreparacaoDeVideos) {
    this.panorama = panoramaOrla(scene, estado);
    this.pista = ({ rj: PISTA, es: PISTA_ES, sp: PISTA_SP, pe: PISTA_ES, pi: [], rr: [], sc: [], am: [], ba: [], ce: [] } as const)[estado];
    if (estado !== 'rj') this.aves = scene.add.graphics().setDepth(3).setScale(zoom()).setVisible(!aguardandoEntrada);
    this.trafego = this.pista.map(pista => {
      const prefixo = pista.nome === 'onibus' ? 'sp_' : 'rj_';
      const carro = scene.add.image(0, 0, prefixo + pista.nome).setOrigin(0, 1);
      const sombra = scene.add.ellipse(carro.width / 2, -1, carro.width * .92, 8, 0x231c23, .35);
      const rodas = pista.eixos.map(x => scene.add.image(x, pista.eixoY - carro.height, prefixo + 'roda_' + pista.nome));
      const grupo = scene.add.container(0, GROUND_Y + (pista.base - GROUND_Y) * zoom(), [sombra, carro, ...rodas])
        .setDepth(profundidadeTrafego).setScale(.5 * zoom());
      return { grupo, rodas, largura: carro.width * grupo.scaleX };
    });
    this.posicionarFaixas();
    this.posicionarTrafego(0);
    const formato = formatoPanoramico(scene, estado);
    const topoFilme = { rj: 0, es: 275, sp: 174, pe: 275, pi: 275, rr: 64, sc: 64, am: 0, ba: 0, ce: 0 }[estado];
    const arquivo = arquivoPanoramico(scene, estado);
    this.filme = preparacao?.usar(arquivo) ?? scene.add.video(0, 0).loadURL(urlDoRecurso(arquivo), true, 'anonymous');
    this.filme.setPosition(0, 0).setVisible(false);
    this.filme.once(Phaser.GameObjects.Events.VIDEO_TEXTURE, (_video: Phaser.GameObjects.Video, textura: Phaser.Textures.Texture) => {
      this.inicioFilme = scene.time.now;
      for (let i = 0; i < 3; i++) {
        const frame = 'faixa_' + i;
        textura.add(frame, 0, MARGEM, i * formato.passo + MARGEM, formato.largura, formato.altura);
        this.faixas.push(scene.add.image(0, GROUND_Y * (1 - zoom()) + topoFilme * zoom(), textura.key, frame)
          .setOrigin(0).setDepth(1).setScale(LARGURA_TRECHO / formato.largura * zoom()));
      }
      this.posicionarFaixas();
    });
    this.filme.on(Phaser.GameObjects.Events.VIDEO_ERROR, (_clip: Phaser.GameObjects.Video, erro?: DOMException) => {
      // Uma pausa durante play() pode cancelar a promessa sem invalidar o vídeo ou as faixas já criadas.
      if (erro?.name === 'AbortError') {
        this.rodando = false;
        return;
      }
      for (const faixa of this.faixas.splice(0)) faixa.destroy();
      this.panorama.setVisible(!this.aguardandoEntrada);
    });
    this.filme.once(Phaser.GameObjects.Events.DESTROY, () => {
      for (const faixa of this.faixas.splice(0)) faixa.destroy();
      const key = this.filme.videoTexture?.key;
      if (key && scene.textures.exists(key)) scene.textures.remove(key);
    });
    this.filme.setLoop(true);
    if (this.filme.video) this.filme.video.autoplay = false;
    this.pausar();
  }

  exibirEntrada(): void {
    this.aguardandoEntrada = false;
    this.aves?.setVisible(true);
    this.posicionarFaixas();
  }

  private posicionarFaixas(): void {
    const largura = LARGURA_TRECHO * zoom();
    const agora = this.scene.time.now;
    const alphaFilme = Math.min(1, (agora - this.inicioFilme) / TEMPO_ENTRADA_CAMADA_MS);
    let precisaPanorama = false;
    for (let i = 0; i < 3; i++) {
      const key = this.estado + '_detalhes_' + i;
      if (!this.detalhes[i] && this.scene.textures.exists(key)) {
        this.inicioDetalhe[i] = agora;
        this.detalhes[i] = this.scene.add.image(0, GROUND_Y, key).setOrigin(0, GROUND_Y / GAME_H)
          .setDepth(2).setDisplaySize(largura, GAME_H * zoom());
      }
      const x = this.panorama.x + i * largura;
      const visivel = !this.aguardandoEntrada && x < GAME_W && x + largura > 0;
      const detalhe = this.detalhes[i];
      const faixa = this.faixas[i];
      detalhe?.setX(x).setVisible(visivel);
      faixa?.setX(x).setVisible(visivel);
      if (!visivel) continue;
      const alphaDetalhe = detalhe ? Math.min(1, (agora - this.inicioDetalhe[i]!) / TEMPO_ENTRADA_CAMADA_MS) : 0;
      detalhe?.setAlpha(alphaDetalhe);
      faixa?.setAlpha(alphaFilme);
      // O panorama cobre as janelas transparentes do detalhe até que o vídeo as preencha.
      if (alphaDetalhe < 1 || !faixa || alphaFilme < 1) precisaPanorama = true;
    }
    this.panorama.setVisible(precisaPanorama);
  }

  private posicionarTrafego(progresso: number): void {
    for (let i = 0; i < this.trafego.length; i++) {
      const { grupo, rodas, largura } = this.trafego[i]!;
      const pista = this.pista[i]!;
      const distancia = pista.velocidade * DURACAO * progresso;
      const x = this.panorama.x + (pista.inicio + distancia) * zoom();
      grupo.setX(x).setVisible(!this.aguardandoEntrada && x < GAME_W && x + largura > 0);
      if (grupo.visible) for (const roda of rodas) roda.rotation = 2 * distancia / pista.raio;
    }
  }

  private posicionarAves(progresso: number): void {
    const aves = this.aves;
    if (!aves) return;
    aves.clear().setPosition(this.panorama.x, GROUND_Y * (1 - zoom()));
    const tempo = DURACAO * progresso;
    for (const [inicio, altura, velocidade, quantidade] of [[470, 99, 55, 3], [3410, 124, -36, 2], [4330, 110, 32, 3]] as const) {
      for (let i = 0; i < quantidade; i++) {
        const x = inicio + tempo * velocidade + i * 21;
        const fase = tempo * 5.3 + i * 2;
        const y = altura + Math.sin(tempo + i) * 4 + i * 6;
        const ponta = y - 2.5 - 2.5 * Math.sin(fase);
        aves.lineStyle(1.6, 0x354456, .9).beginPath().moveTo(x - 6, ponta)
          .lineTo(x - 2, y - 1).lineTo(x, y + 1).lineTo(x + 3, y - 1).lineTo(x + 7, ponta).strokePath();
      }
    }
  }

  deslocamentoDoPiso(referencia: 0 | 1): number {
    return this.panorama.x - posicaoPanorama(referencia);
  }

  posicionar(progresso: number, velocidade: number, percorrer: boolean): void {
    this.progresso = progresso;
    this.panorama.x = posicaoPanorama(progresso);
    this.posicionarFaixas();
    this.posicionarTrafego(progresso + this.tempoParado / DURACAO);
    this.posicionarAves(progresso + this.tempoParado / DURACAO);
    const media = this.filme.video;
    if (!media) return;
    if (percorrer && !this.rodando) {
      this.rodando = true;
      this.filme.setPaused(false);
    }
    if (percorrer && Number.isFinite(media.duration)) {
      // A câmera já acompanha a distância real. O filme anima as faixas da
      // paisagem e só precisa de até 60 quadros/s, inclusive com D pressionado.
      const taxa = Phaser.Math.Clamp(media.duration * velocidade, .5, 2);
      if (Math.abs(taxa - media.playbackRate) >= .05) this.filme.setPlaybackRate(taxa);
    }
  }

  animarPortal(_lado: 'inicio' | 'fim', dt: number): void {
    if (!this.rodando) {
      this.rodando = true;
      this.filme.setPaused(false);
    }
    this.posicionarFaixas();
    if (this.filme.video && this.filme.video.playbackRate !== 1) this.filme.setPlaybackRate(1);
    if (this.filme.video?.ended) this.filme.play(true);
    this.tempoParado += dt;
    const tempo = this.progresso + this.tempoParado / DURACAO;
    this.posicionarTrafego(tempo);
    this.posicionarAves(tempo);
  }

  pausar(): void {
    this.rodando = false;
    this.filme.setPaused(true);
  }

  destroy(): void {
    this.filme.destroy();
    this.panorama.destroy();
    this.aves?.destroy();
    for (const detalhe of this.detalhes) detalhe?.destroy();
    for (const { grupo } of this.trafego) grupo.destroy();
  }
}
