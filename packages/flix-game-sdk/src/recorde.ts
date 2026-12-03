/**
 * Recorde pessoal do jogador (03/12/2026: antes ficava só no localStorage, que não existe dentro do hub).
 *
 * Dentro do hub, o iframe é isolado e não tem localStorage: o recorde vem do servidor no `init` (o melhor resultado
 * do perfil no ranking, em qualquer aparelho) e fica em memória, atualizado a cada partida. Aberto sozinho (dev-host),
 * o jogo continua guardando no localStorage. `ordem` segue o ranking do jogo: 'menor' vence no minigolfe (tacadas).
 */
export interface Recorde {
  /** Melhor resultado conhecido (0 = nenhum ainda). */
  ler(): number;
  /** Registra um resultado e devolve o melhor depois dele. */
  gravar(valor: number): number;
  /** Recorde vindo do hub (`init.recorde`). */
  doHub(valor: number | null | undefined): void;
  /** Avisa quando o recorde do hub chegar depois de a tela já mostrar o valor. */
  aoReceber(ouvinte: () => void): void;
}

export function criarRecorde(chave: string, ordem: 'maior' | 'menor' = 'maior'): Recorde {
  let memoria = 0;
  const ouvintes: Array<() => void> = [];
  const valido = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const melhor = (a: number, b: number): number =>
    !a ? b : !b ? a : ordem === 'maior' ? Math.max(a, b) : Math.min(a, b);
  function local(): number {
    try { return valido(Number(window.localStorage.getItem(chave))); } catch { return 0; }
  }
  const r: Recorde = {
    ler: () => melhor(memoria, local()),
    gravar(valor) {
      memoria = melhor(r.ler(), valido(valor));
      try { window.localStorage.setItem(chave, String(memoria)); } catch { /* iframe do hub ou modo privado */ }
      return memoria;
    },
    doHub(valor) {
      const antes = r.ler();
      memoria = melhor(memoria, valido(valor));
      if (r.ler() !== antes) for (const o of ouvintes) o();
    },
    aoReceber(ouvinte) { ouvintes.push(ouvinte); },
  };
  return r;
}
