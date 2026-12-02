import type Phaser from 'phaser';
import { expect, it, vi } from 'vitest';
import { PreparacaoDeVideos, tocarPortal } from './preparacaoDeVideos';

vi.mock('phaser', () => ({
  default: { Scenes: { Events: { POST_UPDATE: 'postupdate', SHUTDOWN: 'shutdown' } }, GameObjects: { Events: { DESTROY: 'destroy', VIDEO_UNSUPPORTED: 'unsupported' } } },
}));

function criarCena() {
  const arquivos: string[] = [];
  let avancar!: () => void;
  function video() {
    const listeners = new Map<string, (() => void)[]>();
    const persistentes = new Map<string, () => void>();
    function emitir(evento: string) {
      persistentes.get(evento)?.();
      const callbacks = listeners.get(evento) ?? [];
      listeners.delete(evento);
      for (const executar of callbacks) executar();
    }
    const alvo = new EventTarget();
    const elemento = { readyState: 0, autoplay: true, load: vi.fn(), addEventListener: alvo.addEventListener.bind(alvo), dispatchEvent: alvo.dispatchEvent.bind(alvo) };
    return {
      video: undefined as typeof elemento | undefined,
      setVisible() { return this; },
      setPaused() { return this; },
      play: vi.fn(),
      emit: emitir,
      on(evento: string, callback: () => void) { persistentes.set(evento, callback); },
      off(evento: string) { listeners.delete(evento); persistentes.delete(evento); },
      loadURL(arquivo: string) { arquivos.push(arquivo); this.video = elemento; },
      once(evento: string, callback: () => void) {
        listeners.set(evento, [...listeners.get(evento) ?? [], callback]);
      },
      destroy() { emitir('destroy'); },
    };
  }
  const criarVideo = vi.fn(video);
  const scene = {
    add: { video: criarVideo },
    events: {
      on(_evento: string, callback: () => void, contexto: unknown) { avancar = callback.bind(contexto); },
      once: vi.fn(),
    },
  };
  const preparacao = new PreparacaoDeVideos(scene as unknown as Phaser.Scene);
  return { preparacao, arquivos, criarVideo, quadro: () => avancar() };
}

it('prioriza os portais e entrega o mesmo vídeo, inclusive quando a corrida começa durante o download', () => {
  const { preparacao, arquivos, criarVideo, quadro } = criarCena();
  preparacao.planejar(['saida', 'entrada', 'percurso']);
  quadro(); quadro();
  expect(arquivos).toEqual(['saida']);
  const saida = criarVideo.mock.results[0]!.value;
  saida.video!.readyState = 3;
  quadro();
  expect(arquivos).toEqual(['saida', 'entrada']);
  expect(preparacao.usar('saida')).toBe(saida);
  const entrada = criarVideo.mock.results[1]!.value;
  expect(preparacao.usar('entrada')).toBe(entrada);
  quadro();
  expect(arquivos).toEqual(['saida', 'entrada', 'percurso']);
  expect(preparacao.usar('percurso')).toBe(criarVideo.mock.results[2]!.value);
  expect(criarVideo).toHaveBeenCalledTimes(3);
});

it('ao trocar de rota libera as transferências antigas e preserva o portal de entrada em uso no corte', () => {
  const { preparacao, arquivos, criarVideo, quadro } = criarCena();
  preparacao.planejar(['entrada', 'percurso-antigo']);
  quadro();
  const entrada = criarVideo.mock.results[0]!.value;
  entrada.video!.readyState = 4;
  quadro();
  const antigo = criarVideo.mock.results[1]!.value;
  preparacao.planejar(['saida-nova', 'entrada-nova'], 'entrada');
  expect(antigo.video!.load).toHaveBeenCalledOnce();
  expect(preparacao.usar('entrada')).toBe(entrada);
  quadro();
  preparacao.limpar();
  quadro();
  expect(criarVideo.mock.results[2]!.value.video!.load).toHaveBeenCalledOnce();
  expect(entrada.video!.load).not.toHaveBeenCalled();
  expect(arquivos).toEqual(['entrada', 'percurso-antigo', 'saida-nova']);
});

it('aproveita o download do portal mesmo se o corte chegar antes de todos os bytes', async () => {
  const { preparacao, arquivos, criarVideo, quadro } = criarCena();
  let concluir!: (resposta: Response) => void;
  const fetchPortal = vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(resolve => { concluir = resolve; }));
  const liberarBlob = vi.spyOn(URL, 'revokeObjectURL');
  try {
    const arquivo = 'img/cenarios/pr/portal-inicio.mp4';
    preparacao.planejar([arquivo]);
    quadro();
    const clip = preparacao.usar(arquivo);
    tocarPortal(clip);
    expect(arquivos).toEqual([]);
    concluir(new Response(new Blob(['portal'], { type: 'video/mp4' })));
    await vi.waitFor(() => expect(criarVideo.mock.results[0]!.value.play).toHaveBeenCalledWith(true));
    expect(arquivos).toHaveLength(1);
    expect(arquivos[0]).toMatch(/^blob:/);
    expect(fetchPortal).toHaveBeenCalledTimes(1);
    clip.destroy();
    expect(liberarBlob).toHaveBeenCalledWith(arquivos[0]);
  } finally {
    fetchPortal.mockRestore();
    liberarBlob.mockRestore();
  }
});

it('quando o navegador rejeita o blob do portal, tenta o arquivo original uma única vez', async () => {
  const { preparacao, arquivos, criarVideo } = criarCena();
  const fetchPortal = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(new Blob(['portal'], { type: 'video/mp4' })));
  try {
    const arquivo = 'img/cenarios/rs/portal-inicio.mp4';
    const clip = preparacao.usar(arquivo);
    tocarPortal(clip);
    const simulado = criarVideo.mock.results[0]!.value;
    await vi.waitFor(() => expect(simulado.play).toHaveBeenCalledTimes(1));
    simulado.video!.dispatchEvent(new Event('error'));
    simulado.video!.dispatchEvent(new Event('error'));
    expect(arquivos).toEqual([expect.stringMatching(/^blob:/), arquivo]);
    expect(simulado.play).toHaveBeenCalledTimes(2);
    clip.destroy();
  } finally {
    fetchPortal.mockRestore();
  }
});
