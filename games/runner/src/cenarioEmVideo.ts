import Phaser from 'phaser';
import { ImagemDecodificada } from './imagemDecodificada';
import { RENDER } from './camera';
import { SPEED_BASE } from './logic';
import { GAME_H, GAME_W, GROUND_Y } from './theme';

const filmes = {
  comercial: ['comercial/ambiente.mp4', 2741],
  rs: ['pampa/estacao.mp4', 2850],
  pr: ['pr/ambiente.mp4', 2717],
  resende: ['resende/ambiente.mp4', 2822],
  mg: ['mg/ambiente.mp4', 3040],
  pa: ['pa/ambiente.mp4', 2770],
  df: ['df/ambiente.mp4', 6014],
  go: ['go/ambiente.mp4', 6014],
  ma: ['ma/ambiente.mp4', 6014],
  rn: ['rn/ambiente.mp4', 6014],
} as const;
type Filme = keyof typeof filmes;
export function temFilme(id: string): id is Filme {
  return Object.prototype.hasOwnProperty.call(filmes, id);
}
const leves = new Set<Filme>(['comercial', 'go', 'pr']);
const escala = () => Math.max(GAME_W / 1280, GAME_H / 720);

export function carregarFilmes(scene: Phaser.Scene): void {
  for (const [id, [arquivo]] of Object.entries(filmes)) {
    const pasta = arquivo.split('/')[0];
    scene.load.image(id + '_filme_capa', 'img/cenarios/' + pasta + '/capa.webp');
  }
}

export function capaFilme(scene: Phaser.Scene, estado: Filme): Phaser.GameObjects.Image {
  return scene.add.image(GAME_W / 2, GROUND_Y, estado + '_filme_capa')
    .setOrigin(.5, GROUND_Y / GAME_H).setScale(escala());
}

export class CenarioEmVideo {
  private readonly capa: Phaser.GameObjects.Image;
  private readonly filme: Phaser.GameObjects.Video;
  private lado?: 'inicio' | 'fim';
  private portal?: Phaser.GameObjects.Video;
  private portalPausado = false;
  private progresso = 0;
  private rodando = false;
  private ultimaCorrecao = -Infinity;
  private quadroApresentado = -1;
  private ultimoQuadroEm = 0;
  private ultimaRetomada = -Infinity;
  private reserva?: Phaser.GameObjects.Image;
  private carregandoReserva = false;

  constructor(private readonly scene: Phaser.Scene, readonly estado: Filme, velocidadeBase: number, private aguardandoEntrada = false) {
    this.capa = capaFilme(scene, estado).setVisible(!aguardandoEntrada);
    this.filme = scene.add.video(GAME_W / 2, GROUND_Y)
      .setOrigin(.5, GROUND_Y / GAME_H).setScale(escala()).setVisible(false);
    this.filme.once(Phaser.GameObjects.Events.VIDEO_TEXTURE, () => {
      this.filme.setScale(escala() * 1280 / this.filme.video!.videoWidth);
      if (this.portal && !this.rodando) return;
      this.fecharPortal();
      this.filme.setVisible(true);
      this.capa.setVisible(false);
    });
    this.filme.once(Phaser.GameObjects.Events.DESTROY, () => {
      const textura = this.filme.videoTexture;
      if (textura && scene.textures.exists(textura.key)) scene.textures.remove(textura.key);
    });
    let arquivo: string = filmes[estado][0];
    // O mesmo percurso de 22 s cabe em 8,8 s a 30 fps. No ritmo máximo com D,
    // a reprodução fica perto de 2x, com o enquadramento guiado pela distância.
    if (velocidadeBase >= SPEED_BASE * 1.6) arquivo = arquivo.split('/')[0] + '/percurso-rapido.mp4';
    else if (RENDER === 1 && leves.has(estado)) arquivo = estado + '/percurso-leve.mp4';
    this.filme.loadURL('img/cenarios/' + arquivo, true, 'anonymous');
    if (this.filme.video) this.filme.video.autoplay = false;
    if (aguardandoEntrada) this.animarPortal('inicio', 0);
  }

  /** No corte da vitória, o primeiro quadro do portal já pode ser apresentado. */
  exibirEntrada(): void {
    this.aguardandoEntrada = false;
    this.capa.setVisible(!this.portal?.videoTexture);
    this.portal?.setVisible(!!this.portal.videoTexture);
    this.animarPortal('inicio', 0);
  }

  posicionar(progresso: number, velocidade: number, percorrer: boolean): void {
    this.progresso = progresso;
    const video = this.filme.video;
    if (!video) {
      if (percorrer) this.moverReserva(progresso, true);
      return;
    }
    const agora = performance.now();
    if (percorrer !== this.rodando) {
      this.rodando = percorrer;
      this.ultimoQuadroEm = agora;
      this.filme.setPaused(!percorrer);
    }
    if (!this.rodando) return;
    // currentTime pode avançar enquanto o Phaser ainda mostra a capa ou uma textura antiga.
    const apresentado = this.filme.metadata?.mediaTime;
    if (apresentado !== undefined && apresentado !== this.quadroApresentado) {
      this.quadroApresentado = apresentado;
      this.ultimoQuadroEm = agora;
      this.fecharPortal();
      this.reserva?.setVisible(false);
      this.filme.setVisible(true);
      this.capa.setVisible(false);
    }
    const semQuadro = agora - this.ultimoQuadroEm;
    if (semQuadro > 120) this.moverReserva(progresso, semQuadro > 220);
    if (semQuadro > 600 && agora - this.ultimaRetomada > 1600 && video.readyState >= 2 && !video.seeking && !video.error) {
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
      if (semQuadro < 200 && !video.seeking && video.readyState >= 3 && Math.abs(atraso) > 1.5 * escalaDeTempo && agora - this.ultimaCorrecao > 2000) {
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

  private moverReserva(progresso: number, exibir: boolean): void {
    const key = this.estado + '_reserva';
    if (!this.reserva) {
      if (!this.scene.textures.exists(key)) {
        if (!this.carregandoReserva) {
          this.carregandoReserva = true;
          this.scene.load.addFile(new ImagemDecodificada(this.scene.load, key, 'img/cenarios/camadas/' + this.estado + '.webp'));
          if (!this.scene.load.isLoading()) this.scene.load.start();
        }
        return;
      }
      if (!exibir) return;
      this.reserva = this.scene.add.image(0, GROUND_Y, key).setOrigin(0, GROUND_Y / GAME_H).setDepth(this.capa.depth);
      this.reserva.setScale(Math.max(GAME_H / this.reserva.height, GAME_W / this.reserva.width));
    }
    if (!exibir) return;
    this.reserva.setX(-(this.reserva.displayWidth - GAME_W) * progresso).setVisible(true);
    this.filme.setVisible(false);
    this.capa.setVisible(false);
    this.portal?.setVisible(false);
  }

  deslocamentoDoPiso(referencia: 0 | 1): number {
    // Distância percorrida pela câmera na composição original de 1280 x 720.
    return (referencia - this.progresso) * filmes[this.estado][1] * escala();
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
    const pasta = filmes[this.estado][0].split('/')[0];
    const clip = this.scene.add.video(GAME_W / 2, GROUND_Y)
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
      this.reserva?.setVisible(false);
      this.capa.setVisible(false);
      this.filme.setVisible(false);
    });
    const textures = this.scene.textures;
    clip.once(Phaser.GameObjects.Events.DESTROY, () => {
      const key = clip.videoTexture?.key;
      if (key && textures.exists(key)) textures.remove(key);
    });
    clip.loadURL('img/cenarios/' + pasta + '/portal-' + lado + '.mp4', true, 'anonymous').play(true);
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
    this.reserva?.destroy();
    this.capa.destroy();
  }
}
