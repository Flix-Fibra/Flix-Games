import { LARGURA } from './logic';
import { naTela, tela } from './tela';

/**
 * Interface do Sleigh Stack em HTML por cima do canvas 3D, no estilo do Signal Drop: fonte lisa do sistema,
 * placar em caixas escuras translúcidas, botões vermelhos arredondados e fim de jogo com véu desfocado.
 * Estilos em index.html.
 */

const TROFEU =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 2h12v2h4v3a5 5 0 0 1-5 5h-.3A6 6 0 0 1 13 15.9V19h4v3H7v-3h4v-3.1A6 6 0 0 1 7.3 12H7a5 5 0 0 1-5-5V4h4V2Zm0 4H4v1a3 3 0 0 0 2 2.8V6Zm12 0v3.8A3 3 0 0 0 20 7V6h-2Z"/></svg>';
/** gorro do Noel (vidas) */
const GORRO =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#d4142c" d="M4 17C6 8 11 4 16 5c2.5.6 3.6 3 3.8 6.2L17 9.8C16 13 15 15.5 15 17Z"/><rect x="3" y="16" width="14" height="4.5" rx="2.2" fill="#f4f6ff"/><circle cx="19.6" cy="12.2" r="2.4" fill="#f4f6ff"/></svg>';
/** floco de neve (pó mágico) */
const FLOCO =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="#8fd0ff" stroke-width="2" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7"/><path d="m9 3.5 3 2.5 3-2.5M9 20.5l3-2.5 3 2.5M3.6 10.5l3.6-1.3-.7-3.7M20.4 13.5l-3.6 1.3.7 3.7M3.6 13.5l3.6 1.3-.7 3.7M20.4 10.5l-3.6-1.3.7-3.7"/></g></svg>';
const SETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 4l10 8-10 8z"/></svg>';

export type Direcao = 'esq' | 'dir' | 'cima' | 'baixo';

export interface Placar {
  pontos: number;
  recorde: number;
  vidas: number;
  po: number;
  fase: number;
  nome: string;
}

export class Interface {
  /** o jogador tocou em JOGAR ou REINICIAR */
  aoJogar: () => void = () => {};
  /** direções apertadas nos botões de toque */
  readonly apertado: Record<Direcao, boolean> = { esq: false, dir: false, cima: false, baixo: false };
  /** toques no botão do pó desde a última leitura */
  poToques = 0;

  private raiz: HTMLElement;
  private el: Record<string, HTMLElement> = {};
  private ultimo = '';
  private botoes: Partial<Record<Direcao | 'po', HTMLElement>> = {};

  constructor(private toque: boolean) {
    this.raiz = document.getElementById('hud')!;
    const dica = toque
      ? 'Setas para andar e subir.<br />Botão azul joga o <span class="azul">pó mágico</span>.'
      : 'Setas ou WASD para andar e subir.<br />Espaço ou Z joga o <span class="azul">pó mágico</span>.';
    this.raiz.innerHTML = `
      <div class="col esq" data-esq>
        <div class="chip pontos"><b data-pontos>0</b><small>PONTOS</small></div>
        <div class="recorde">${TROFEU}<small>RECORDE</small><b data-recorde>0</b></div>
        <div class="chip itens">
          <small>VIDAS</small><div class="icones" data-vidas></div>
          <small>PÓ MÁGICO</small><div class="icones" data-po></div>
        </div>
      </div>
      <div class="col dir" data-dir>
        <div class="chip fase"><small>FASE</small><b data-fase>1</b><span data-nome></span></div>
        ${toque ? '' : '<p class="ajuda">Setas ou WASD<br />andam e sobem.<br /><br />Espaço ou Z<br />joga o pó mágico.<br /><br />Pise na peça de<br />ponta a ponta<br />para ela cair.</p>'}
      </div>
      <div class="aviso" data-aviso></div>
      <div class="voando" data-voando></div>
      <div class="overlay menu on" data-menu>
        <h1 class="logo"><span>Sleigh</span> <span class="verm">Stack</span></h1>
        <p>Pise nas peças de ponta a ponta para montar<br />os bonecos de neve nos trenós.</p>
        <p class="muted">${dica}</p>
        <p class="menu-recorde" data-menu-recorde>${TROFEU}<span></span></p>
        <button class="botao" data-jogar>JOGAR</button>
        <p class="carregando" data-carregando></p>
      </div>
      <div class="overlay fim" data-fim>
        <div class="fim-titulo">FIM DE JOGO</div>
        <div class="fim-pontos" data-fim-pontos></div>
        <div class="fim-rotulo">PONTOS</div>
        <div class="fim-linha" data-fim-fase></div>
        <div class="fim-linha" data-fim-recorde>${TROFEU}<span></span></div>
        <button class="botao" data-reiniciar>REINICIAR</button>
      </div>`;
    for (const n of ['esq', 'dir', 'pontos', 'recorde', 'vidas', 'po', 'fase', 'nome', 'aviso', 'voando', 'menu', 'menu-recorde', 'jogar', 'carregando', 'fim', 'fim-pontos', 'fim-fase', 'fim-recorde', 'reiniciar'])
      this.el[n] = this.raiz.querySelector(`[data-${n}]`)!;
    this.el.jogar!.addEventListener('click', () => this.aoJogar());
    this.el.reiniciar!.addEventListener('click', () => this.aoJogar());
    if (toque) this.criarBotoes();
    this.posicionar();
  }

  // ---------- telas ----------

  menu(recorde: number): void {
    this.el.menu!.classList.add('on');
    this.el.fim!.classList.remove('on');
    this.raiz.classList.remove('jogando');
    const r = this.el['menu-recorde']!;
    r.hidden = recorde <= 0;
    r.querySelector('span')!.textContent = `RECORDE ${recorde}`;
  }

  carregando(texto: string): void {
    this.el.carregando!.textContent = texto;
  }

  jogar(): void {
    this.el.menu!.classList.remove('on');
    this.el.fim!.classList.remove('on');
    this.raiz.classList.add('jogando');
    this.aviso(null);
  }

  get menuAberto(): boolean {
    return this.el.menu!.classList.contains('on');
  }

  get fimAberto(): boolean {
    return this.el.fim!.classList.contains('on');
  }

  fim(o: { pontos: number; fase: number; novoRecorde: boolean; recorde: number }): void {
    this.el['fim-pontos']!.textContent = String(o.pontos);
    this.el['fim-fase']!.textContent = `CHEGOU NA FASE ${o.fase}`;
    const r = this.el['fim-recorde']!;
    r.classList.toggle('recorde', o.novoRecorde);
    r.querySelector('span')!.textContent = o.novoRecorde ? 'NOVO RECORDE!' : `RECORDE: ${o.recorde}`;
    this.aviso(null);
    this.el.fim!.classList.add('on');
    this.raiz.classList.remove('jogando');
  }

  // ---------- durante a partida ----------

  placar(p: Placar): void {
    const chave = `${p.pontos}|${p.recorde}|${p.vidas}|${p.po}|${p.fase}|${p.nome}`;
    if (chave === this.ultimo) return;
    this.ultimo = chave;
    this.el.pontos!.textContent = String(p.pontos);
    this.el.recorde!.textContent = String(Math.max(p.recorde, p.pontos));
    this.el.vidas!.innerHTML = GORRO.repeat(Math.max(0, p.vidas));
    this.el.po!.innerHTML = FLOCO.repeat(Math.max(0, p.po));
    this.el.fase!.textContent = String(p.fase);
    this.el.nome!.textContent = p.nome;
  }

  /** texto grande no meio da área de jogo (null esconde) */
  aviso(linhas: string[] | null, destaque?: string): void {
    const a = this.el.aviso!;
    if (!linhas) {
      a.classList.remove('on');
      return;
    }
    a.innerHTML = linhas.map((l) => `<div>${esc(l)}</div>`).join('') + (destaque ? `<div class="destaque">${esc(destaque)}</div>` : '');
    a.classList.add('on');
  }

  /** número ou texto que sobe e some no ponto (x, y) do jogo */
  flutuar(x: number, y: number, texto: string, cor: string, grande = false): void {
    const [px, py] = naTela(x, y);
    const d = document.createElement('div');
    d.className = grande ? 'flutua grande' : 'flutua';
    d.textContent = texto;
    d.style.left = `${px}px`;
    d.style.top = `${py}px`;
    d.style.color = cor;
    d.addEventListener('animationend', () => d.remove());
    this.el.voando!.appendChild(d);
  }

  // ---------- layout ----------

  /** colunas do placar dos lados da área de jogo e escala dos textos, para o tamanho atual da janela */
  posicionar(): void {
    const col = tela.ox * tela.k;
    const s = this.raiz.style;
    s.setProperty('--col', `${col}px`);
    // placar: o maior que cabe na coluna (largura) e na altura livre (acima dos botões de toque, no celular)
    const livre = this.toque ? this.posicionarBotoes(col) : tela.alturaPx;
    const u = Math.min(col / 185, livre / (this.toque ? 300 : 345));
    s.setProperty('--u', String(Math.max(0.5, u)));
    // textos no meio da área de jogo acompanham a escala do jogo
    s.setProperty('--k', String(Math.max(0.5, tela.k)));
    const [cx, cy] = naTela(LARGURA / 2, 300);
    s.setProperty('--meio-x', `${cx}px`);
    s.setProperty('--meio-y', `${cy}px`);
  }

  private criarBotoes(): void {
    const ang: Record<Direcao, number> = { esq: 180, dir: 0, cima: -90, baixo: 90 };
    for (const d of ['esq', 'dir', 'cima', 'baixo'] as const) {
      const b = document.createElement('div');
      b.className = 'toque seta';
      b.innerHTML = `<i style="transform:rotate(${ang[d]}deg)">${SETA}</i>`;
      this.raiz.appendChild(b);
      this.botoes[d] = b;
      const solta = (e: PointerEvent) => {
        if (b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId);
        this.apertado[d] = false;
        b.classList.remove('on');
      };
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        this.apertado[d] = true;
        b.classList.add('on');
      });
      b.addEventListener('pointerup', solta);
      b.addEventListener('pointercancel', solta);
      b.addEventListener('lostpointercapture', () => {
        this.apertado[d] = false;
        b.classList.remove('on');
      });
    }
    const po = document.createElement('div');
    po.className = 'toque po';
    po.innerHTML = `${FLOCO}<span>PÓ</span>`;
    po.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.poToques++;
      po.classList.add('on');
    });
    const solta = () => po.classList.remove('on');
    po.addEventListener('pointerup', solta);
    po.addEventListener('pointercancel', solta);
    po.addEventListener('pointerleave', solta);
    this.raiz.appendChild(po);
    this.botoes.po = po;
  }

  /** ← → na coluna da esquerda; ↑ ↓ e o pó na da direita. Devolve a altura livre acima dos botões da esquerda. */
  private posicionarBotoes(col: number): number {
    const h = tela.alturaPx;
    const r = Math.max(26, Math.min(col / 4.6, h * 0.11, 58));
    const yb = h - r - Math.max(14, h * 0.05);
    const xe = col / 2;
    const xd = tela.larguraPx - col / 2;
    const cima = { x: xd, y: yb - r * 2.35 };
    const po = col >= r * 5.4 ? { x: xd - r * 2.5, y: yb - r * 1.18 } : { x: xd, y: cima.y - r * 2.45 };
    const pos: Record<Direcao | 'po', { x: number; y: number }> = {
      esq: { x: xe - r * 1.2, y: yb },
      dir: { x: xe + r * 1.2, y: yb },
      cima,
      baixo: { x: xd, y: yb },
      po,
    };
    for (const [k, p] of Object.entries(pos) as [Direcao | 'po', { x: number; y: number }][]) {
      const b = this.botoes[k];
      if (!b) continue;
      b.style.width = b.style.height = `${r * 2}px`;
      b.style.left = `${p.x - r}px`;
      b.style.top = `${p.y - r}px`;
    }
    // o placar da esquerda não desce até os botões
    const livre = yb - r - 8;
    this.raiz.style.setProperty('--botoes-topo', `${livre}px`);
    return livre;
  }
}

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}
