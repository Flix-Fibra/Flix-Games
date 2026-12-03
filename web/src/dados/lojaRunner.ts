import { devolverCarteiraLocal, pedidoValido, retirarCarteiraLocal, type Carteira, type PedidoLoja, type RespostaLoja } from '../../../games/runner/src/economia';
import { servico } from './servico';

// A carteira do Network Runner fica no servidor (api/app/rotas_estado.py), por perfil: vale em qualquer aparelho.
// Até 03/12/2026 ela ficava só no IndexedDB deste navegador; na primeira vez que o perfil abre o jogo aqui, a carteira
// antiga sai do navegador e é somada à do servidor (se o envio falhar, volta para o navegador e tenta na próxima).
const importacoes = new Map<string, Promise<void>>();

function trazerCarteiraAntiga(jogoId: string, perfilId: string): Promise<void> {
  let feita = importacoes.get(perfilId);
  if (!feita) {
    feita = (async () => {
      const chave = 'perfil/' + perfilId;
      let antiga: Carteira | undefined;
      try { antiga = await retirarCarteiraLocal(chave); } catch { return; /* navegador sem IndexedDB */ }
      if (!antiga) return;
      try {
        await servico.estadoDoJogo<RespostaLoja>(jogoId, { acao: 'importar', carteira: antiga });
      } catch {
        await devolverCarteiraLocal(chave, antiga).catch(() => undefined);
        importacoes.delete(perfilId);
      }
    })();
    importacoes.set(perfilId, feita);
  }
  return feita;
}

/** Partida aberta no hub: o servidor só credita moedas com ela registrada. */
export interface PartidaAberta { runId: string; registrada: Promise<unknown> | null }

// Jogando já conferiu a janela de origem e o jogo do catálogo.
export function atenderLojaRunner(e: MessageEvent, jogoId: string, perfilId: string, partida: PartidaAberta | null): boolean {
  const m = e.data;
  if (m?.source !== 'flix-game' || m.v !== 2 || m.type !== 'runner-wallet') return false;
  const porta = e.ports[0];
  if (!porta) return true;
  const pedido = m.pedido as PedidoLoja;
  if (!pedidoValido(pedido) || (pedido.acao === 'creditar' && !partida)) {
    porta.postMessage(null);
    porta.close();
    return true;
  }
  void (async () => {
    await trazerCarteiraAntiga(jogoId, perfilId);
    if (pedido.acao === 'creditar' && partida) {
      await partida.registrada;
      return servico.estadoDoJogo<RespostaLoja>(jogoId, { ...pedido, runId: partida.runId });
    }
    return servico.estadoDoJogo<RespostaLoja>(jogoId, pedido);
  })()
    .then(resposta => porta.postMessage(resposta), () => porta.postMessage(null))
    .finally(() => porta.close());
  return true;
}
