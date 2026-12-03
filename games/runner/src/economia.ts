import precos from './precosLoja.json';

// Os preços ficam em precosLoja.json porque a API confere as compras com o mesmo arquivo.
export const catalogo = {
  municao: { nome: 'Munição inicial', icone: 'arma', precos: precos.municao, descricao: 'Comece cada corrida com mais dois tiros por nível.' },
  ima: { nome: 'Ímã', icone: 'ima', precos: precos.ima, descricao: 'Atrai moedas próximas. Cada nível aumenta o alcance.' },
  bonus: { nome: 'Bônus de moedas', icone: 'bonus', precos: precos.bonus, descricao: 'Ganhe uma moeda extra a cada cinco recebidas por nível.' },
  jet: { nome: 'Tanque do jetpack', icone: 'jetpack', precos: precos.jet, descricao: 'Cada nível acrescenta dois segundos de voo por coleta.' },
  vida: { nome: 'Vida inicial', icone: 'vida', precos: precos.vida, descricao: 'Comece cada corrida com um coração a mais por nível.' },
  violeta: { nome: 'Disparo violeta', icone: 'disparo-violeta', precos: precos.violeta, descricao: 'Muda a cor das ondas da pistola Wi-Fi.' },
} as const;

export type Produto = keyof typeof catalogo;
export const produtos = Object.keys(catalogo) as Produto[];
export interface Carteira {
  saldo: number;
  restoBonus: number;
  niveis: Record<Produto, number>;
  violeta: boolean;
}
export const criarCarteira = (): Carteira => ({
  saldo: 0, restoBonus: 0, niveis: { municao: 0, ima: 0, bonus: 0, jet: 0, vida: 0, violeta: 0 }, violeta: false,
});

export function creditar(c: Carteira, base: number): number {
  const bonus = c.restoBonus + base * c.niveis.bonus;
  const ganho = base + Math.floor(bonus / 5);
  c.restoBonus = bonus % 5;
  c.saldo += ganho;
  return ganho;
}

export function adquirir(c: Carteira, produto: Produto, nivelEsperado: number): boolean {
  const nivel = c.niveis[produto];
  const preco = catalogo[produto].precos[nivel];
  if (nivel !== nivelEsperado || preco === undefined || c.saldo < preco) return false;
  c.saldo -= preco;
  c.niveis[produto]++;
  if (produto === 'violeta') c.violeta = true;
  return true;
}

// Dentro do hub, a carteira fica no servidor (api/app/rotas_estado.py): vale em qualquer aparelho. O IndexedDB abaixo
// serve só ao jogo aberto sozinho (dev-host) e guarda, no hub, as carteiras antigas até serem levadas para o servidor.
// O saldo, o resto do bônus e o inventário são gravados na mesma transação,
// inclusive quando duas abas ganham moedas ou tentam comprar ao mesmo tempo.
let abertura: Promise<IDBDatabase> | undefined;
function banco(): Promise<IDBDatabase> {
  if (!abertura) {
    abertura = new Promise<IDBDatabase>((resolve, reject) => {
      const pedido = indexedDB.open('flix-runner-loja', 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore('carteiras');
      pedido.onerror = () => reject(pedido.error);
      pedido.onsuccess = () => resolve(pedido.result);
    }).catch(erro => { abertura = undefined; throw erro; });
  }
  return abertura;
}

export type PedidoLoja =
  | { acao: 'consultar' }
  | { acao: 'creditar'; base: number }
  | { acao: 'comprar'; produto: Produto; nivel: number }
  | { acao: 'equipar'; ativo: boolean }
  | { acao: 'chefe'; id: string };

export function pedidoValido(p: unknown): p is PedidoLoja {
  if (!p || typeof p !== 'object' || !('acao' in p)) return false;
  switch (p.acao) {
    case 'consultar': return true;
    case 'creditar': return 'base' in p && typeof p.base === 'number' && Number.isSafeInteger(p.base) && p.base > 0 && p.base <= 100000;
    case 'comprar': return 'produto' in p && produtos.includes(p.produto as Produto) &&
      'nivel' in p && typeof p.nivel === 'number' && Number.isSafeInteger(p.nivel) && p.nivel >= 0;
    case 'equipar': return 'ativo' in p && typeof p.ativo === 'boolean';
    case 'chefe': return 'id' in p && typeof p.id === 'string' && /^[a-z0-9-]{1,40}$/.test(p.id);
    default: return false;
  }
}

export interface RespostaLoja { carteira: Carteira; ganho: number; ok: boolean; chefes?: string[] }

export async function transacaoLoja(perfil: string, pedido: PedidoLoja): Promise<RespostaLoja> {
  const db = await banco();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('carteiras', pedido.acao === 'consultar' ? 'readonly' : 'readwrite');
    const store = tx.objectStore('carteiras');
    const leitura = store.get(perfil);
    let ganho = 0, ok = true;
    let carteira: Carteira;
    leitura.onsuccess = () => {
      carteira = leitura.result ?? criarCarteira();
      switch (pedido.acao) {
        case 'consultar': return;
        case 'creditar': ganho = creditar(carteira, pedido.base); break;
        case 'comprar': ok = adquirir(carteira, pedido.produto, pedido.nivel); break;
        case 'equipar':
          ok = carteira.niveis.violeta > 0;
          if (ok) carteira.violeta = pedido.ativo;
          break;
        case 'chefe': return; // fora do hub, os chefes ficam no localStorage (chefesVencidos.ts)
      }
      if (ok) store.put(carteira, perfil);
    };
    tx.oncomplete = () => resolve({ carteira, ganho, ok });
    tx.onabort = () => reject(tx.error);
  });
}

/** Tira do navegador a carteira antiga de um perfil (lida e apagada na mesma transação: só uma aba a leva). */
export async function retirarCarteiraLocal(perfil: string): Promise<Carteira | undefined> {
  const db = await banco();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('carteiras', 'readwrite');
    const store = tx.objectStore('carteiras');
    const leitura = store.get(perfil);
    let carteira: Carteira | undefined;
    leitura.onsuccess = () => {
      carteira = leitura.result;
      if (carteira) store.delete(perfil);
    };
    tx.oncomplete = () => resolve(carteira);
    tx.onabort = () => reject(tx.error);
  });
}

/** Devolve ao navegador uma carteira antiga que não chegou ao servidor (soma com o que houver lá). */
export async function devolverCarteiraLocal(perfil: string, antiga: Carteira): Promise<void> {
  const db = await banco();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('carteiras', 'readwrite');
    const store = tx.objectStore('carteiras');
    const leitura = store.get(perfil);
    leitura.onsuccess = () => {
      const atual: Carteira | undefined = leitura.result;
      if (atual) {
        atual.saldo += antiga.saldo;
        for (const p of produtos) atual.niveis[p] = Math.max(atual.niveis[p] ?? 0, antiga.niveis[p] ?? 0);
        atual.violeta ||= antiga.violeta;
      }
      store.put(atual ?? antiga, perfil);
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

export const dentroDoHub = () => window.parent !== window && window.origin === 'null';

// O iframe isolado não tem armazenamento. Somente o hub escolhe o perfil da sessão.
export function acessarCarteira(pedido: PedidoLoja = { acao: 'consultar' }): Promise<RespostaLoja> {
  if (!dentroDoHub()) return transacaoLoja('local', pedido);
  const origem = new URLSearchParams(location.search).get('hubOrigin');
  if (!origem) return Promise.reject(new Error('Hub indisponível'));
  return new Promise((resolve, reject) => {
    const canal = new MessageChannel();
    const limite = window.setTimeout(() => { canal.port1.close(); reject(new Error('Hub indisponível')); }, 10000);
    canal.port1.onmessage = e => {
      clearTimeout(limite);
      canal.port1.close();
      if (e.data?.carteira) resolve(e.data);
      else reject(new Error('Carteira indisponível'));
    };
    window.parent.postMessage({ source: 'flix-game', v: 2, type: 'runner-wallet', pedido }, origem, [canal.port2]);
  });
}
