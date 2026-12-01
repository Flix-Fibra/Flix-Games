import { ORDEM_CHEFES, type Chefe } from './progressaoChefes';

const chave = 'flix-runner.chefes-vencidos.v1';
const nestaSessao = new Set<Chefe>();

export function chefesVencidos(): Set<Chefe> {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(chave) ?? '[]');
    if (Array.isArray(ids)) {
      for (const id of ORDEM_CHEFES) if (ids.includes(id)) nestaSessao.add(id);
    }
  } catch { /* O catálogo continua funcionando em memória se o armazenamento estiver bloqueado. */ }
  return new Set(nestaSessao);
}

export function registrarChefeVencido(id: Chefe): void {
  const anteriores = chefesVencidos();
  if (anteriores.has(id)) return;
  nestaSessao.add(id);
  try { localStorage.setItem(chave, JSON.stringify([...nestaSessao])); }
  catch { /* A vitória já está registrada nesta sessão. */ }
}
