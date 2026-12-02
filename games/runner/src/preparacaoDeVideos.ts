import Phaser from 'phaser';
import { urlDoRecurso } from './recursosVersionados';

const CLIP_CARREGADO = 'runner-clip-carregado';

function carregarUrl(clip: Phaser.GameObjects.Video, url: string): void {
  const jaTinhaElemento = !!clip.video;
  clip.loadURL(url, true, 'anonymous');
  const video = clip.video;
  if (!video) return;
  video.autoplay = false;
  clip.setPaused(true);
  // Phaser retira o src antes do evento DESTROY. load() encerra inclusive
  // os ranges que o navegador deixou pendentes para a fase anterior.
  if (!jaTinhaElemento) clip.once(Phaser.GameObjects.Events.DESTROY, () => video.load());
}

function criarClip(scene: Phaser.Scene, arquivo: string): Phaser.GameObjects.Video {
  const clip = scene.add.video(0, 0).setVisible(false);
  const url = urlDoRecurso(arquivo);
  if (!arquivo.includes('/portal-')) {
    carregarUrl(clip, url);
    return clip;
  }

  // Estes clipes curtos precisam continuar inteiros na memória até o corte:
  // o navegador pode descartar os ranges de um <video> pausado na fase anterior.
  const controle = new AbortController();
  let urlLocal: string | undefined;
  clip.once(Phaser.GameObjects.Events.DESTROY, () => {
    controle.abort();
    if (urlLocal) URL.revokeObjectURL(urlLocal);
  });
  void (async () => {
    try {
      const resposta = await fetch(url, { signal: controle.signal, mode: 'cors', credentials: 'omit' });
      if (!resposta.ok) throw new Error(String(resposta.status));
      const dados = await resposta.blob();
      if (controle.signal.aborted) return;
      urlLocal = URL.createObjectURL(dados);
      carregarUrl(clip, urlLocal);
      const reabrir = () => {
        if (!urlLocal || controle.signal.aborted) return;
        URL.revokeObjectURL(urlLocal);
        urlLocal = undefined;
        clip.off(Phaser.GameObjects.Events.VIDEO_UNSUPPORTED, reabrir);
        carregarUrl(clip, url);
        clip.emit(CLIP_CARREGADO);
      };
      // Há navegadores que aceitam MP4 pela rede, mas recusam o URL de blob.
      // Reabra uma única vez pelo endereço original, inclusive sob CSP restritiva.
      clip.video?.addEventListener('error', reabrir, { once: true, signal: controle.signal });
      clip.once(Phaser.GameObjects.Events.VIDEO_UNSUPPORTED, reabrir);
    } catch {
      if (controle.signal.aborted) return;
      carregarUrl(clip, url);
    }
    clip.emit(CLIP_CARREGADO);
  })();
  return clip;
}

export function tocarPortal(clip: Phaser.GameObjects.Video): void {
  clip.on(CLIP_CARREGADO, () => clip.play(true));
  if (clip.video) clip.play(true);
}

export interface EntradaDaPartida {
  primeiroVideo?: { arquivo: string; clip: Phaser.GameObjects.Video };
}

/** A cena de destino já foi inicializada pelo Phaser. Criar o elemento nela permite
 * que o menu feche sem descartar uma transferência em andamento. */
export function prepararPrimeiroVideo(destino: Phaser.Scene, arquivo: string): EntradaDaPartida {
  return { primeiroVideo: { arquivo, clip: criarClip(destino, arquivo) } };
}

/** Elementos pausados, sem textura de vídeo até o primeiro play. A cena adota o mesmo elemento,
 * inclusive em iframes de origem opaca, onde um segundo pedido pode perder o cache. */
export class PreparacaoDeVideos {
  private readonly prontos = new Map<string, Phaser.GameObjects.Video>();
  private fila: string[] = [];
  private emCarga?: { clip: Phaser.GameObjects.Video; desde: number };

  constructor(private readonly scene: Phaser.Scene, entrada?: EntradaDaPartida) {
    if (entrada?.primeiroVideo) {
      const { arquivo, clip } = entrada.primeiroVideo;
      this.prontos.set(arquivo, clip);
      // O Phaser pode reenviar os dados anteriores em scene.restart().
      delete entrada.primeiroVideo;
    }
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.avancar, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.avancar, this);
      this.limpar();
    });
  }

  /** Até três pedidos: saída atual, entrada seguinte e percurso seguinte. A entrada
   * já preparada para o corte em curso pode ser adotada logo depois de planejar. */
  planejar(arquivos: string[], manterEntrada?: string): void {
    this.fila = arquivos.filter(arquivo => !this.prontos.has(arquivo));
    for (const [arquivo, clip] of this.prontos) {
      if (arquivo !== manterEntrada && !arquivos.includes(arquivo)) {
        this.prontos.delete(arquivo);
        if (this.emCarga?.clip === clip) this.emCarga = undefined;
        clip.destroy();
      }
    }
  }

  private avancar(): void {
    if (!this.fila.length) return;
    const agora = performance.now();
    if (this.emCarga) {
      const v = this.emCarga.clip.video;
      // Alguns navegadores suspendem o preload. Um pedido lento não pode
      // impedir indefinidamente a preparação do próximo recurso.
      if ((!v || !v.error && v.readyState < 3) && agora - this.emCarga.desde < 1200) return;
    }
    const arquivo = this.fila.shift()!;
    const clip = criarClip(this.scene, arquivo);
    this.prontos.set(arquivo, clip);
    this.emCarga = { clip, desde: agora };
  }

  usar(arquivo: string): Phaser.GameObjects.Video {
    this.fila = this.fila.filter(item => item !== arquivo);
    const clip = this.prontos.get(arquivo);
    if (clip) {
      this.prontos.delete(arquivo);
      if (this.emCarga?.clip === clip) this.emCarga = undefined;
      if (!clip.video?.error) return clip;
      clip.destroy();
    }
    return criarClip(this.scene, arquivo);
  }

  limpar(): void {
    this.emCarga = undefined;
    this.fila = [];
    for (const clip of this.prontos.values()) clip.destroy();
    this.prontos.clear();
  }
}
