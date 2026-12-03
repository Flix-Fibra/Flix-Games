/**
 * A partida inteira sem Phaser: sala atual, heroína, cabo-gancho, golpe, pulso, inimigos, chefe, itens e repetidoras.
 * A cena só desenha este estado e toca sons conforme os eventos de cada passo.
 */
import {
  ALTURA, DT, GRAVIDADE, LARGURA, QUEDA_MAX, SEM_ENTRADA, T, chegada, comAtalho, marcas, moverX, moverY, naPorta, novoCorpo,
  passoCorpo, portas, sala, solido, faseRelogio, noRelogio, soprar, ventos, semRachadas, rachadaEm, soprarVento, naPolaridade,
  type Polaridade,
  type Corpo, type Entrada, type Porta,
} from './logic';
import { ROOMS, type EnemyType, type RoomDef } from './levels';

export const HP_INICIAL = 8;
export const ENERGIA_MAX = 10;
/** quadradinhos de vida máxima que cada núcleo de vida soma */
export const NUCLEO_VIDA = 3;
/** velocidade do disparo do pulso (px/s), em linha reta */
export const PULSO_VEL = 280;
/** golpe: preparo, ativo e recuperação, em passos */
export const GOLPE_PREPARO = 6;
export const GOLPE_ATIVO = 7;
export const GOLPE_TOTAL = 27;
const FOLGA_COMBO = 8;
export const PREPARO_MERGULHO = 4;
const RECUPERA_MERGULHO = 12;
export const ALCANCE = 40; // 2,5 tiles a partir do centro
/**
 * Onda de choque (pedidos de 03/12/2026): pulo + baixo + golpe faz a Iara bater com força no chão. A onda corre pelo
 * piso para os dois lados até um terço de 6,25 × a altura dela + 25 px (83 px, 5 blocos; pedidos de 03/12/2026), do mais perto para o mais longe: do centro até o último
 * bloco leva 0,5 s. Cada bloco sobe 4 px e volta ao lugar em 0,3 s. Ao subir, fica branco na hora; depois de descer,
 * volta à cor dele aos poucos (0,3 s).
 * Inimigo em pé num bloco levantado é jogado 20 px para cima, fica travado lá 0,4 s (sem física nenhuma: não cai nem
 * machuca quem encosta) e é derrotado no alto. O chefe só sobe junto com o chão (não se fere). Forte demais para usar sempre: recarrega em 7 s. Tempos em passos de 1/60 s.
 */
const ALCANCE_ONDA = (6.25 * ALTURA) / 3 + 25;
const BLOCOS_ONDA = Math.floor(ALCANCE_ONDA / T);
export const ONDA = { alcance: ALCANCE_ONDA, passosPorBloco: 30 / BLOCOS_ONDA, subida: 18, esfria: 18, altura: 4, arremesso: 20, voo: 8, travado: 24, recarga: 7 * 60 };
export interface OndaDeChoque {
  /** coluna e linha (do mapa) do bloco onde ela bateu */
  col: number;
  lin: number;
  /** blocos alcançados para cada lado (a onda para no fim do piso) */
  esq: number;
  dir: number;
  t: number;
  /** inimigos que esta onda já pegou (id) */
  atingidos: Set<number>;
}
/** O bloco `col` da onda está levantado neste passo? */
export const blocoLevantado = (o: OndaDeChoque, col: number): boolean => {
  const d = Math.abs(col - o.col);
  if (col < o.col - o.esq || col > o.col + o.dir) return false;
  const inicio = d * ONDA.passosPorBloco;
  return o.t >= inicio && o.t < inicio + ONDA.subida;
};
/** Quanto o bloco `col` está em brasa: 1 enquanto levantado; depois de descer, cai até 0 em ONDA.esfria passos. */
export const calorDoBloco = (o: OndaDeChoque, col: number): number => {
  if (col < o.col - o.esq || col > o.col + o.dir) return 0;
  const desce = Math.abs(col - o.col) * ONDA.passosPorBloco + ONDA.subida;
  if (blocoLevantado(o, col)) return 1;
  if (o.t < desce) return 0;
  return Math.max(0, 1 - (o.t - desce) / ONDA.esfria);
};
/** quique depois de pisar num inimigo (px/s para cima) */
export const PISAO = 230;
export type TipoChefe = 'transformador' | 'matriarca' | 'firewall' | 'gaviao' | 'ruido';
export const CHEFE_HP: Record<TipoChefe, number> = { transformador: 12, matriarca: 14, firewall: 12, gaviao: 14, ruido: 15 };
/** buracos de onde a Matriarca sai (o meio da arena é o fio) */
export const BOCAS = [5.5 * T, 22.5 * T, 26 * T];
/**
 * Os golpes de cada chefe somem a duas larguras do desenho dele, contadas do ponto de onde saíram.
 * Os do Firewall atravessam a arena inteira (30 tiles) até bater numa parede ou sair da tela.
 */
export const ALCANCE_FAISCA: Record<TipoChefe, number> = {
  transformador: 2 * 41.5, matriarca: 2 * 91.5, firewall: 30 * T, gaviao: 2 * 58, ruido: 2 * 79,
};
/** O Ruído: passos de cada momento do ciclo, da pausa entre etapas e de quando o jogo termina depois que ele cai */
export const RUIDO = { parado: 70, aviso: 40, ataque: 36, aberto: 120, pausa: 180, fim: 180 };
/** etapa da luta pela vida que sobra: 1 relógio, 2 vento e gancho, 3 polaridade (5 de vida cada) */
export const etapaRuido = (hp: number): 1 | 2 | 3 => (hp > 10 ? 1 : hp > 5 ? 2 : 3);
/** Eco: atraso (passos) com que repete a heroína e velocidade máxima (px/s) */
export const ECO = { atraso: 120, vel: 150 };
/** Gavião-Trovão: altura de voo, aviso antes do mergulho, velocidades (px/s), tempo pousado e mergulhos antes de pousar */
export const GAVIAO = { alto: 40, aviso: 45, mergulho: 230, subida: 110, pousado: 130, mergulhos: 3, raios: 90 };
/** Gaivota: patrulha, grito antes do mergulho (passos), mergulho e volta (px/s), distância que a faz mergulhar */
export const GAIVOTA = { voo: 40, aviso: 36, mergulho: 200, volta: 80, alcance: 150 };
/** Para-raios: ciclo (passos) e o passo em que ele marca a coluna */
export const PARARAIOS = { ciclo: 210, marca: 130 };
/** Raio: passos de aviso (coluna marcada) e de descarga */
export const RAIO = { aviso: 50, descarga: 18 };
/** painéis de antena da fase 4 que abrem a porta do chefe */
export const ANTENAS = 3;
/** a partir da fase 4 os golpes dos inimigos tiram 2 de vida */
const danoDa = (id: string) => (id >= 'F4' ? 2 : 1);
/** Firewall: começa fora da sala, avança 1 tile a cada 2 s (1,5 s furioso) e recua a cada 3 golpes no núcleo */
export const MURO = { inicio: -24, limite: 21 * T, recuo: 6 * T, ciclo: 190, aviso: 45, passos: 120, passosFurioso: 90 };
/** núcleo do Firewall, em cima do pilar da direita */
export const NUCLEO = { x: 431, y: 96 };
/** bobina: passos do ciclo, do começo do aviso e do disparo */
export const BOBINA = { ciclo: 150, aviso: 90, tiro: 122, alcance: 96 };

export type TipoItem = 'lampada' | 'cura' | 'pulso' | 'nucleo' | 'gancho' | 'repique' | 'fragmento' | 'impulso' | 'alternador';
/** O que cada 'I' de cada sala entrega, em ordem de leitura. */
export const ITENS: Record<string, TipoItem[]> = {
  'F1-1': ['lampada'],
  'F1-2': ['lampada', 'cura'],
  'F1-3': ['cura'],
  'F1-4': ['pulso'],
  'F1-S': ['nucleo'],
  'F2-2': ['gancho'],
  'F2-3': ['nucleo'],
  'F2-4': ['cura'],
  'F3-2': ['cura'],
  'F3-4': ['cura'],
  'F3-S': ['fragmento'],
  'F4-2': ['impulso'],
  'F4-3': ['cura'],
  'F4-4': ['cura'],
  'F5-2': ['alternador'],
  'F5-4': ['cura'],
};

export interface Controles extends Entrada {
  golpeApertado: boolean;
  /** dispara na hora, no alvo mais perto */
  pulsoApertado: boolean;
  /** segurando o botão de mira (C): mostra a linha até o alvo; soltar dispara */
  miraSegurada: boolean;
  /** seta para cima apertada neste passo: troca o alvo da mira */
  trocaApertada: boolean;
  /** botão do Impulso apertado neste passo */
  impulsoApertado: boolean;
  /** botão do Alternador apertado neste passo (troca a polaridade) */
  alternarApertado: boolean;
}
export const PARADO: Controles = {
  ...SEM_ENTRADA, golpeApertado: false, pulsoApertado: false, miraSegurada: false, trocaApertada: false, impulsoApertado: false,
  alternarApertado: false,
};

export interface Retangulo { x0: number; y0: number; x1: number; y1: number }
const cruza = (a: Retangulo, b: Retangulo) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
/** caixa com apoio no meio, embaixo */
const caixa = (x: number, y: number, w: number, h: number): Retangulo => ({ x0: x - w / 2, y0: y - h, x1: x + w / 2, y1: y });

export interface Inimigo {
  id: number;
  /** o 'cooler' do mapa não vira inimigo: é só a fonte do vento (ver `ventos`) */
  tipo: Exclude<EnemyType, TipoChefe | 'cooler'> | 'pacotinho';
  vy: number;
  x: number;
  y: number;
  x0: number;
  y0: number;
  lado: 1 | -1;
  hp: number;
  t: number;
  /** passos de piscada depois de apanhar */
  dor: number;
  /** gaivota: o que está fazendo e para onde mergulha */
  fase?: 'voo' | 'aviso' | 'mergulho' | 'volta';
  vx?: number;
  /** desvia de parte dos disparos do pulso (a Gaivota da Base da Treliça) */
  esquiva?: boolean;
  /** passos que faltam do desvio e para onde ele vai (px por passo) */
  desvio?: { n: number; dx: number; dy: number };
  /** desvios seguidos (passado o limite ela não escapa) */
  seguidos?: number;
  /** arremessado pela onda de choque: passos de voo e de onde saiu; ao voltar ao chão, é derrotado */
  arremesso?: { t: number; y0: number };
  /** Polarizado: cor dele (só apanha de quem está na mesma cor) */
  cor?: Polaridade;
  /** Eco: andou neste passo (para a animação) */
  andando?: boolean;
}

/** Coluna de raio: marcada no aviso, machuca na descarga. */
export interface Raio { x: number; y0: number; y1: number; t: number }

export type EstadoChefe = 'toca' | 'parado' | 'aviso' | 'salto' | 'pouso' | 'aberto' | 'morto';
export interface Chefe {
  tipo: TipoChefe;
  x: number;
  y: number;
  lado: 1 | -1;
  hp: number;
  estado: EstadoChefe;
  t: number;
  dor: number;
  de: { x: number; y: number };
  para: { x: number; y: number };
  saltos: number;
  /** ataques do jogador que bateram no chefe fora da hora (só o chefe 1 conta, para o aviso) */
  bloqueios?: number;
}

/** ataques fora da hora no chefe 1 antes de aparecer o aviso para esperar ele cair */
export const BLOQUEIOS_AVISO = 3;

export interface Faisca {
  x: number;
  y: number;
  vx: number;
  espera: number;
  vida: number;
  /** some ao passar de `ate` px do ponto `origem` */
  limite: { origem: number; ate: number };
}
export interface Pulso {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** inimigos que já decidiram se desviam deste disparo, e os que desviaram (o disparo passa por eles) */
  vistos?: number[];
  ignora?: number[];
}
/** Gaivota que desvia: chance de desviar de cada disparo, desvios seguidos no máximo, distância e duração do desvio */
export const ESQUIVA = { chance: 0.7, seguidos: 5, perto: 56, px: 28, passos: 10 };
/** quem está na mira: id do inimigo, ou CHEFE */
export const CHEFE = -1;
export interface Item { chave: string; tipo: TipoItem; x: number; y: number }

export type Evento =
  | { tipo: 'impulso' | 'rachou' | 'abismo' | 'antena' | 'antenas' | 'raio' | 'grito' | 'polaridade' | 'etapa' }
  | { tipo: 'esquiva'; x: number; y: number }
  /** a heroína tentou passar ou bater numa parede rachada sem ter o Impulso */
  | { tipo: 'parede-trancada'; x: number; y: number }
  | { tipo: 'impacto-solo'; x: number; y: number }
  /** pulo + baixo + golpe: a batida no chão soltou a onda de choque */
  | { tipo: 'onda-de-choque'; x: number; y: number }
  | { tipo: 'ajuda' }
  /** o jogador atacou o chefe 1 algumas vezes fora da hora em que ele se fere */
  | { tipo: 'chefe-protegido' }
  | { tipo: 'gancho' | 'alavanca' | 'fase' | 'pulo' | 'pouso' | 'pisao' | 'golpe' | 'pulso' | 'dano' | 'morte' | 'salva' | 'sala' | 'chefe-pouso' | 'chefe-morto' | 'fim' | 'bloqueado'; x: number; y: number }
  | { tipo: 'acerto' | 'inimigo-morto'; x: number; y: number; alvo?: Inimigo }
  | { tipo: 'item'; x: number; y: number; item: TipoItem };

export class Partida {
  sala!: RoomDef;
  portas: Porta[] = [];
  corpo!: Corpo;
  hp = HP_INICIAL;
  hpMax = HP_INICIAL;
  energia = 0;
  /** energia total: dobra com o fragmento do Arquivo Morto (segredo da fase 3) */
  energiaMax = ENERGIA_MAX;
  /** pegou o fragmento: energia total dobrada e o dobro de energia por inimigo pequeno */
  temFragmento = false;
  temPulso = false;
  temGancho = false;
  temRepique = false;
  temImpulso = false;
  temAlternador = false;
  polaridade: Polaridade = 'R';
  /** onde a heroína esteve nos últimos passos (o Eco repete com atraso) */
  private rastro: { x: number; y: number }[] = [];
  /** paredes rachadas já quebradas, por sala */
  quebradas = new Map<string, [number, number][]>();
  /** painéis de antena já realinhados (sala:coluna:linha) */
  antenas = new Set<string>();
  raios: Raio[] = [];
  /** lado do vento escolhido pelo chefe da sala (0 = calmaria) */
  ventoChefe: -1 | 0 | 1 = 0;
  /** onde ela entrou na sala (volta para cá quem cai no abismo) */
  private entrada = { x: 0, y: 0, naEscada: false };
  /** fases em que a alavanca do atalho já foi puxada ('F2', 'F3') */
  atalhos = new Set<string>();
  /** a sala como está no mapa (com as duas plataformas de relógio); `sala` é a vista da física neste instante */
  base!: RoomDef;
  relogio = 0;
  private faixas: ReturnType<typeof ventos> = [];
  /** -1 = sem golpe; senão, passo atual do golpe */
  golpe = -1;
  /** 0 para o ataque aéreo ou de escada, 1–3 para a sequência no chão. */
  etapaGolpe = 0;
  mergulho: 'queda' | 'impacto' | null = null;
  /** o mergulho teve golpe junto (pulo + baixo + golpe): ao bater no chão solta a onda de choque */
  private mergulhoForte = false;
  /** a batida soltou a onda: ela fica travada na pose do impacto por ONDA.subida passos (0,3 s), como quem caiu com força */
  impactoForte = false;
  ondas: OndaDeChoque[] = [];
  /** recarga da onda de choque, em passos (cheia = ONDA.recarga: a onda está disponível) */
  cargaOnda = ONDA.recarga;
  private golpeReservado = false;
  private comboAte = -1;
  lancando = 0;
  /** segurando a mira (a heroína fica parada) */
  mirando = false;
  /** alvo escolhido na mira (id do inimigo ou CHEFE); null = o mais perto */
  private alvo: number | null = null;
  invencivel = 0;
  /** passos até poder avisar de novo da parede rachada trancada */
  private esperaAvisoParede = 0;
  recuo = 0;
  morta = 0;
  fim = false;
  passos = 0;
  mortes = 0;
  pontos = 0;
  inimigos: Inimigo[] = [];
  chefe: Chefe | null = null;
  faiscas: Faisca[] = [];
  pulsos: Pulso[] = [];
  itens: Item[] = [];
  vencidos = new Set<string>();
  private proximoId = 100;
  private coletados = new Set<string>();
  private atingidos = new Set<number>();
  private portaLivre = false;
  /** o cubo de ajuda abre de novo depois que ela sai de perto dele */
  private ajudaLivre = true;
  private chao = { x: 0, y: 0 };
  private save: { sala: string; x: number; y: number };
  eventos: Evento[] = [];
  private sorteio: number;

  constructor(inicio = 'F1-1', semente = 7) {
    this.sorteio = semente;
    const s = sala(inicio);
    const p = marcas(s, 'P')[0];
    const x = p ? (p.col + 0.5) * T : 3 * T;
    const y = p ? (p.lin + 1) * T : (s.height - 1) * T;
    this.save = { sala: inicio, x, y };
    this.entrar(inicio, x, y, 1);
  }

  private aleatorio(): number {
    this.sorteio = (this.sorteio * 16807) % 2147483647;
    return this.sorteio / 2147483647;
  }

  entrar(id: string, x: number, y: number, lado: 1 | -1): void {
    this.base = semRachadas(comAtalho(sala(id), this.atalhos.has(id.slice(0, 2))), this.quebradas.get(id) ?? []);
    this.relogio = 0;
    this.raios = [];
    this.ventoChefe = 0;
    this.rastro = [];
    this.entrada = { x, y, naEscada: false };
    this.sala = this.vista();
    this.faixas = ventos(this.base);
    this.portas = portas(id);
    this.corpo = novoCorpo(x, y);
    this.corpo.lado = lado;
    this.corpo.noChao = true;
    this.chao = { x, y };
    this.golpe = -1;
    this.mergulho = null;
    this.mergulhoForte = false;
    this.impactoForte = false;
    this.ondas = [];
    this.limparCombo();
    this.lancando = this.recuo = 0;
    this.mirando = false;
    this.alvo = null;
    this.faiscas = [];
    this.pulsos = [];
    this.portaLivre = false;
    this.inimigos = [];
    this.chefe = null;
    let n = 0;
    for (const m of marcas(this.sala, 'EB')) {
      const tipo = this.sala.enemies[n++]!;
      const ex = (m.col + 0.5) * T;
      const ey = (m.lin + 1) * T;
      if (tipo === 'transformador' || tipo === 'matriarca' || tipo === 'firewall' || tipo === 'gaviao' || tipo === 'ruido') {
        if (this.vencidos.has(id)) continue;
        const bx = tipo === 'transformador' ? ex + 48 : tipo === 'firewall' ? MURO.inicio : tipo === 'gaviao' ? ex + 8 : tipo === 'ruido' ? ex : BOCAS[1]!;
        const by = tipo === 'firewall' ? (this.sala.height - 1) * T : tipo === 'gaviao' ? GAVIAO.alto : ey;
        this.chefe = {
          tipo, x: bx, y: by, lado: -1, hp: CHEFE_HP[tipo],
          estado: tipo === 'matriarca' ? 'toca' : 'parado', t: -40,
          // o Gavião pousa na plataforma do meio (`de`)
          dor: 0, de: { x: tipo === 'gaviao' ? ex + 8 : ex, y: ey }, para: { x: ex, y: ey }, saltos: 0,
        };
      } else if (tipo !== 'cooler') {
        const novo = this.criar(n, tipo, ex, ey);
        // a Gaivota da Base da Treliça é a que ensina a mirar: desvia de boa parte dos disparos e aguenta mais
        if (tipo === 'gaivota' && id === 'F4-1') Object.assign(novo, { hp: 6, esquiva: true });
        // polarizados alternam de cor: vermelho, azul, vermelho...
        if (tipo === 'polarizado') novo.cor = this.inimigos.filter((o) => o.tipo === 'polarizado').length % 2 ? 'U' : 'R';
        this.inimigos.push(novo);
      }
    }
    this.itens = marcas(this.sala, 'I')
      .map((m, i) => ({ chave: `${id}:${i}`, tipo: ITENS[id]?.[i] ?? 'lampada', x: (m.col + 0.5) * T, y: (m.lin + 1) * T }))
      .filter((it) => !this.coletados.has(it.chave));
    this.eventos.push({ tipo: 'sala', x, y });
  }

  /** A sala como a física vê agora: plataformas de relógio e de polaridade ligadas ou não. */
  private vista(): RoomDef {
    return naPolaridade(noRelogio(this.base, faseRelogio(this.relogio)), this.polaridade);
  }

  private criar(id: number, tipo: Inimigo['tipo'], x: number, y: number): Inimigo {
    const hp = tipo === 'gaivota' || tipo === 'eco' || tipo === 'polarizado' ? 3 : tipo === 'drone' || tipo === 'rato' || tipo === 'bobina' || tipo === 'pararaios' ? 2 : 1;
    return { id, tipo, x, y, x0: x, y0: y, vy: 0, lado: -1, hp, t: 0, dor: 0 };
  }

  /** As portas da arena ficam fechadas enquanto o chefe está de pé. */
  portasFechadas(): boolean {
    return !!this.chefe && this.chefe.estado !== 'morto';
  }

  caixaHeroina(): Retangulo {
    return caixa(this.corpo.x, this.corpo.y, LARGURA, ALTURA - 2);
  }

  /**
   * Sem o Impulso, a parede rachada é uma parede comum. Se a heroína empurra uma ou acerta uma com o golpe,
   * avisa o que falta (no máximo a cada 3 s), em vez de deixar a pessoa sem saber por que não passa.
   */
  private avisarParedeTrancada(c: Controles): void {
    if (this.esperaAvisoParede > 0) this.esperaAvisoParede--;
    if (this.temImpulso || this.esperaAvisoParede > 0) return;
    const { x, y } = this.corpo;
    const lado = c.dir && !c.esq ? 1 : c.esq && !c.dir ? -1 : 0;
    const empurra = lado !== 0 && rachadaEm(this.sala, x - LARGURA / 2 + lado * 2, x + LARGURA / 2 + lado * 2, y - ALTURA, y);
    const g = this.golpe === GOLPE_PREPARO ? this.caixaGolpe() : null;
    const bate = !!g && rachadaEm(this.sala, g.x0, g.x1, g.y0, g.y1);
    if (!empurra && !bate) return;
    this.esperaAvisoParede = 180;
    const l = empurra ? lado : this.corpo.lado;
    this.eventos.push({ tipo: 'parede-trancada', x: x + l * 10, y: y - 14 });
  }

  caixaGolpe(): Retangulo | null {
    const { x, y, lado } = this.corpo;
    if (this.mergulho === 'queda') {
      if (this.golpe < PREPARO_MERGULHO) return null;
      const ponta = x + lado * 6;
      return { x0: ponta - 9, x1: ponta + 9, y0: y - 13, y1: y + 2 };
    }
    if (this.mergulho === 'impacto') {
      if (this.ondas.length) return null; // com a onda de choque, o dano vem dos blocos levantados
      return this.golpe <= 3 ? { x0: x - 18, x1: x + 18, y0: y - 10, y1: y } : null;
    }
    if (this.golpe < GOLPE_PREPARO || this.golpe >= GOLPE_PREPARO + GOLPE_ATIVO) return null;
    return { x0: lado > 0 ? x : x - ALCANCE, x1: lado > 0 ? x + ALCANCE : x, y0: y - 24, y1: y - 3 };
  }

  passo(c: Controles): Evento[] {
    this.eventos = [];
    if (this.fim) return this.eventos;
    this.passos++;
    if (this.morta > 0) {
      if (++this.morta > 110) this.renascer();
      return this.eventos;
    }
    // as plataformas de relógio trocam de lado a cada 1,5 s
    const fase = faseRelogio(++this.relogio);
    if (fase !== faseRelogio(this.relogio - 1)) this.sala = this.vista();
    this.passoHeroina(c);
    soprarVento(this.sala, this.corpo, this.relogio, this.ventoChefe);
    this.rastro.push({ x: this.corpo.x, y: this.corpo.y });
    if (this.rastro.length > ECO.atraso + 10) this.rastro.shift();
    this.passoInimigos();
    this.passoChefe();
    this.passoRaios();
    this.passoProjeteis();
    this.passoOndas();
    this.passoContatos();
    return this.eventos;
  }

  private limparCombo(): void {
    this.etapaGolpe = 0;
    this.golpeReservado = false;
    this.comboAte = -1;
  }

  private iniciarGolpe(etapa: number): void {
    this.golpe = 0;
    this.etapaGolpe = etapa;
    this.golpeReservado = false;
    this.comboAte = -1;
    this.atingidos.clear();
    this.eventos.push({ tipo: 'golpe', x: this.corpo.x, y: this.corpo.y });
  }

  private passoHeroina(c: Controles): void {
    const corpo = this.corpo;
    const noChao = corpo.noChao && !corpo.naEscada;
    if (!noChao) this.limparCombo();
    if (this.golpe >= GOLPE_PREPARO && c.golpeApertado && this.etapaGolpe > 0 && this.etapaGolpe < 3) {
      this.golpeReservado = true;
    }
    if (this.invencivel > 0) this.invencivel--;
    const parada = this.recuo > 0;
    let e: Entrada = { ...c, impulso: c.impulsoApertado };
    if (parada) {
      this.recuo--;
      e = SEM_ENTRADA;
    }
    const livre = this.golpe < 0 && this.lancando === 0 && !parada && !corpo.cabo;
    const noAr = !corpo.noChao && !corpo.naEscada && !corpo.cabo;
    const saltoComGolpe = noChao && c.puloApertado && !parada && !this.mirando &&
      ((livre && c.golpeApertado) || (this.etapaGolpe === 1 && this.golpe >= 0 && this.golpe < GOLPE_PREPARO));
    if (noAr && c.baixo && (corpo.pulando || c.golpeApertado) && !this.mergulho &&
        !parada && !this.mirando && this.lancando === 0 && corpo.dash === 0) {
      this.iniciarGolpe(0);
      this.mergulho = 'queda';
      this.mergulhoForte = c.golpeApertado;
      corpo.pulando = false;
      corpo.impulso = corpo.buffer = 0;
      corpo.vy = 0;
    } else if (saltoComGolpe) {
      if (this.golpe < 0) this.iniciarGolpe(0);
      else this.limparCombo();
    } else if (this.mirando && !c.miraSegurada) {
      // soltou a mira: dispara no alvo escolhido
      this.mirando = false;
      this.disparar();
    } else if (this.mirando) {
      if (c.trocaApertada) this.trocarAlvo();
    } else if (livre) {
      if (c.golpeApertado) {
        const proxima = this.passos <= this.comboAte ? this.etapaGolpe + 1 : 1;
        this.iniciarGolpe(noChao ? proxima : 0);
      } else if (c.miraSegurada && this.temPulso) {
        this.limparCombo();
        this.mirando = true;
        this.alvo = null;
      } else if (c.pulsoApertado && this.temPulso) {
        this.limparCombo();
        this.alvo = null;
        this.disparar();
      }
    }
    // mirando, a heroína para (a seta para cima troca o alvo em vez de subir)
    if (c.alternarApertado && this.temAlternador && !this.mirando) {
      this.polaridade = this.polaridade === 'R' ? 'U' : 'R';
      this.sala = this.vista();
      this.eventos.push({ tipo: 'polaridade' });
    }
    if (this.mirando) e = SEM_ENTRADA;
    // golpe no chão ou na escada prende o lugar; no ar o movimento continua
    const preso = (this.golpe >= 0 || this.lancando > 0) && (corpo.noChao || corpo.naEscada);
    if ((preso && !saltoComGolpe) || this.mergulho) e = SEM_ENTRADA;
    if (this.mergulho === 'queda' && this.golpe >= PREPARO_MERGULHO) corpo.vy = QUEDA_MAX;
    const lado = corpo.lado;
    // atacando no ar não lança o cabo
    const r = passoCorpo(this.sala, corpo, e, {
      gancho: this.temGancho && this.golpe < 0, repique: this.temRepique, impulso: this.temImpulso && this.golpe < 0,
    });
    if (r.impulsou) this.eventos.push({ tipo: 'impulso' });
    if (r.rachadas.length) {
      // o Impulso quebra a parede rachada de vez
      const lista = this.quebradas.get(this.base.id) ?? [];
      lista.push(...r.rachadas);
      this.quebradas.set(this.base.id, lista);
      this.base = semRachadas(this.base, lista);
      this.sala = this.vista();
      this.eventos.push({ tipo: 'rachou' });
    }
    this.avisarParedeTrancada(c);
    soprar(this.sala, this.faixas, corpo);
    if (r.agarrou) this.eventos.push({ tipo: 'gancho', x: corpo.x, y: corpo.y });
    if (this.golpe >= 0) corpo.lado = lado;
    if (parada && !corpo.naEscada) moverX(this.sala, corpo, -corpo.lado * 80 * DT);
    if (r.pulou) this.eventos.push({ tipo: 'pulo', x: corpo.x, y: corpo.y });
    // o golpe pode vir um instante depois do baixo: ainda vale como os três juntos
    if (this.mergulho === 'queda' && c.golpeApertado) this.mergulhoForte = true;
    if (this.mergulho === 'queda' && corpo.noChao) {
      this.mergulho = 'impacto';
      this.golpe = 0;
      this.eventos.push({ tipo: 'impacto-solo', x: corpo.x, y: corpo.y });
      this.impactoForte = false;
      if (this.mergulhoForte && this.cargaOnda >= ONDA.recarga) this.soltarOnda();
      this.mergulhoForte = false;
    } else if (r.pousou) {
      this.eventos.push({ tipo: 'pouso', x: corpo.x, y: corpo.y });
      if (this.etapaGolpe === 0 && !this.mergulho) this.golpe = -1;
    }
    if (this.golpe >= 0) this.golpe++;
    if (this.mergulho === 'impacto' && this.golpe >= (this.impactoForte ? ONDA.subida : RECUPERA_MERGULHO)) {
      this.impactoForte = false;
      this.mergulho = null;
      this.golpe = -1;
    } else if (!this.mergulho && this.golpe >= GOLPE_TOTAL) {
      if (this.golpeReservado && corpo.noChao && !corpo.naEscada) {
        this.iniciarGolpe(this.etapaGolpe + 1);
      } else {
        this.golpe = -1;
        if (this.etapaGolpe === 1 || this.etapaGolpe === 2) this.comboAte = this.passos + FOLGA_COMBO;
        else this.limparCombo();
      }
    }
    if (this.lancando > 0) this.lancando--;

    // último chão firme (para voltar depois de pisar no fio)
    const pe = Math.floor(corpo.y / T);
    if (corpo.noChao && solido(this.sala, Math.floor((corpo.x - 6) / T), pe) && solido(this.sala, Math.floor((corpo.x + 6) / T), pe)) {
      const fioPerto = [-1, 0, 1].some((d) => this.sala.tiles[pe - 1]?.[Math.floor(corpo.x / T) + d] === '^');
      if (!fioPerto) this.chao = { x: corpo.x, y: corpo.y };
    }
  }

  private passoInimigos(): void {
    for (const i of [...this.inimigos]) {
      if (i.arremesso) {
        // sobe 20 px, fica travado no alto 0,4 s (sem física) e é derrotado lá em cima
        const a = i.arremesso;
        a.t++;
        i.y = a.y0 - ONDA.arremesso * Math.sin((Math.PI / 2) * Math.min(1, a.t / ONDA.voo));
        if (a.t >= ONDA.voo + ONDA.travado) this.ferirInimigo(i, i.hp, true);
        continue;
      }
      i.t++;
      if (i.dor > 0) {
        i.dor--;
        continue;
      }
      if (i.tipo === 'pacote' || i.tipo === 'pacotinho') {
        const piso = Math.floor((i.y + 1) / T);
        const frente = Math.floor((i.x + i.lado * 9) / T);
        const firme = solido(this.sala, frente, piso) || this.sala.tiles[piso]?.[frente] === '=';
        const passo = (i.tipo === 'pacote' ? 26 : 44) * DT;
        if (!firme || moverX(this.sala, i, i.lado * passo, 12, 14)) i.lado = i.lado > 0 ? -1 : 1;
      } else if (i.tipo === 'faisca') {
        const frente = i.x + i.lado * 9;
        const semChao = !solido(this.sala, Math.floor(frente / T), Math.floor((i.y + 1) / T));
        if (semChao || moverX(this.sala, i, i.lado * 28 * DT, 12, 14)) i.lado = i.lado > 0 ? -1 : 1;
      } else if (i.tipo === 'rato') {
        const piso = Math.floor((i.y + 1) / T);
        // rato anda no chão e nas plataformas vazadas
        const firme = (col: number) => solido(this.sala, col, piso) || this.sala.tiles[piso]?.[col] === '=';
        const noChao = i.vy === 0 && firme(Math.floor(i.x / T));
        const frente = Math.floor((i.x + i.lado * 11) / T);
        const semCaminho = noChao && (!firme(frente) || this.sala.tiles[piso - 1]?.[frente] === '^');
        if (semCaminho || moverX(this.sala, i, i.lado * 58 * DT, 18, 12)) i.lado = i.lado > 0 ? -1 : 1;
        // pulinho de 1 tile de vez em quando, se houver piso à frente
        if (noChao && i.t % 100 === 60 && firme(Math.floor((i.x + i.lado * 34) / T))) i.vy = -175;
        i.vy += GRAVIDADE * DT;
        if (moverY(this.sala, i, i.vy * DT, false, 12) !== null) i.vy = 0;
      } else if (i.tipo === 'eco') {
        // repete o caminho da heroína com 2 s de atraso (atravessa paredes: é um eco do sinal)
        const alvo = this.rastro.length > ECO.atraso ? this.rastro[this.rastro.length - 1 - ECO.atraso]! : { x: i.x0, y: i.y0 };
        const dx = alvo.x - i.x;
        const dy = alvo.y - i.y;
        const d = Math.hypot(dx, dy);
        const passo = Math.min(d, ECO.vel * DT);
        i.andando = d > 0.5;
        if (d > 0) {
          i.x += (dx / d) * passo;
          i.y += (dy / d) * passo;
        }
        if (Math.abs(dx) > 0.5) i.lado = dx < 0 ? -1 : 1;
      } else if (i.tipo === 'polarizado') {
        // flutua indo e voltando perto de onde nasceu
        if (moverX(this.sala, i, i.lado * 30 * DT, 18, 18) || Math.abs(i.x - i.x0) > 40) i.lado = i.x > i.x0 ? -1 : 1;
        i.y = i.y0 - 4 + Math.sin(i.t / 18) * 4;
      } else if (i.tipo === 'gaivota') {
        this.passoGaivota(i);
      } else if (i.tipo === 'pararaios') {
        // fixo: a cada ciclo marca a coluna dele, e o raio cai ali
        if (i.t % PARARAIOS.ciclo === PARARAIOS.marca) this.chamarRaio(i.x, i.y - 30);
      } else if (i.tipo === 'bobina') {
        // vira para a heroína só antes do aviso, para o disparo ser previsível
        if (i.t % BOBINA.ciclo < BOBINA.aviso) i.lado = this.corpo.x < i.x ? -1 : 1;
      } else {
        // drone: vai e volta em onda
        if (moverX(this.sala, i, i.lado * 34 * DT, 18, 10) || Math.abs(i.x - i.x0) > 52) i.lado = i.x > i.x0 ? -1 : 1;
        i.y = i.y0 - 6 + Math.sin(i.t / 22) * 12;
      }
    }
  }

  /**
   * O que dá para acertar agora: o chefe à vista vem primeiro (a mira começa nele); depois os inimigos
   * do mais perto para o mais longe.
   */
  alvos(): { id: number; x: number; y: number }[] {
    const lista = this.inimigos
      .map((i) => {
        const r = this.caixaInimigo(i);
        return { id: i.id, x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 };
      });
    const chefe = this.caixaChefe();
    if (chefe) lista.push({ id: CHEFE, x: (chefe.x0 + chefe.x1) / 2, y: (chefe.y0 + chefe.y1) / 2 });
    const { x, y } = this.bocaDoPulso();
    return lista.sort((a, b) => +(b.id === CHEFE) - +(a.id === CHEFE) || Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  }

  /** O alvo da mira agora: o escolhido, se ainda existir; senão, o mais perto. */
  alvoAtual(): { id: number; x: number; y: number } | null {
    const lista = this.alvos();
    return lista.find((a) => a.id === this.alvo) ?? lista[0] ?? null;
  }

  /** De onde sai o disparo (na mão da heroína). */
  bocaDoPulso(): { x: number; y: number } {
    return { x: this.corpo.x + this.corpo.lado * 8, y: this.corpo.y - 20 };
  }

  private trocarAlvo(): void {
    const lista = this.alvos();
    if (lista.length === 0) return;
    const atual = this.alvoAtual();
    const k = lista.findIndex((a) => a.id === atual?.id);
    this.alvo = lista[(k + 1) % lista.length]!.id;
  }

  /** Disparo em linha reta: no alvo da mira ou, sem ninguém na sala, para a frente. */
  private disparar(): void {
    const corpo = this.corpo;
    if (this.energia <= 0) {
      this.eventos.push({ tipo: 'bloqueado', x: corpo.x, y: corpo.y });
      return;
    }
    const alvo = this.alvoAtual();
    if (alvo && Math.abs(alvo.x - corpo.x) > 1) corpo.lado = alvo.x < corpo.x ? -1 : 1;
    const boca = this.bocaDoPulso();
    let vx = corpo.lado * PULSO_VEL;
    let vy = 0;
    if (alvo) {
      const d = Math.hypot(alvo.x - boca.x, alvo.y - boca.y) || 1;
      vx = ((alvo.x - boca.x) / d) * PULSO_VEL;
      vy = ((alvo.y - boca.y) / d) * PULSO_VEL;
    }
    this.energia--;
    this.lancando = 18;
    this.pulsos.push({ ...boca, vx, vy });
    this.eventos.push({ tipo: 'pulso', x: corpo.x, y: corpo.y });
  }

  /** Gaivota: patrulha no alto; vendo a heroína embaixo, grita e mergulha na diagonal até onde ela estava. */
  private passoGaivota(i: Inimigo): void {
    const eu = this.corpo;
    i.fase ??= 'voo';
    if (i.desvio && i.desvio.n > 0) {
      // desvio rápido, de lado em relação ao disparo
      i.desvio.n--;
      i.x += i.desvio.dx;
      i.y += i.desvio.dy;
      if (i.fase === 'voo') i.y0 = i.y;
      return;
    }
    if (i.fase === 'voo') {
      const frente = i.x + i.lado * 12;
      if (Math.abs(frente - i.x0) > 64 || solido(this.sala, Math.floor(frente / T), Math.floor((i.y - 6) / T))) i.lado = i.lado > 0 ? -1 : 1;
      i.x += i.lado * GAIVOTA.voo * DT;
      i.y = i.y0 + Math.sin(i.t / 20) * 4;
      if (i.t > 60 && this.morta === 0 && eu.y - 10 > i.y + 8 && Math.abs(eu.x - i.x) < GAIVOTA.alcance) {
        i.fase = 'aviso';
        i.t = 0;
        i.lado = eu.x < i.x ? -1 : 1;
        this.eventos.push({ tipo: 'grito' });
      }
    } else if (i.fase === 'aviso') {
      i.lado = eu.x < i.x ? -1 : 1;
      if (i.t >= GAIVOTA.aviso) {
        const dx = eu.x - i.x;
        const dy = eu.y - 6 - i.y;
        const d = Math.hypot(dx, dy) || 1;
        i.vx = (dx / d) * GAIVOTA.mergulho;
        i.vy = (dy / d) * GAIVOTA.mergulho;
        i.fase = 'mergulho';
        i.t = 0;
      }
    } else if (i.fase === 'mergulho') {
      i.x += (i.vx ?? 0) * DT;
      i.y += i.vy * DT;
      const bateu = solido(this.sala, Math.floor(i.x / T), Math.floor((i.y - 1) / T));
      if (bateu || i.t > 75) {
        if (bateu) i.y = Math.floor((i.y - 1) / T) * T;
        i.fase = 'volta';
        i.t = 0;
      }
    } else {
      const dx = i.x0 - i.x;
      const dy = i.y0 - i.y;
      const d = Math.hypot(dx, dy);
      if (d < 3) {
        i.fase = 'voo';
        i.t = 0;
      } else {
        i.x += (dx / d) * GAIVOTA.volta * DT;
        i.y += (dy / d) * GAIVOTA.volta * DT;
        i.lado = dx < 0 ? -1 : 1;
      }
    }
  }

  /**
   * A Gaivota que desvia sorteia, uma vez por disparo que vem na direção dela, se escapa (70%, nunca mais que 5
   * seguidos: no fim ela leva cerca de 1 em cada 3). Mergulhando ela não desvia.
   */
  private esquivar(p: Pulso): void {
    for (const i of this.inimigos) {
      if (!i.esquiva || i.fase === 'mergulho' || p.vistos?.includes(i.id)) continue;
      const r = this.caixaInimigo(i);
      const cx = (r.x0 + r.x1) / 2;
      const cy = (r.y0 + r.y1) / 2;
      const dx = cx - p.x;
      const dy = cy - p.y;
      if (Math.hypot(dx, dy) > ESQUIVA.perto || dx * p.vx + dy * p.vy <= 0) continue;
      (p.vistos ??= []).push(i.id);
      const seguidos = i.seguidos ?? 0;
      if (seguidos >= ESQUIVA.seguidos || this.aleatorio() >= ESQUIVA.chance) {
        i.seguidos = 0;
        continue;
      }
      i.seguidos = seguidos + 1;
      (p.ignora ??= []).push(i.id);
      // sai de lado em relação ao disparo; prefere subir (ou ir para o lado de cima da linha do tiro)
      const v = Math.hypot(p.vx, p.vy) || 1;
      let nx = -p.vy / v;
      let ny = p.vx / v;
      if (ny > 0 || (ny === 0 && nx * dx < 0)) {
        nx = -nx;
        ny = -ny;
      }
      if (cy + ny * ESQUIVA.px < 2 * T + 14) {
        nx = -nx;
        ny = -ny;
      }
      i.desvio = { n: ESQUIVA.passos, dx: (nx * ESQUIVA.px) / ESQUIVA.passos, dy: (ny * ESQUIVA.px) / ESQUIVA.passos };
      this.eventos.push({ tipo: 'esquiva', x: cx, y: cy });
    }
  }

  /** Marca uma coluna de raio em x, do teto até o primeiro chão firme abaixo de `de` (atravessa plataformas vazadas). */
  private chamarRaio(x: number, de = T): void {
    const col = Math.floor(x / T);
    let lin = Math.max(1, Math.floor(de / T));
    while (lin < this.sala.height && !solido(this.sala, col, lin)) lin++;
    this.raios.push({ x, y0: T, y1: lin * T, t: 0 });
  }

  private passoRaios(): void {
    for (const r of this.raios) {
      r.t++;
      if (r.t === RAIO.aviso) this.eventos.push({ tipo: 'raio' });
    }
    this.raios = this.raios.filter((r) => r.t < RAIO.aviso + RAIO.descarga);
  }

  /** Gavião-Trovão: escolhe o vento, mergulha contra ele; depois de 3 mergulhos pousa no meio e fica exposto. */
  private passoGaviao(b: Chefe): void {
    const furioso = b.hp <= CHEFE_HP.gaviao / 2;
    const largura = this.sala.width * T;
    const chao = (this.sala.height - 1) * T;
    const trocar = (estado: EstadoChefe) => {
      b.estado = estado;
      b.t = 0;
    };
    const voar = (x: number, y: number, vel: number): boolean => {
      const dx = x - b.x;
      const dy = y - b.y;
      const d = Math.hypot(dx, dy);
      if (d <= vel * DT) {
        b.x = x;
        b.y = y;
        return true;
      }
      b.x += (dx / d) * vel * DT;
      b.y += (dy / d) * vel * DT;
      if (Math.abs(dx) > 2) b.lado = dx < 0 ? -1 : 1;
      return false;
    };
    // furioso: raios caem em colunas marcadas (uma em cima da heroína) enquanto ele voa
    if (furioso && b.estado !== 'aberto' && b.t > 0 && b.t % GAVIAO.raios === 0) {
      this.chamarRaio(this.corpo.x);
      this.chamarRaio(7 * T + this.aleatorio() * (largura - 9 * T));
    }
    if (b.estado === 'parado') {
      voar(b.de.x, GAVIAO.alto, 90);
      if (b.t > (furioso ? 30 : 50)) {
        // o vento sopra para um lado; ele mergulha contra o vento, saindo do lado de onde o vento vai
        const lado: -1 | 1 = this.aleatorio() < 0.5 ? -1 : 1;
        this.ventoChefe = lado;
        b.para = { x: lado > 0 ? largura - 56 : 7 * T, y: GAVIAO.alto };
        this.eventos.push({ tipo: 'grito' });
        trocar('aviso');
      }
    } else if (b.estado === 'aviso') {
      voar(b.para.x, b.para.y, 260);
      b.lado = this.corpo.x < b.x ? -1 : 1;
      if (b.t >= GAVIAO.aviso) {
        const dx = this.corpo.x - b.x;
        const dy = this.corpo.y - 10 - b.y;
        const d = Math.hypot(dx, dy) || 1;
        b.para = { x: (dx / d) * GAVIAO.mergulho, y: (dy / d) * GAVIAO.mergulho };
        trocar('salto');
      }
    } else if (b.estado === 'salto') {
      b.x = Math.max(7 * T, Math.min(largura - 2 * T, b.x + b.para.x * DT));
      b.y += b.para.y * DT;
      if (b.para.x !== 0) b.lado = b.para.x < 0 ? -1 : 1;
      if (b.y >= chao || b.t > 90) {
        b.y = Math.min(b.y, chao);
        b.saltos++;
        this.eventos.push({ tipo: 'chefe-pouso', x: b.x, y: b.y });
        trocar('toca');
      }
    } else if (b.estado === 'toca') {
      if (voar(b.x, GAVIAO.alto, GAVIAO.subida)) {
        if (b.saltos >= GAVIAO.mergulhos) {
          b.saltos = 0;
          this.ventoChefe = 0;
          trocar('pouso');
        } else trocar('parado');
      }
    } else if (b.estado === 'pouso') {
      if (voar(b.de.x, b.de.y, 120)) {
        this.eventos.push({ tipo: 'chefe-pouso', x: b.x, y: b.y });
        trocar('aberto');
      }
    } else if (b.estado === 'aberto') {
      if (b.t > GAVIAO.pousado) trocar('parado');
    }
  }

  /**
   * O Ruído: flutua no alto e chama raios em volta da heroína; depois desce até uma janela onde dá para bater.
   * Etapa 1: a janela fica sobre a plataforma de relógio ligada. Etapa 2: ele escolhe o vento e a janela fica no alto,
   * perto do gancho. Etapa 3: cada ataque troca a cor da heroína, e a janela fica sobre a plataforma vermelha ou azul.
   * Entre as etapas, 3 s sem ataques. Os disparos do pulso não o machucam (ele é estática): só o golpe.
   */
  private passoRuido(b: Chefe): void {
    const etapa = etapaRuido(b.hp);
    const trocar = (estado: EstadoChefe) => {
      b.estado = estado;
      b.t = 0;
    };
    const voar = (x: number, y: number, vel: number): boolean => {
      const dx = x - b.x;
      const dy = y - b.y;
      const d = Math.hypot(dx, dy);
      if (d <= vel * DT) {
        b.x = x;
        b.y = y;
        return true;
      }
      b.x += (dx / d) * vel * DT;
      b.y += (dy / d) * vel * DT;
      if (Math.abs(dx) > 2) b.lado = dx < 0 ? -1 : 1;
      return false;
    };
    if (etapa !== 2) this.ventoChefe = 0;
    if (b.estado === 'toca') {
      // pausa entre etapas
      voar(b.de.x, b.de.y, 90);
      if (b.t > RUIDO.pausa) trocar('parado');
    } else if (b.estado === 'parado') {
      voar(b.de.x, b.de.y + Math.sin(b.t / 15) * 6, 110);
      if (b.t > RUIDO.parado) {
        if (etapa === 2) this.ventoChefe = this.ventoChefe > 0 ? -1 : 1;
        this.eventos.push({ tipo: 'grito' });
        trocar('aviso');
      }
    } else if (b.estado === 'aviso') {
      b.lado = this.corpo.x < b.x ? -1 : 1;
      if (b.t > RUIDO.aviso) {
        const x = this.corpo.x;
        this.chamarRaio(x);
        if (x - 64 > 6 * T) this.chamarRaio(x - 64);
        if (x + 64 < (this.sala.width - 1) * T) this.chamarRaio(x + 64);
        if (etapa === 3 && this.temAlternador) {
          // a estática troca a cor da heroína: a plataforma embaixo dela some
          this.polaridade = this.polaridade === 'R' ? 'U' : 'R';
          this.sala = this.vista();
          this.eventos.push({ tipo: 'polaridade' });
        }
        trocar('salto');
      }
    } else if (b.estado === 'salto') {
      if (b.t > RUIDO.ataque) {
        b.saltos++;
        const alterna = b.saltos % 2 === 0;
        if (etapa === 1) {
          // sobre a plataforma de relógio que está ligada agora
          const ligada = faseRelogio(this.relogio) === 0 ? 'O' : 'o';
          const m = marcas(this.base, ligada);
          const meio = m.length ? (m[0]!.col + m[m.length - 1]!.col + 1) / 2 * T : b.de.x;
          b.para = { x: meio, y: (m[0]?.lin ?? 8) * T - 12 };
        } else if (etapa === 2) {
          b.para = { x: alterna ? 19.5 * T : 9.5 * T, y: 3.75 * T };
        } else {
          const cor = alterna ? 'R' : 'U';
          const m = marcas(this.base, cor);
          const meio = m.length ? (m[0]!.col + m[m.length - 1]!.col + 1) / 2 * T : b.de.x;
          b.para = { x: meio, y: (m[0]?.lin ?? 5) * T - 16 };
        }
        trocar('pouso');
      }
    } else if (b.estado === 'pouso') {
      if (voar(b.para.x, b.para.y, 150)) trocar('aberto');
    } else if (b.estado === 'aberto') {
      if (b.t > RUIDO.aberto) trocar('parado');
    }
  }

  /** Fim do jogo: quem termina mais rápido e morre menos pontua mais. */
  private concluir(): void {
    this.fim = true;
    this.pontos += Math.max(0, 3000 - Math.floor(this.passos / 60) * 5) + Math.max(0, 1000 - this.mortes * 250);
    this.eventos.push({ tipo: 'fim', x: this.corpo.x, y: this.corpo.y });
  }

  /** O arco da bobina passa na altura do balanço: quem está no chão fica por baixo. */
  caixaArco(i: Inimigo): Retangulo | null {
    if (i.tipo !== 'bobina' || i.t % BOBINA.ciclo < BOBINA.tiro) return null;
    const x0 = i.lado > 0 ? i.x + 6 : i.x - 6 - BOBINA.alcance;
    return { x0, x1: x0 + BOBINA.alcance, y0: i.y - 40, y1: i.y - 30 };
  }

  private passoMatriarca(b: Chefe): void {
    const furiosa = b.hp <= CHEFE_HP.matriarca / 2;
    const trocar = (estado: EstadoChefe) => {
      b.estado = estado;
      b.t = 0;
    };
    if (b.estado === 'toca') {
      if (b.t > (furiosa ? 26 : 44)) {
        // sai por uma boca perto ou longe, alternando, mas nunca debaixo dos pés da heroína
        const livres = BOCAS.filter((x) => Math.abs(x - this.corpo.x) > 34)
          .sort((p, q) => Math.abs(p - this.corpo.x) - Math.abs(q - this.corpo.x));
        b.x = livres[b.saltos % 2 === 0 ? 0 : livres.length - 1]!;
        b.saltos++;
        trocar('aviso');
      }
    } else if (b.estado === 'aviso') {
      b.lado = this.corpo.x < b.x ? -1 : 1;
      if (b.t > 48) {
        trocar('aberto');
        this.eventos.push({ tipo: 'chefe-pouso', x: b.x, y: b.y });
        // na metade da vida ela chega acompanhada
        for (let n = this.inimigos.length; furiosa && n < 2; n++) {
          const rato = this.criar(this.proximoId++, 'rato', b.x + (n ? 20 : -20), b.y);
          rato.lado = this.corpo.x < b.x ? -1 : 1;
          this.inimigos.push(rato);
        }
      }
    } else if (b.estado === 'aberto') {
      if (b.t === 62) {
        const tiros: [number, number][] = furiosa ? [[b.lado, 0], [-b.lado, 0], [b.lado, 28]] : [[b.lado, 0], [-b.lado, 14]];
        const limite = { origem: b.x, ate: ALCANCE_FAISCA.matriarca };
        for (const [dir, espera] of tiros) this.faiscas.push({ x: b.x + dir * 28, y: b.y, vx: dir * 100, espera, vida: 240, limite });
      }
      if (b.t > 120) trocar('toca');
    }
  }

  private passoMuro(b: Chefe): void {
    const furioso = b.hp <= CHEFE_HP.firewall / 2;
    b.x = Math.min(MURO.limite, b.x + (T / (furioso ? MURO.passosFurioso : MURO.passos)));
    const f = b.t % MURO.ciclo;
    b.estado = b.t > 0 && f >= MURO.ciclo - MURO.aviso ? 'aviso' : 'parado';
    if (b.t > 0 && f === 0) {
      // bolas de fogo na altura dos pés da heroína, saindo da frente do muro
      const limite = { origem: b.x, ate: ALCANCE_FAISCA.firewall };
      for (let n = 0; n < (furioso ? 2 : 1); n++) {
        this.faiscas.push({ x: b.x + 4, y: this.corpo.y - 3, vx: 95, espera: n * 34, vida: 420, limite });
      }
      this.eventos.push({ tipo: 'pulso', x: b.x, y: this.corpo.y });
    }
  }

  private passoChefe(): void {
    const b = this.chefe;
    if (!b) return;
    if (b.dor > 0) b.dor--;
    b.t++;
    if (b.estado === 'morto') {
      // o fim do jogo vem um pouco depois do Ruído cair
      if (b.tipo === 'ruido' && b.t === RUIDO.fim) this.concluir();
      return;
    }
    if (b.tipo === 'ruido') {
      this.passoRuido(b);
      return;
    }
    if (b.tipo === 'matriarca') {
      this.passoMatriarca(b);
      return;
    }
    if (b.tipo === 'firewall') {
      this.passoMuro(b);
      return;
    }
    if (b.tipo === 'gaviao') {
      this.passoGaviao(b);
      return;
    }
    const furioso = b.hp <= CHEFE_HP.transformador / 2;
    const trocar = (estado: EstadoChefe) => {
      b.estado = estado;
      b.t = 0;
    };
    if (b.estado === 'parado') {
      b.lado = this.corpo.x < b.x ? -1 : 1;
      if (b.t > (furioso ? 24 : 40)) trocar('aviso');
    } else if (b.estado === 'aviso') {
      if (b.t > (furioso ? 32 : 40)) {
        // alterna entre cair perto da heroína e fugir para um dos lados da arena
        const largura = this.sala.width * T;
        const perto = b.saltos % 2 === 0;
        let alvo = perto ? this.corpo.x : this.corpo.x < largura / 2 ? largura - 5 * T : 5 * T;
        alvo = Math.max(3.5 * T, Math.min(largura - 3.5 * T, alvo + (this.aleatorio() - 0.5) * 24));
        b.de = { x: b.x, y: b.y };
        b.para = { x: alvo, y: b.y };
        b.lado = alvo < b.x ? -1 : 1;
        b.saltos++;
        trocar('salto');
      }
    } else if (b.estado === 'salto') {
      const dur = furioso ? 46 : 60;
      const k = Math.min(1, b.t / dur);
      b.x = b.de.x + (b.para.x - b.de.x) * k;
      b.y = b.de.y - Math.sin(Math.PI * k) * 88;
      if (k >= 1) {
        b.y = b.para.y;
        trocar('aberto');
        const n = furioso ? 5 : 3;
        // faíscas correm pelo chão, alternando os lados; a pessoa pula ou sobe na plataforma
        for (let i = 0; i < n; i++) {
          const dir = i % 2 === 0 ? (this.corpo.x < b.x ? -1 : 1) : this.corpo.x < b.x ? 1 : -1;
          this.faiscas.push({
            x: b.x + dir * 22, y: b.y, vx: dir * 105, espera: 18 + Math.floor(i / 2) * 30, vida: 260,
            limite: { origem: b.x, ate: ALCANCE_FAISCA.transformador },
          });
        }
        this.eventos.push({ tipo: 'chefe-pouso', x: b.x, y: b.y });
        // o corpo do robô só machuca aqui: quando ele cai em cima de onde a heroína está
        if (cruza(this.caixaHeroina(), caixa(b.x, b.y, 34, 46))) this.ferir(1, b.x);
      }
    } else if (b.estado === 'aberto') {
      if (b.t > 66) trocar('parado');
    }
  }

  /** Começa a onda no bloco embaixo da Iara e vê até onde o piso deixa ela correr para cada lado. */
  private soltarOnda(): void {
    const { x, y } = this.corpo;
    const lin = Math.floor(y / T);
    const col = Math.floor(x / T);
    const piso = (c: number) => solido(this.sala, c, lin) && !solido(this.sala, c, lin - 1);
    if (!piso(col)) return; // plataforma vazada ou fio: não há bloco para levantar
    const blocos = Math.floor(ONDA.alcance / T);
    let esq = 0, dir = 0;
    while (esq < blocos && piso(col - esq - 1)) esq++;
    while (dir < blocos && piso(col + dir + 1)) dir++;
    this.ondas.push({ col, lin, esq, dir, t: 0, atingidos: new Set() });
    this.cargaOnda = 0;
    this.impactoForte = true;
    this.eventos.push({ tipo: 'onda-de-choque', x, y });
  }

  /** Quem está em pé sobre um bloco levantado é arremessado (uma vez por onda). A Iara e o chefe, não. */
  private passoOndas(): void {
    if (this.cargaOnda < ONDA.recarga) this.cargaOnda++;
    for (const o of this.ondas) {
      const topo = o.lin * T;
      for (const i of this.inimigos) {
        if (o.atingidos.has(i.id) || i.arremesso || Math.abs(i.y - topo) > 2 || !blocoLevantado(o, Math.floor(i.x / T))) continue;
        o.atingidos.add(i.id);
        // o Polarizado só apanha de quem está na mesma cor que ele
        if (i.tipo === 'polarizado' && i.cor !== this.polaridade) {
          this.eventos.push({ tipo: 'bloqueado', x: i.x, y: i.y - 14 });
          continue;
        }
        i.arremesso = { t: 0, y0: i.y };
        i.dor = ONDA.voo + ONDA.travado + 1; // no ar, não machuca nem é alvo
        this.eventos.push({ tipo: 'acerto', x: i.x, y: i.y - 8 });
      }
      o.t++;
    }
    const fim = Math.ceil(ONDA.alcance / T) * ONDA.passosPorBloco + ONDA.subida + ONDA.esfria;
    this.ondas = this.ondas.filter((o) => o.t <= fim);
  }

  private ferirChefe(dano: number): void {
    const b = this.chefe!;
    // o transformador e a Matriarca só se ferem à vista; o núcleo do Firewall, sempre
    if (b.estado !== 'aberto' && b.tipo !== 'firewall') {
      this.eventos.push({ tipo: 'bloqueado', x: b.x, y: b.y - 28 });
      if (b.tipo === 'transformador') {
        b.bloqueios = (b.bloqueios ?? 0) + 1;
        if (b.bloqueios >= BLOQUEIOS_AVISO) {
          b.bloqueios = 0;
          this.eventos.push({ tipo: 'chefe-protegido' });
        }
      }
      return;
    }
    b.bloqueios = 0;
    b.hp = Math.max(0, b.hp - dano);
    b.dor = 14;
    this.eventos.push({ tipo: 'acerto', x: b.x, y: b.y - 24 });
    if (b.hp === 0) {
      b.estado = 'morto';
      b.t = 0;
      this.faiscas = [];
      this.raios = [];
      this.ventoChefe = 0;
      this.vencidos.add(this.sala.id);
      this.pontos += 2000;
      this.eventos.push({ tipo: 'chefe-morto', x: b.x, y: b.y });
      if (b.tipo === 'firewall') {
        this.temRepique = true;
        this.eventos.push({ tipo: 'item', x: this.corpo.x, y: this.corpo.y, item: 'repique' });
      }
    } else if (b.tipo === 'ruido' && etapaRuido(b.hp) !== etapaRuido(b.hp + dano)) {
      // nova etapa: 3 s para respirar
      b.estado = 'toca';
      b.t = 0;
      this.raios = [];
      this.ventoChefe = 0;
      this.eventos.push({ tipo: 'etapa' });
    } else if (b.tipo === 'firewall' && (CHEFE_HP.firewall - b.hp) % 3 === 0) {
      b.x = Math.max(MURO.inicio, b.x - MURO.recuo);
      this.faiscas = [];
    }
  }

  private ferirInimigo(i: Inimigo, dano: number, semCor = false): void {
    // o Polarizado só apanha de quem está na mesma cor que ele (a onda já conferiu a cor ao arremessar)
    if (!semCor && i.tipo === 'polarizado' && i.cor !== this.polaridade) {
      this.eventos.push({ tipo: 'bloqueado', x: i.x, y: i.y - 14 });
      return;
    }
    i.hp -= dano;
    i.dor = 14;
    this.eventos.push({ tipo: 'acerto', x: i.x, y: i.y - 8 });
    if (i.hp > 0) return;
    this.inimigos = this.inimigos.filter((o) => o !== i);
    this.pontos += i.tipo === 'faisca' ? 100 : 150;
    // cada inimigo pequeno derrubado vale 1 de energia para o pulso (2 com o fragmento)
    this.energia = Math.min(this.energiaMax, this.energia + (this.temFragmento ? 2 : 1));
    this.eventos.push({ tipo: 'inimigo-morto', x: i.x, y: i.y, alvo: i });
    if (i.tipo === 'pacote') {
      // o pacote se divide em dois menores, que demoram um instante para valer
      for (const lado of [-1, 1] as const) {
        const p = this.criar(this.proximoId++, 'pacote', i.x, i.y);
        p.tipo = 'pacotinho';
        p.lado = lado;
        p.dor = 24;
        moverX(this.sala, p, lado * 14, 12, 14);
        this.inimigos.push(p);
      }
    }
  }

  private caixaInimigo(i: Inimigo): Retangulo {
    if (i.tipo === 'drone') return caixa(i.x, i.y, 18, 10);
    if (i.tipo === 'rato') return caixa(i.x, i.y, 20, 13);
    if (i.tipo === 'gaivota') return caixa(i.x, i.y, 20, 14);
    if (i.tipo === 'eco') return caixa(i.x, i.y, 12, 26);
    if (i.tipo === 'polarizado') return caixa(i.x, i.y, 18, 18);
    if (i.tipo === 'pararaios') return caixa(i.x, i.y, 10, 30);
    if (i.tipo === 'bobina') return caixa(i.x, i.y, 18, 18);
    if (i.tipo === 'pacotinho') return caixa(i.x, i.y, 9, 11);
    return caixa(i.x, i.y, 13, 15);
  }

  /** Só há corpo para acertar quando o chefe está à vista. */
  private caixaChefe(): Retangulo | null {
    const b = this.chefe;
    if (!b || b.estado === 'morto') return null;
    if (b.tipo === 'matriarca') return b.estado === 'aberto' ? caixa(b.x, b.y, 44, 34) : null;
    if (b.tipo === 'firewall') return caixa(NUCLEO.x, NUCLEO.y, 30, 34);
    if (b.tipo === 'gaviao') return caixa(b.x, b.y, b.estado === 'aberto' ? 40 : 34, b.estado === 'aberto' ? 22 : 28);
    if (b.tipo === 'ruido') return caixa(b.x, b.y, 40, 30);
    return caixa(b.x, b.y, 34, b.estado === 'aberto' ? 34 : 46);
  }

  private passoProjeteis(): void {
    for (const p of [...this.pulsos]) {
      p.x += p.vx * DT;
      p.y += p.vy * DT;
      const r = { x0: p.x - 5, y0: p.y - 5, x1: p.x + 5, y1: p.y + 5 };
      this.esquivar(p);
      const alvo = this.inimigos.find((i) => i.dor === 0 && !p.ignora?.includes(i.id) && cruza(r, this.caixaInimigo(i)));
      const chefe = this.caixaChefe();
      const noChefe = !!chefe && cruza(r, chefe);
      if (alvo) this.ferirInimigo(alvo, 2);
      else if (noChefe && this.chefe!.tipo === 'ruido') this.eventos.push({ tipo: 'bloqueado', x: p.x, y: p.y });
      else if (noChefe) this.ferirChefe(1);
      else if (!solido(this.sala, Math.floor(p.x / T), Math.floor(p.y / T))) continue;
      else this.eventos.push({ tipo: 'bloqueado', x: p.x, y: p.y });
      this.pulsos = this.pulsos.filter((o) => o !== p);
    }
    for (const f of this.faiscas) {
      if (f.espera > 0) {
        f.espera--;
        continue;
      }
      f.x += f.vx * DT;
      f.vida--;
      if (Math.abs(f.x - f.limite.origem) > f.limite.ate) f.vida = 0;
      if (solido(this.sala, Math.floor(f.x / T), Math.floor((f.y - 4) / T))) f.vida = 0;
    }
    this.faiscas = this.faiscas.filter((f) => f.vida > 0);
  }

  private passoContatos(): void {
    const golpe = this.caixaGolpe();
    if (golpe) {
      for (const i of [...this.inimigos]) {
        if (!this.atingidos.has(i.id) && i.dor === 0 && cruza(golpe, this.caixaInimigo(i))) {
          this.atingidos.add(i.id);
          this.ferirInimigo(i, 1);
        }
      }
      const chefe = this.caixaChefe();
      if (chefe && !this.atingidos.has(0) && cruza(golpe, chefe)) {
        this.atingidos.add(0);
        this.ferirChefe(1);
      }
    }

    const eu = this.caixaHeroina();
    const dano = danoDa(this.sala.id);
    // pisão: caindo em cima de um inimigo pequeno, ele leva dano e ela quica (sem se machucar)
    const corpo = this.corpo;
    if (!this.mergulho && corpo.vy > 0 && !corpo.noChao && !corpo.cabo && !corpo.naEscada) {
      const alvo = this.inimigos.find((i) => {
        if (i.dor > 0) return false;
        const r = this.caixaInimigo(i);
        // os pés estavam acima do topo dele no passo anterior
        return cruza(eu, r) && corpo.y - corpo.vy * DT <= r.y0 + 3;
      });
      if (alvo) {
        this.ferirInimigo(alvo, 1);
        corpo.vy = -PISAO;
        corpo.pulando = false;
        corpo.repicou = false;
        this.eventos.push({ tipo: 'pisao', x: corpo.x, y: corpo.y });
      }
    }
    for (const i of this.inimigos) {
      // o para-raios só machuca pelo raio
      if (i.dor === 0 && i.tipo !== 'pararaios' && cruza(eu, this.caixaInimigo(i))) this.ferir(dano, i.x);
      const arco = this.caixaArco(i);
      if (arco && cruza(eu, arco)) this.ferir(dano, i.x);
    }
    const b = this.chefe;
    const corpoChefe = this.caixaChefe();
    // encostar no transformador não machuca (só a queda em cima); a Matriarca machuca quem chega muito perto
    if (b?.tipo === 'matriarca' && corpoChefe && cruza(eu, corpoChefe)) this.ferir(1, b.x);
    // encostar no muro fere e empurra para a frente
    if (b?.tipo === 'firewall' && b.estado !== 'morto' && eu.x0 < b.x) {
      this.ferir(1, b.x - 20);
      moverX(this.sala, this.corpo, b.x + 20 - this.corpo.x);
    }
    for (const f of this.faiscas) {
      if (f.espera === 0 && cruza(eu, caixa(f.x, f.y, 16, 7))) this.ferir(1, f.x - f.vx);
    }
    // o Gavião machuca no mergulho
    if (b?.tipo === 'gaviao' && b.estado === 'salto' && corpoChefe && cruza(eu, corpoChefe)) this.ferir(2, b.x);
    for (const r of this.raios) {
      if (r.t >= RAIO.aviso && cruza(eu, { x0: r.x - 7, x1: r.x + 7, y0: r.y0, y1: r.y1 })) this.ferir(2, r.x, true);
    }

    const col = Math.floor(this.corpo.x / T);
    const lin = Math.floor((this.corpo.y - 1) / T);
    if (this.sala.tiles[lin]?.[col] === '^') {
      this.ferir(1, this.corpo.x, true);
      if (this.hp > 0) Object.assign(this.corpo, { x: this.chao.x, y: this.chao.y, vx: 0, vy: 0, impulso: 0, cabo: null });
    }
    // abismo: 2 de vida (mesmo piscando) e volta para onde entrou na sala
    if (this.sala.tiles[lin]?.[col] === '_' && this.morta === 0) {
      this.invencivel = 0;
      this.ferir(2, this.corpo.x, true);
      this.eventos.push({ tipo: 'abismo' });
      if (this.hp > 0) {
        Object.assign(this.corpo, { x: this.entrada.x, y: this.entrada.y, vx: 0, vy: 0, impulso: 0, cabo: null, dash: 0, noChao: true });
        this.recuo = 0;
      }
    }

    for (const it of [...this.itens]) {
      if (!cruza(eu, caixa(it.x, it.y, 14, 16))) continue;
      this.coletados.add(it.chave);
      this.itens = this.itens.filter((o) => o !== it);
      this.pontos += 50;
      if (it.tipo === 'cura') this.hp = Math.min(this.hpMax, this.hp + 4);
      // o bônus de energia das salas enche a barra inteira (a dobrada também)
      if (it.tipo === 'lampada') this.energia = this.energiaMax;
      if (it.tipo === 'pulso') {
        this.temPulso = true;
        this.energia = this.energiaMax;
      }
      // núcleo de vida: +3 quadradinhos na vida máxima e vida cheia; com os dois do jogo, 8 -> 11 -> 14
      if (it.tipo === 'nucleo') this.hp = this.hpMax = this.hpMax + NUCLEO_VIDA;
      if (it.tipo === 'gancho') this.temGancho = true;
      if (it.tipo === 'impulso') this.temImpulso = true;
      if (it.tipo === 'alternador') this.temAlternador = true;
      if (it.tipo === 'fragmento') {
        this.temFragmento = true;
        this.energiaMax = 2 * ENERGIA_MAX;
        this.energia = this.energiaMax;
      }
      this.eventos.push({ tipo: 'item', x: it.x, y: it.y, item: it.tipo });
    }

    for (const s of marcas(this.sala, 'S')) {
      const x = (s.col + 0.5) * T;
      const y = (s.lin + 1) * T;
      if (Math.abs(this.corpo.x - x) < 12 && Math.abs(this.corpo.y - y) < 4 && (this.save.sala !== this.sala.id || this.hp < this.hpMax)) {
        this.save = { sala: this.sala.id, x, y };
        this.hp = this.hpMax;
        this.eventos.push({ tipo: 'salva', x, y });
      }
    }

    // cubo de ajuda: passar por ele mostra os controles (de novo só depois de sair de perto)
    for (const m of marcas(this.sala, '?')) {
      const perto = cruza(eu, caixa((m.col + 0.5) * T, (m.lin + 1) * T - 1, 14, 14));
      if (perto && this.ajudaLivre) {
        this.ajudaLivre = false;
        this.eventos.push({ tipo: 'ajuda' });
      } else if (!perto) this.ajudaLivre = true;
    }

    for (const k of marcas(this.sala, 'K')) {
      const chave = `${this.sala.id}:${k.col}:${k.lin}`;
      if (this.antenas.has(chave)) continue;
      if (Math.abs(this.corpo.x - (k.col + 0.5) * T) < 12 && Math.abs(this.corpo.y - (k.lin + 1) * T) < 6) {
        this.antenas.add(chave);
        this.pontos += 300;
        this.eventos.push({ tipo: 'antena' });
      }
    }

    const trecho = this.base.id.slice(0, 2);
    const l = this.atalhos.has(trecho) ? undefined : marcas(this.base, 'L')[0];
    if (l && Math.abs(this.corpo.x - (l.col + 0.5) * T) < 10 && Math.abs(this.corpo.y - (l.lin + 1) * T) < 4) {
      this.atalhos.add(trecho);
      this.base = comAtalho(sala(this.base.id), true);
      this.sala = this.vista();
      this.eventos.push({ tipo: 'alavanca', x: this.corpo.x, y: this.corpo.y });
    }

    if (this.morta > 0) return;
    const porta = this.portas.find((p) => naPorta(this.sala, this.corpo, p));
    if (!porta) this.portaLivre = true;
    else if (this.portaLivre && porta.destino === 'F4-6' && this.antenas.size < ANTENAS) {
      this.portaLivre = false;
      this.eventos.push({ tipo: 'antenas' });
    } else if (this.portaLivre && !this.portasFechadas()) {
      if (ROOMS.some((s) => s.id === porta.destino)) {
        const novaFase = porta.destino > this.sala.id && porta.destino.slice(0, 2) !== this.sala.id.slice(0, 2);
        const destino = sala(porta.destino);
        const p = chegada(destino, porta.destinoEm);
        this.entrar(destino.id, p.x, p.y, p.lado);
        this.corpo.naEscada = p.naEscada;
        this.corpo.noChao = !p.naEscada;
        if (novaFase) {
          // começo de fase também é ponto salvo
          this.save = { sala: destino.id, x: p.x, y: p.y };
          this.hp = this.hpMax;
          this.eventos.push({ tipo: 'fase', x: p.x, y: p.y });
        }
      } else this.concluir();
    }
  }

  private ferir(dano: number, deOnde: number, semRecuo = false): void {
    if (this.invencivel > 0 || this.morta > 0) return;
    this.hp = Math.max(0, this.hp - dano);
    this.invencivel = 60;
    this.golpe = -1;
    this.mergulho = null;
    this.limparCombo();
    this.mirando = false;
    this.eventos.push({ tipo: 'dano', x: this.corpo.x, y: this.corpo.y });
    if (this.hp === 0) {
      this.morta = 1;
      this.mortes++;
      this.eventos.push({ tipo: 'morte', x: this.corpo.x, y: this.corpo.y });
      return;
    }
    if (!semRecuo && !this.corpo.naEscada) {
      this.recuo = 12;
      this.corpo.lado = deOnde >= this.corpo.x ? 1 : -1;
      this.corpo.vy = -90;
    }
  }

  private renascer(): void {
    this.morta = 0;
    this.hp = this.hpMax;
    this.invencivel = 60;
    if (this.temPulso) this.energia = Math.max(this.energia, 2);
    this.entrar(this.save.sala, this.save.x, this.save.y, 1);
  }
}
