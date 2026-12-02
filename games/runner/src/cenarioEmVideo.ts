import Phaser from 'phaser';
import { PreparacaoDeVideos, tocarPortal } from './preparacaoDeVideos';
import { ImagemDecodificada } from './imagemDecodificada';
import { RENDER } from './camera';
import { SPEED_BASE } from './logic';
import { podeUsarFilmeHD } from './qualidadeDoPercurso';
import paisagens from './paisagensRegistradas.json';
import { GAME_H, GAME_W, GROUND_Y, extensaoDaCorrida } from './theme';

const filmes = {
  comercial: 'comercial/ambiente.mp4',
  rs: 'pampa/estacao.mp4',
  pr: 'pr/ambiente.mp4',
  pa: 'pa/ambiente.mp4',
  df: 'df/ambiente.mp4',
  go: 'go/ambiente.mp4',
  ma: 'ma/ambiente.mp4',
  rn: 'rn/ambiente.mp4',
} as const;
type Filme = keyof typeof filmes;
export function temFilme(id: string): id is Filme {
  return Object.prototype.hasOwnProperty.call(filmes, id);
}
const escala = () => Math.max(GAME_W / 1280, GAME_H / 720);

export function arquivoPortal(estado: Filme, lado: 'inicio' | 'fim'): string {
  return 'img/cenarios/' + filmes[estado].split('/')[0] + '/portal-' + lado + '.mp4';
}

export function arquivoPercurso(estado: Filme, velocidade: number): string {
  const arquivo = filmes[estado];
  const pasta = arquivo.split('/')[0];
  if (velocidade >= SPEED_BASE * 1.6) return 'img/cenarios/' + pasta + '/percurso-rapido.mp4';
  if (RENDER > 1 && podeUsarFilmeHD()) return 'img/cenarios/' + arquivo;
  return 'img/cenarios/' + pasta + '/percurso-leve.mp4';
}

export function carregarFilmes(scene: Phaser.Scene): void {
  scene.load.image('comercial_filme_capa', 'img/cenarios/comercial/capa.webp');
  for (const id of Object.keys(filmes) as Filme[]) {
    scene.load.image(id + '_pista', 'img/pistas/' + id + '.webp');
    paisagens[id].partes.forEach(({ arquivo }, i) => {
      scene.load.addFile(new ImagemDecodificada(scene.load, id + '_reserva_' + i, arquivo));
    });
  }
}

export function capaComercial(scene: Phaser.Scene): Phaser.GameObjects.Image {
  return scene.add.image(GAME_W / 2, GROUND_Y, 'comercial_filme_capa')
    .setOrigin(.5, GROUND_Y / GAME_H).setScale(escala());
}

export class CenarioEmVideo {
  private readonly panorama: Phaser.GameObjects.Container;
  private readonly filme: Phaser.GameObjects.Video;
  private readonly primeiroQuadro: number;
  private lado?: 'inicio' | 'fim';
  private portal?: Phaser.GameObjects.Video;
  private portalPausado = false;
  private readonly pista: Phaser.GameObjects.Image[];
  private progresso = 0;
  private rodando = false;
  private ultimaCorrecao = -Infinity;
  private tempoDaTextura?: number;
  private quadroApresentado = -1;
  private ultimoQuadroEm = 0;
  private ultimaRetomada = -Infinity;
  private quadrosDesdeEspera = 0;
  private inicioDaFusao = 0;

  constructor(private readonly scene: Phaser.Scene, readonly estado: Filme, percurso: string, private readonly preparacao: PreparacaoDeVideos, private aguardandoEntrada = false) {
    const paisagem = paisagens[estado];
    // Os filmes originais têm 1320 quadros. A edição rápida começa na amostra 2.
    this.primeiroQuadro = percurso.endsWith('/percurso-rapido.mp4') ? 2 : 0;
    this.panorama = scene.add.container(0, GROUND_Y).setScale(escala() * 720 / paisagem.altura)
      .setVisible(!aguardandoEntrada);
    paisagem.partes.forEach(({ x }, i) => {
      const parte = scene.add.image(x, 0, estado + '_reserva_' + i).setOrigin(0, GROUND_Y / GAME_H);
      this.panorama.add(parte);
    });
    this.filme = preparacao.usar(percurso).setPosition(GAME_W / 2, GROUND_Y)
      .setOrigin(.5, GROUND_Y / GAME_H).setScale(escala()).setVisible(false);
    if (scene.game.renderer.type === Phaser.WEBGL && typeof VideoFrame !== 'undefined') {
      this.acompanharTextura();
    }
    scene.children.moveAbove(this.filme, this.panorama);
    this.filme.once(Phaser.GameObjects.Events.VIDEO_TEXTURE, () => {
      this.filme.setScale(escala() * 1280 / this.filme.video!.videoWidth);
    });
    this.filme.once(Phaser.GameObjects.Events.DESTROY, () => {
      const textura = this.filme.videoTexture;
      if (textura && scene.textures.exists(textura.key)) scene.textures.remove(textura.key);
    });
    const z = escala();
    const base = GROUND_Y + (GAME_H - GROUND_Y) * (720 * z / GAME_H);
    this.pista = [0, 1].map(i => scene.add.image(i * 2048 * z, base, estado + '_pista')
      .setOrigin(0, 1).setScale(z).setDepth(.5).setVisible(!aguardandoEntrada));
    if (aguardandoEntrada) this.animarPortal('inicio', 0);
  }

  private acompanharTextura(): void {
    const filme = this.filme;
    const apresentar = filme.requestVideoFrame;
    filme.requestVideoFrame = (agora, metadados) => {
      apresentar.call(filme, agora, metadados);
      this.tempoDaTextura = undefined;
      if (filme.requestVideoFrame === apresentar || !filme.video || filme.metadata !== metadados) return;
      try {
        // O decodificador pode avançar entre o aviso e a cópia para a textura.
        // Leia o instante da imagem no mesmo callback que fez o upload WebGL.
        const quadro = new VideoFrame(filme.video);
        const tempo = quadro.timestamp / 1e6;
        quadro.close();
        if (Math.abs(tempo - metadados.mediaTime) < .25) this.tempoDaTextura = tempo;
      } catch {
        filme.requestVideoFrame = apresentar;
      }
    };
  }

  /** No corte da vitória, o primeiro quadro do portal já pode ser apresentado. */
  exibirEntrada(): void {
    this.aguardandoEntrada = false;
    for (const parte of this.pista) parte.setVisible(true);
    this.panorama.setVisible(!this.portal?.videoTexture);
    this.portal?.setVisible(!!this.portal.videoTexture);
    this.animarPortal('inicio', 0);
  }

  posicionar(progresso: number, velocidade: number, percorrer: boolean): void {
    this.progresso = progresso;
    const largura = this.pista[0]!.displayWidth;
    const deslocamento = progresso * extensaoDaCorrida() % largura;
    this.pista.forEach((parte, i) => { parte.x = i * largura - deslocamento; });
    const video = this.filme.video;
    const z = escala();
    const viagem = paisagens[this.estado].distancia * z;
    this.panorama.x = (GAME_W - 1280 * z) / 2 - viagem * progresso;
    if (!video) return;
    const agora = performance.now();
    if (percorrer !== this.rodando) {
      this.rodando = percorrer;
      this.ultimoQuadroEm = agora;
      this.quadrosDesdeEspera = 0;
      if (percorrer) {
        this.fecharPortal();
        this.panorama.setVisible(true);
        this.filme.setVisible(false);
      }
      this.filme.setPaused(!percorrer);
    }
    if (!this.rodando) return;
    // currentTime pode avançar enquanto o Phaser ainda mostra a capa ou uma textura antiga.
    const apresentado = this.tempoDaTextura ?? this.filme.metadata?.mediaTime;
    if (apresentado !== undefined && Number.isFinite(video.duration) && video.duration > 0) {
      // A textura representa a posição da câmera no instante deste quadro do filme.
      // Entre duas decodificações, o Phaser continua deslocando a paisagem com a corrida.
      const posicaoDoQuadro = (apresentado / video.duration * 1320 + this.primeiroQuadro) / 1319;
      this.filme.x = GAME_W / 2 + (posicaoDoQuadro - progresso) * viagem;
    }
    const semQuadro = agora - this.ultimoQuadroEm;
    const limite = Math.max(75, 90 / Math.max(.5, video.playbackRate));
    if (semQuadro > limite) {
      this.quadrosDesdeEspera = 0;
      this.panorama.setVisible(true);
      this.filme.setVisible(false);
    }
    if (apresentado !== undefined && apresentado !== this.quadroApresentado) {
      this.quadroApresentado = apresentado;
      this.ultimoQuadroEm = agora;
      this.quadrosDesdeEspera++;
      const atraso = Math.abs(progresso * video.duration - apresentado);
      if (!this.filme.visible && this.quadrosDesdeEspera >= 3 && atraso <= .35 * video.duration / 22) {
        this.inicioDaFusao = agora;
        this.filme.setAlpha(0).setVisible(true);
      }
    }
    if (this.filme.visible) {
      const alpha = Math.min(1, (agora - this.inicioDaFusao) / 120);
      this.filme.setAlpha(alpha);
      const margem = (this.filme.displayWidth - GAME_W) / 2;
      this.panorama.setVisible(alpha < 1 || Math.abs(this.filme.x - GAME_W / 2) > margem);
    }
    if (agora - this.ultimoQuadroEm > 600 && agora - this.ultimaRetomada > 1600 && video.readyState >= 3 && !video.seeking && !video.error) {
      // Uma interrupção do navegador pode cancelar também o callback que atualiza a textura.
      this.ultimaRetomada = agora;
      this.filme.stop(false);
      if (Number.isFinite(video.duration)) video.currentTime = Math.min(progresso * video.duration, video.duration - 1 / 30);
      this.filme.play();
    }
    if (Number.isFinite(video.duration) && video.duration > 0) {
      const escalaDeTempo = video.duration / 22;
      const alvo = Math.min(progresso * video.duration, video.duration - 1 / 60);
      const atraso = alvo - video.currentTime;
      // Não provoque uma cadeia de seeks enquanto a rede ou o decodificador ainda está se recuperando.
      if (semQuadro < 200 && !video.seeking && video.readyState >= 3 && Math.abs(atraso) > (this.filme.visible ? 1.5 : .30) * escalaDeTempo && agora - this.ultimaCorrecao > 2000) {
        for (let i = 0; i < video.buffered.length; i++) {
          if (video.buffered.start(i) <= alvo && alvo < video.buffered.end(i)) {
            video.currentTime = alvo;
            this.ultimaCorrecao = agora;
            break;
          }
        }
      }
      const ajuste = Phaser.Math.Clamp(atraso * .65, -.40 * escalaDeTempo, .40 * escalaDeTempo);
      const taxa = Phaser.Math.Clamp(video.duration * velocidade + ajuste, .5 * escalaDeTempo, 6 * escalaDeTempo);
      if (Math.abs(video.playbackRate - taxa) > .05) this.filme.setPlaybackRate(taxa);
    }
  }

  deslocamentoDoPiso(referencia: 0 | 1): number {
    return (referencia - this.progresso) * extensaoDaCorrida();
  }

  animarPortal(lado: 'inicio' | 'fim', _dt: number): void {
    if (this.portal && this.lado === lado) {
      if (this.portalPausado) {
        this.portal.setPaused(false);
        this.portalPausado = false;
      }
      return;
    }
    this.fecharPortal();
    this.lado = lado;
    this.pausar();
    const clip = this.preparacao.usar(arquivoPortal(this.estado, lado)).setPosition(GAME_W / 2, GROUND_Y)
      .setOrigin(.5, GROUND_Y / GAME_H).setScale(escala()).setVisible(false);
    this.portal = clip;
    clip.once(Phaser.GameObjects.Events.VIDEO_TEXTURE, () => {
      if (this.portal !== clip || this.rodando) return;
      if (this.aguardandoEntrada) {
        clip.setPaused(true);
        this.portalPausado = true;
        return;
      }
      clip.setVisible(true);
      this.panorama.setVisible(false);
      this.filme.setVisible(false);
    });
    const textures = this.scene.textures;
    clip.once(Phaser.GameObjects.Events.DESTROY, () => {
      const key = clip.videoTexture?.key;
      if (key && textures.exists(key)) textures.remove(key);
    });
    tocarPortal(clip);
  }

  private fecharPortal(): void {
    this.portal?.destroy();
    this.portal = undefined;
    this.portalPausado = false;
  }

  pausar(): void {
    if (this.portal) {
      this.portal.setPaused(true);
      this.portalPausado = true;
    }
    this.rodando = false;
    this.filme.setPaused(true);
  }

  destroy(): void {
    this.fecharPortal();
    this.filme.destroy();
    this.panorama.destroy();
    for (const parte of this.pista) parte.destroy();
  }
}
