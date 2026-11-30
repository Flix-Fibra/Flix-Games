import Phaser from 'phaser';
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

  constructor(private readonly scene: Phaser.Scene, readonly estado: Filme) {
    this.capa = capaFilme(scene, estado);
    this.filme = scene.add.video(GAME_W / 2, GROUND_Y)
      .setOrigin(.5, GROUND_Y / GAME_H).setScale(escala()).setVisible(false);
    this.filme.once(Phaser.GameObjects.Events.VIDEO_TEXTURE, () => {
      if (this.portal && !this.rodando) return;
      this.fecharPortal();
      this.filme.setVisible(true);
      this.capa.setVisible(false);
    });
    this.filme.once(Phaser.GameObjects.Events.DESTROY, () => {
      const textura = this.filme.videoTexture;
      if (textura && scene.textures.exists(textura.key)) scene.textures.remove(textura.key);
    });
    this.filme.loadURL('img/cenarios/' + filmes[estado][0], true, 'anonymous');
  }

  posicionar(progresso: number, velocidade: number, percorrer: boolean): void {
    this.progresso = progresso;
    const video = this.filme.video;
    if (!video) return;
    if (percorrer !== this.rodando) {
      this.rodando = percorrer;
      this.filme.setPaused(!percorrer);
    }
    if (this.rodando && this.portal && this.filme.videoTexture) {
      this.fecharPortal();
      this.filme.setVisible(true);
      this.capa.setVisible(false);
    }
    if (this.rodando && Number.isFinite(video.duration)) {
      const alvo = Math.min(progresso * video.duration, video.duration - 1 / 60);
      const atraso = alvo - video.currentTime;
      const agora = performance.now();
      // Compensa pequenas diferenças no ritmo sem interromper a decodificação.
      if (!video.seeking && video.readyState >= 2 && Math.abs(atraso) > 1.25 && agora - this.ultimaCorrecao > 1200) {
        video.currentTime = alvo;
        this.ultimaCorrecao = agora;
      }
      const ajuste = Phaser.Math.Clamp(atraso * .65, -.40, .40);
      const taxa = Phaser.Math.Clamp(video.duration * velocidade + ajuste, .5, 3);
      if (Math.abs(video.playbackRate - taxa) > .05) this.filme.setPlaybackRate(taxa);
    }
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
      clip.setVisible(true);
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
    this.capa.destroy();
  }
}
