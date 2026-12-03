import { acessarCarteira, dentroDoHub } from './economia';
import { ORDEM_CHEFES, type Chefe } from './progressaoChefes';

// Dentro do hub, os chefes vencidos ficam no servidor junto com a carteira (o iframe isolado não tem localStorage).
// Aberto sozinho (dev-host), o jogo continua usando o localStorage.
const chave = 'flix-runner.chefes-vencidos.v1';
const nestaSessao = new Set<Chefe>();

function lembrar(ids: unknown): void {
  if (Array.isArray(ids)) for (const id of ORDEM_CHEFES) if (ids.includes(id)) nestaSessao.add(id);
}

export function chefesVencidos(): Set<Chefe> {
  if (!dentroDoHub()) {
    try { lembrar(JSON.parse(localStorage.getItem(chave) ?? '[]')); }
    catch { /* O catálogo continua funcionando em memória se o armazenamento estiver bloqueado. */ }
  }
  return new Set(nestaSessao);
}

/** Traz do servidor os chefes já vencidos por este perfil (em qualquer aparelho). */
export async function carregarChefesVencidos(): Promise<void> {
  if (!dentroDoHub()) return;
  try { lembrar((await acessarCarteira()).chefes); }
  catch { /* Sem conexão: o guia mostra só os desta sessão. */ }
}

export function registrarChefeVencido(id: Chefe): void {
  const anteriores = chefesVencidos();
  if (anteriores.has(id)) return;
  nestaSessao.add(id);
  if (dentroDoHub()) {
    void acessarCarteira({ acao: 'chefe', id }).catch(() => { /* A vitória já está registrada nesta sessão. */ });
    return;
  }
  try { localStorage.setItem(chave, JSON.stringify([...nestaSessao])); }
  catch { /* A vitória já está registrada nesta sessão. */ }
}
