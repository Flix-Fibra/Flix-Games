type AmostraDeRede = Pick<PerformanceResourceTiming,
  'name' | 'startTime' | 'responseEnd' | 'transferSize' | 'responseStatus'>;

/** O maior filme HD consome 11,4 Mb/s a 1×. Abaixo do limiar da edição
 * rápida, segurar D pode levá-lo a quase 4×, enquanto outro portal carrega. */
const BANDA_HD_MBPS = 70;

export function haBandaParaHD(amostras: readonly AmostraDeRede[], agora: number): boolean {
  const recentes = amostras.filter(a =>
    a.name.includes('/img/cenarios/') && a.name.split('?')[0]!.endsWith('.mp4')
    && a.responseEnd >= agora - 60_000 && a.responseEnd <= agora
    && (a.responseStatus === 200 || a.responseStatus === 206)
    && a.transferSize >= 512 * 1024 && a.responseEnd > a.startTime
  ).sort((a, b) => b.responseEnd - a.responseEnd);

  const arquivos = new Set<string>();
  for (const a of recentes) {
    if (arquivos.has(a.name)) continue;
    const megabitsPorSegundo = a.transferSize * 8 / (a.responseEnd - a.startTime) / 1000;
    if (megabitsPorSegundo < BANDA_HD_MBPS) return false;
    arquivos.add(a.name);
    if (arquivos.size === 2) return true;
  }
  return false;
}

export function podeUsarFilmeHD(): boolean {
  const conexao = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conexao?.saveData) return false;
  const amostras = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  return haBandaParaHD(amostras, performance.now());
}
