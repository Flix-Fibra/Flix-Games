import quadrosExistentes from './quadrosChefes.json';
import porteiro404 from './quadrosPorteiro404.json';

const quadros = { ...quadrosExistentes, 'porteiro-404': porteiro404 };

export const ORDEM_CHEFES = [
  'rei-do-ping', 'regente-da-estatica', 'escavadeira-cega', 'caranguejo-submarino', 'julya-de-cache', 'porteiro-404',
] as const;
export type Chefe = typeof ORDEM_CHEFES[number];
export const NOMES_CHEFES: Record<Chefe, string> = {
  'rei-do-ping': 'Rei do Ping',
  'regente-da-estatica': 'Regente da Estática',
  'escavadeira-cega': 'Escavadeira Cega',
  'caranguejo-submarino': 'Caranguejo Submarino',
  'julya-de-cache': 'Julya de Cache',
  'porteiro-404': 'Porteiro 404',
};
export type Ataque = 'alto' | 'terrestre';
export const ACOES = ['entrada', 'alto', 'terrestre'] as const;
export const ESCALA_CHEFE = 1.25;
export const PE_NO_GIF = 227;
export const X_JULYA_NO_GIF = 58;
export const TEMPO_QUADRO = .08;
export const QUADROS = 24;
export const ATAQUES_POR_RODADA = 5;

export function posicaoJulyaNaArena(largura: number): number {
  return Math.round(largura * .105);
}

export function posicaoDaArena(largura: number, chefe: Chefe) {
  const pose = poseDeEspera(chefe);
  const direita = largura - 16;
  const xJulya = posicaoJulyaNaArena(largura);
  const esquerda = xJulya - X_JULYA_NO_GIF * ESCALA_CHEFE;
  const origemChefe = direita - pose.direita * ESCALA_CHEFE;
  return { direita, xJulya, esquerda, origemChefe, centroChefe: origemChefe + pose.x * ESCALA_CHEFE };
}

export function dificuldade(numero: number) {
  const nivel = numero - 1;
  // Depois da primeira volta, acelera em passos menores, preservando o tempo de reação.
  const voltasExtras = Math.max(0, nivel - 4);
  const velocidade = 1 + Math.min(nivel, 4) * .10 + .30 * voltasExtras / (voltasExtras + 5);
  return { chefe: ORDEM_CHEFES[nivel % ORDEM_CHEFES.length]!, ataques: numero * ATAQUES_POR_RODADA, socos: numero, velocidade };
}

// No quadro 8 começam o disparo e o seu sinal sonoro. A duração do contato
// continua a do GIF para que um golpe rente ao chão caiba em um único salto.
export const QUADRO_DISPARO = 8;
export function ritmoAtaque(chefe: Chefe, ataque: Ataque, velocidade: number) {
  const primeiroContato = quadros[chefe][ataque].findIndex(([emPe]) => emPe!.length > 0);
  const quadrosDeVoo = primeiroContato - QUADRO_DISPARO;
  const preparo = .09 / velocidade;
  const voo = Math.max(.105, .42 / quadrosDeVoo) / velocidade;
  const contato = TEMPO_QUADRO / velocidade;
  const disparoEm = QUADRO_DISPARO * preparo;
  const contatoEm = disparoEm + quadrosDeVoo * voo;
  return { primeiroContato, preparo, voo, contato, disparoEm, contatoEm };
}

export function quadroDoAtaque(t: number, ritmo: ReturnType<typeof ritmoAtaque>): number {
  if (t < ritmo.disparoEm) return Math.floor(t / ritmo.preparo);
  if (t < ritmo.contatoEm) return QUADRO_DISPARO + Math.floor((t - ritmo.disparoEm) / ritmo.voo);
  return ritmo.primeiroContato + Math.floor((t - ritmo.contatoEm) / ritmo.contato);
}

export function sortearAtaque(ultimo: Ataque | undefined, repeticoes: number, rng: () => number): Ataque {
  if (ultimo && repeticoes >= 2) return ultimo === 'alto' ? 'terrestre' : 'alto';
  return rng() < .5 ? 'alto' : 'terrestre';
}

export function poseDeEspera(chefe: Chefe) {
  const [x, y, direita, base] = quadros[chefe].entrada as [number, number, number, number];
  return { x: (x + direita) / 2, y: (y + base) / 2, topo: y, direita };
}

export function atingiu(chefe: Chefe, ataque: Ataque, quadro: number, agachada: boolean, pes: number, cabeca: number) {
  const faixas = quadros[chefe][ataque][quadro]![agachada ? 1 : 0]!;
  return faixas.some(([topo, base]) =>
    pes < (PE_NO_GIF - topo!) * ESCALA_CHEFE && cabeca > (PE_NO_GIF - base!) * ESCALA_CHEFE);
}

