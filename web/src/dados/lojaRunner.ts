import { pedidoValido, transacaoLoja } from '../../../games/runner/src/economia';

// Jogando já conferiu a janela de origem e o jogo do catálogo.
export function atenderLojaRunner(e: MessageEvent, perfilId: string, emPartida: boolean): boolean {
  const m = e.data;
  if (m?.source !== 'flix-game' || m.v !== 2 || m.type !== 'runner-wallet') return false;
  const porta = e.ports[0];
  if (!porta) return true;
  if (!pedidoValido(m.pedido) || (m.pedido.acao === 'creditar' && !emPartida)) {
    porta.postMessage(null);
    porta.close();
    return true;
  }
  void transacaoLoja('perfil/' + perfilId, m.pedido)
    .then(resposta => porta.postMessage(resposta), () => porta.postMessage(null))
    .finally(() => porta.close());
  return true;
}
