import Phaser from 'phaser';
import { GAME_H, GAME_W, GROUND_Y } from './theme';

export const CLIMAS = ['manha', 'por-do-sol', 'noite', 'eclipse', 'arco-iris'] as const;
export type Clima = typeof CLIMAS[number];

const alturas = { 'van-flix': 62, 'poste-cto': 128, 'placa-flix': 52, tucano: 40, capivara: 32, 'quero-quero': 27 };
type Adereco = keyof typeof alturas | 'placa' | null;

interface Trecho {
  placa: string;
  ambiente: 'urbano' | 'rural' | 'mirante' | 'dunas';
  aderecos: Adereco[];
}
export const TRECHOS = {
  comercial: { placa: 'Distrito Comercial', ambiente: 'urbano', aderecos: ['placa', null, 'poste-cto', null, 'placa-flix'] },
  rs: { placa: 'Pampa Gaúcho', ambiente: 'rural', aderecos: ['placa', 'quero-quero', 'van-flix', null] },
  sc: { placa: 'Serra Catarinense', ambiente: 'rural', aderecos: ['placa', 'poste-cto', null, 'quero-quero'] },
  pr: { placa: 'Foz do Iguaçu', ambiente: 'mirante', aderecos: ['placa', null, 'tucano', null] },
  sp: { placa: 'São Paulo', ambiente: 'urbano', aderecos: ['placa', 'poste-cto', null, 'placa-flix'] },
  mg: { placa: 'Minas Gerais', ambiente: 'urbano', aderecos: ['placa', null, 'placa-flix', 'poste-cto'] },
  resende: { placa: 'Resende', ambiente: 'rural', aderecos: ['placa', 'capivara', null, 'poste-cto'] },
  rj: { placa: 'Rio de Janeiro', ambiente: 'urbano', aderecos: ['placa', null, 'poste-cto', 'placa-flix'] },
  es: { placa: 'Vila Velha', ambiente: 'urbano', aderecos: ['placa', null, 'poste-cto', 'placa-flix'] },
  go: { placa: 'Goiás', ambiente: 'rural', aderecos: ['placa', 'tucano', null, 'van-flix'] },
  df: { placa: 'Brasília', ambiente: 'urbano', aderecos: ['placa', null, 'placa-flix', null] },
  ba: { placa: 'Salvador', ambiente: 'urbano', aderecos: ['placa', null, 'poste-cto', 'placa-flix'] },
  pe: { placa: 'Pernambuco', ambiente: 'urbano', aderecos: ['placa', null, 'placa-flix', 'poste-cto'] },
  rn: { placa: 'Rio Grande do Norte', ambiente: 'rural', aderecos: ['placa', null, 'quero-quero', null] },
  ce: { placa: 'Ceará', ambiente: 'rural', aderecos: ['placa', null, 'quero-quero', null] },
  pi: { placa: 'Serra da Capivara', ambiente: 'mirante', aderecos: ['placa', null, null, null] },
  ma: { placa: 'Lençóis Maranhenses', ambiente: 'dunas', aderecos: ['placa', null, null, null] },
  pa: { placa: 'Pará', ambiente: 'urbano', aderecos: ['placa', null, 'poste-cto', 'placa-flix'] },
  am: { placa: 'Amazonas', ambiente: 'rural', aderecos: ['placa', 'capivara', null, 'tucano'] },
  rr: { placa: 'Roraima', ambiente: 'rural', aderecos: ['placa', null, 'tucano', null] },
} satisfies Record<string, Trecho>;

const itinerario: Clima[] = [
  'manha', 'por-do-sol', 'noite', 'arco-iris', 'manha', 'por-do-sol', 'eclipse',
  'manha', 'noite', 'por-do-sol', 'arco-iris', 'manha', 'noite',
];
const iluminacao = {
  manha: 0xffffff, 'por-do-sol': 0xffc3aa, noite: 0x8596c3, eclipse: 0xaba3c2, 'arco-iris': 0xe2f4f7,
};
const chave = (arquivo: string) => 'inf/' + arquivo;
const especiais: Record<string, string[]> = {
  pr: ['terreno/foz'], ma: ['terreno/lencois'], rj: ['marcos/rj-baia-0', 'marcos/rj-baia-1'],
};
const pisos = {
  urbano: { margem: 'margens/calcada', piso: 'terreno/estrada' },
  rural: { margem: 'margens/acostamento', piso: 'terreno/estrada' },
  mirante: { margem: 'margens/mirante', piso: 'margens/passarela' },
  dunas: { margem: '', piso: 'margens/trilha-areia' },
};
function composicao(estado: string) {
  const id = Object.hasOwn(TRECHOS, estado) ? estado as keyof typeof TRECHOS : 'comercial';
  const trecho: Trecho = TRECHOS[id];
  const horizonte = especiais[id] ?? ['paisagens/' + id];
  return { trecho, horizonte, ...pisos[trecho.ambiente] };
}
function recursos(estado: string, clima: Clima): string[] {
  const { horizonte, margem, piso } = composicao(estado);
  return [...horizonte, piso, ...(margem ? [margem] : []), 'ceu/' + clima];
}
const iniciais = new Set(recursos('comercial', 'manha').map(chave));
function carregar(scene: Phaser.Scene, arquivos: string[], iniciar: boolean): void {
  const pendentes = arquivos.filter(a => !scene.textures.exists(chave(a)));
  if (!pendentes.length) return;
  for (const a of pendentes) scene.load.image(chave(a), 'img/infinito/' + a + '.webp');
  if (iniciar && !scene.load.isLoading()) scene.load.start();
}
export function carregarCenarioInfinito(scene: Phaser.Scene): void {
  carregar(scene, [...recursos('comercial', 'manha'), ...Object.keys(alturas).map(o => 'objetos/' + o)], false);
}
export function anteciparTrecho(scene: Phaser.Scene, estado: string, etapa: number): void {
  carregar(scene, recursos(estado, itinerario[etapa % itinerario.length]!), true);
}

/** Uma única textura por placa, na resolução do HUD. A placa segue a mesma luz dos objetos. */
function placaDaEstrada(scene: Phaser.Scene, estado: string, nome: string): string {
  const id = 'placa-uf/' + estado;
  if (scene.textures.exists(id)) return id;
  const w = Math.max(108, nome.length * 8 + 32);
  const textura = scene.textures.createCanvas(id, w * 2, 96)!;
  const ctx = textura.context;
  ctx.scale(2, 2);
  for (const x of [12, w - 16]) {
    ctx.fillStyle = '#505b62'; ctx.fillRect(x, 25, 5, 23);
    ctx.fillStyle = '#a8b3aa'; ctx.fillRect(x, 25, 2, 23);
  }
  ctx.fillStyle = '#163c3a'; ctx.fillRect(0, 0, w, 30);
  ctx.fillStyle = '#e1e9d1'; ctx.fillRect(2, 2, w - 4, 25);
  ctx.fillStyle = '#266858'; ctx.fillRect(3, 3, w - 6, 23);
  ctx.fillStyle = '#f4f1d9'; ctx.font = 'bold 14px Arial'; ctx.textBaseline = 'middle';
  ctx.fillText(nome, 9, 15);
  ctx.beginPath(); ctx.moveTo(w - 15, 10); ctx.lineTo(w - 9, 15); ctx.lineTo(w - 15, 20);
  ctx.lineWidth = 2; ctx.strokeStyle = '#f4f1d9'; ctx.stroke();
  textura.refresh();
  return id;
}


/** Um anel de uma ou mais imagens nativas. O último pixel de cada parte
 * encontra o primeiro da próxima, inclusive na volta ao início. */
class FaixaContinua {
  private partes: Phaser.GameObjects.Image[] = [];
  private periodo = 0;
  private distancia = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly grupo: Phaser.GameObjects.Container,
      private readonly arquivos: string[], private readonly y: number, private readonly luz: number,
      private readonly origemY = 1) {}

  montar(): void {
    if (this.partes.length || !this.arquivos.every(a => this.scene.textures.exists(chave(a)))) return;
    this.periodo = this.arquivos.reduce((soma, a) => soma + this.scene.textures.getFrame(chave(a)).width, 0);
    const voltas = 1 + Math.ceil(GAME_W / this.periodo);
    for (let i = 0; i < voltas; i++) {
      for (const a of this.arquivos) {
        const parte = this.scene.add.image(0, this.y, chave(a)).setOrigin(0, this.origemY).setTint(this.luz);
        this.partes.push(parte);
        this.grupo.add(parte);
      }
    }
    this.mover(this.distancia);
  }

  mover(distancia: number): void {
    this.distancia = distancia;
    if (!this.periodo) return;
    let x = -(distancia % this.periodo);
    for (const parte of this.partes) {
      parte.x = x;
      parte.visible = x < GAME_W && x + parte.width > 0;
      x += parte.width;
    }
  }
}

export class CenarioInfinito {
  private readonly grupo: Phaser.GameObjects.Container;
  private readonly horizonte: FaixaContinua;
  private readonly margem?: FaixaContinua;
  private readonly pista: FaixaContinua;
  private readonly apoios: { imagem: Phaser.GameObjects.Image; sombra: Phaser.GameObjects.Ellipse }[];
  private readonly trecho: Trecho;
  private readonly placa: string;
  private readonly aoDestruir: () => void;
  private primeiroObjeto = -1;

  constructor(scene: Phaser.Scene, estado: string, etapa: number, clima = itinerario[etapa % itinerario.length]!) {
    const { horizonte, margem, piso, trecho } = composicao(estado);
    this.trecho = trecho;
    this.grupo = scene.add.container(0, 0).setDepth(-1);
    const ceu = scene.add.image(GAME_W / 2, 0, chave('ceu/manha')).setOrigin(.5, 0);
    this.grupo.add(ceu);
    const necessarios = recursos(estado, clima);
    const ativos = new Set(necessarios.map(chave));
    for (const key of scene.textures.getTextureKeys()) {
      if (key.startsWith('inf/') && !key.startsWith('inf/objetos/') && !iniciais.has(key) && !ativos.has(key)) {
        scene.textures.remove(key);
      }
    }
    const faixa = (arquivos: string[], y: number, origemY = 1) => {
      const grupo = scene.add.container(0, 0);
      this.grupo.add(grupo);
      return new FaixaContinua(scene, grupo, arquivos, y, iluminacao[clima], origemY);
    };
    // A borda opaca do passeio cobre apenas a junção: as fundações, trilhos,
    // margens de rios e fachadas fazem parte da própria paisagem.
    this.horizonte = faixa(horizonte, margem ? GROUND_Y - 48 : GROUND_Y - 12);
    if (margem) this.margem = faixa([margem], GROUND_Y - 21);
    this.pista = faixa([piso], GROUND_Y - 24, 0);
    const montar = () => {
      const key = chave('ceu/' + clima);
      if (scene.textures.exists(key)) ceu.setTexture(key);
      ceu.setScale(Math.max(GAME_W / ceu.width, GAME_H / ceu.height));
      // Em telas largas, distribui o corte vertical. O arco deve aparecer
      // acima da copa mesmo quando o mirante está diante de um paredão alto.
      const recorte = Math.max(0, ceu.displayHeight - GAME_H) / 2;
      ceu.y = -recorte - (clima === 'arco-iris' ? 40 : 0);
      this.horizonte.montar();
      this.margem?.montar();
      this.pista.montar();
    };
    this.aoDestruir = () => scene.load.off(Phaser.Loader.Events.COMPLETE, montar);
    scene.load.on(Phaser.Loader.Events.COMPLETE, montar);
    montar();
    carregar(scene, necessarios, true);
    this.placa = placaDaEstrada(scene, estado, trecho.placa);
    this.apoios = Array.from({ length: 3 }, () => {
      const sombra = scene.add.ellipse(0, 0, 1, 1, 0x1d2525, .23);
      const imagem = scene.add.image(0, 0, this.placa).setOrigin(.5, 1).setTint(iluminacao[clima]);
      this.grupo.add([sombra, imagem]);
      return { imagem, sombra };
    });
    if (scene.game.renderer.type === Phaser.CANVAS && (clima === 'noite' || clima === 'eclipse' || clima === 'por-do-sol')) {
      const cor = clima === 'por-do-sol' ? 0xb24c35 : 0x101b40;
      this.grupo.add(scene.add.rectangle(0, 0, GAME_W, GAME_H, cor, clima === 'por-do-sol' ? .12 : .24).setOrigin(0));
    }
    this.posicionar(0);
  }

  posicionar(distancia: number): void {
    const deslocamentoMargem = this.margem ? distancia * .58 : distancia;
    this.pista.mover(distancia);
    this.horizonte.mover(distancia * .095);
    this.margem?.mover(deslocamentoMargem);
    const passo = 784;
    const offset = deslocamentoMargem + passo - GAME_W * .43;
    const primeiro = Math.floor(offset / passo);
    for (let i = 0; i < this.apoios.length; i++) {
      const { imagem, sombra } = this.apoios[i]!;
      const indice = primeiro + i;
      const sequencia = this.trecho.aderecos;
      const item = sequencia[(indice + sequencia.length - 1) % sequencia.length];
      const usar = !!item && (this.trecho.ambiente !== 'dunas' || indice === 1);
      if (usar && primeiro !== this.primeiroObjeto) {
        const placa = item === 'placa';
        imagem.setTexture(placa ? this.placa : chave('objetos/' + item));
        imagem.setScale((placa ? 45 : alturas[item]) / imagem.height);
        const piso = this.trecho.ambiente === 'dunas' ? GROUND_Y - 15 : GROUND_Y - 30;
        imagem.y = piso + (item === 'van-flix' ? 3 : 0);
        sombra.setDisplaySize(imagem.displayWidth * .76, item === 'van-flix' ? 4 : 2.5);
        sombra.y = imagem.y - 1;
      }
      imagem.x = sombra.x = indice * passo - offset;
      imagem.visible = !!usar && imagem.x + imagem.displayWidth / 2 > 0 && imagem.x - imagem.displayWidth / 2 < GAME_W;
      sombra.visible = imagem.visible;
    }
    this.primeiroObjeto = primeiro;
  }

  destroy(): void {
    this.aoDestruir();
    this.grupo.destroy(true);
  }
}
