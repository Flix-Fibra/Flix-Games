import type Phaser from 'phaser';

declare const __VERSOES_DO_RUNNER__: Record<string, string>;
const versoes = typeof __VERSOES_DO_RUNNER__ === 'undefined' ? {} : __VERSOES_DO_RUNNER__;

/** Resolve arquivos de public no build. URLs externas, blobs e imports do Vite já têm seu próprio endereço. */
export function urlDoRecurso(caminho: string): string {
  const hash = versoes[caminho];
  return typeof hash === 'string' ? `midia/${hash}/${caminho}` : caminho;
}

export function versionarFila(loader: Phaser.Loader.LoaderPlugin): void {
  loader.on('addfile', (_key: string, _type: string, _loader: Phaser.Loader.LoaderPlugin, file: Phaser.Loader.File) => {
    if (typeof file.url === 'string') file.url = urlDoRecurso(file.url);
  });
}
