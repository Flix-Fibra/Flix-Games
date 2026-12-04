import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent as EventoPonteiro } from 'react';
import { iniciais } from '../dados/apelido';
import { regraDoRanking, vistoHa } from '../dados/formatar';
import { servico } from '../dados/servico';
import type { Comentario, Jogo, Perfil, ResumoAvaliacao } from '../dados/tipos';
import { useAviso } from './Aviso';
import { BotaoFavoritar } from './BotaoFavoritar';
import { GaleriaJogo } from './GaleriaJogo';
import { CapaJogo, Play, Seta } from './Icones';
import { Linha, SemRanking, useRanking } from './ListaRanking';

interface Props {
  jogo: Jogo;
  perfil: Perfil;
  onJogar: (jogo: Jogo) => void;
  onFavoritar: (jogo: Jogo) => Promise<void>;
  onVoltar: () => void;
  /** Avisa a nova média depois que o jogador avalia (os cartões dos jogos mostram a nota). */
  onAvaliado?: (jogoId: string, avaliacao: ResumoAvaliacao) => void;
  /** Lista de onde o jogo foi aberto (na ordem da tela): as setas dos lados passam para o anterior e o próximo dela. */
  lista?: Jogo[];
  onTrocar?: (jogo: Jogo) => void;
}

const LIMITE = 500;

/** Página do jogo: jogar, avaliar (1 a 5 estrelas), ranking e comentários dos clientes. */
export function DetalheJogo({ jogo, perfil, onJogar, onFavoritar, onVoltar, onAvaliado, lista, onTrocar }: Props) {
  const fav = perfil.favoritos.includes(jogo.id);
  const avisar = useAviso();
  const [avaliacao, setAvaliacao] = useState<ResumoAvaliacao | null>(null);
  const [comentarios, setComentarios] = useState<Comentario[] | null>(null);
  const [erro, setErro] = useState(false);
  const { linhas: top, erro: erroRanking } = useRanking(jogo, `${perfil.id}|${perfil.partidas}`);

  // Brilho do topo da página nas cores deste jogo
  useEffect(() => {
    document.documentElement.style.setProperty('--c1', jogo.cor1);
    document.documentElement.style.setProperty('--c2', jogo.cor2);
  }, [jogo.cor1, jogo.cor2]);

  useEffect(() => {
    let ativo = true;
    setErro(false);
    servico.detalhesJogo(jogo.id)
      .then((d) => { if (ativo) { setAvaliacao(d.avaliacao); setComentarios(d.comentarios); } })
      .catch(() => { if (ativo) { setErro(true); setComentarios([]); } });
    window.scrollTo({ top: 0 });
    return () => { ativo = false; };
  }, [jogo.id, perfil.id]);

  // Anterior e próximo na lista de onde veio, dando a volta nas pontas (do último volta ao primeiro)
  const i = lista ? lista.findIndex((j) => j.id === jogo.id) : -1;
  const vizinhos = lista && onTrocar && i >= 0 && lista.length > 1
    ? { anterior: lista[(i - 1 + lista.length) % lista.length]!, proximo: lista[(i + 1) % lista.length]! }
    : null;
  // Troca de jogo com a página deslizando como um card: a atual sai para um lado e a nova entra pelo outro.
  // As animações são da Web Animations API, sobre `translate`: a animação de entrada da página (.gx-view, "entra")
  // fica valendo sobre transform e opacity, e uma animação feita por script tem prioridade sobre a do CSS.
  const pagina = useRef<HTMLElement>(null);
  const pendente = useRef<{ lado: 'anterior' | 'proximo'; saida?: Animation } | null>(null);
  const semMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const trocar = (lado: 'anterior' | 'proximo', saida?: Animation) => {
    if (!vizinhos) return;
    pendente.current = { lado, saida };
    onTrocar!(vizinhos[lado]);
  };
  // Jogo novo na tela: entra pelo lado de onde veio (antes da pintura, para não piscar no meio)
  useLayoutEffect(() => {
    const p = pendente.current, el = pagina.current;
    pendente.current = null;
    if (!p || !el) return;
    const lado = p.lado === 'proximo' ? 1 : -1;
    if (!semMovimento()) {
      // depois de um deslize vem de mais longe (continua o movimento do dedo); nas setas e no teclado, um passo curto
      const de = p.saida ? Math.round(window.innerWidth * 0.5) : 48;
      el.animate([{ translate: `${lado * de}px 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }],
        { duration: p.saida ? 300 : 260, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
    p.saida?.cancel();
  }, [jogo.id]);

  // Deslizar o dedo na parte de cima da página (da capa até o texto do Sobre, antes das imagens, que deslizam
  // sozinhas) passa de jogo. Só toque: com mouse, arrastar continua selecionando texto. touch-action: pan-y no CSS
  // deixa a rolagem vertical com o navegador e entrega o movimento horizontal aqui.
  const gesto = useRef<{ id: number; x: number; y: number; horizontal: boolean | null; trilha: { x: number; t: number }[] } | null>(null);
  const ignorarClique = useRef(false);
  const toqueInicio = (e: EventoPonteiro<HTMLElement>) => {
    if (!vizinhos || e.pointerType !== 'touch' || !e.isPrimary || !pagina.current) return;
    const alvo = e.target instanceof Element ? e.target : null;
    if (alvo?.closest('.gx-galeria, input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
    // termina onde começam as imagens (sem galeria, no fim do Sobre)
    const galeria = pagina.current.querySelector('.gx-galeria'), sobre = pagina.current.querySelector('.gx-secao');
    const limite = galeria ? galeria.getBoundingClientRect().top : sobre ? sobre.getBoundingClientRect().bottom : Infinity;
    if (e.clientY >= limite) return;
    gesto.current = { id: e.pointerId, x: e.clientX, y: e.clientY, horizontal: null, trilha: [{ x: e.clientX, t: e.timeStamp }] };
  };
  const toqueMove = (e: EventoPonteiro<HTMLElement>) => {
    const g = gesto.current, el = pagina.current;
    if (!g || !el || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    // decide uma vez, depois de 8 px: mais de lado que de cima a baixo é troca de jogo; senão, deixa rolar
    if (g.horizontal === null && Math.hypot(dx, dy) > 8) {
      g.horizontal = Math.abs(dx) > Math.abs(dy);
      if (g.horizontal) el.style.willChange = 'translate';
    }
    if (!g.horizontal) return;
    g.trilha.push({ x: e.clientX, t: e.timeStamp });
    while (g.trilha.length > 2 && e.timeStamp - g.trilha[0]!.t > 100) g.trilha.shift(); // só os últimos ~100 ms
    if (!semMovimento()) el.style.translate = `${dx}px 0`; // a página acompanha o dedo, na mesma medida
  };
  const toqueFim = (e: EventoPonteiro<HTMLElement>, valeu: boolean) => {
    const g = gesto.current, el = pagina.current;
    if (!g || !el || e.pointerId !== g.id) return;
    gesto.current = null;
    if (!g.horizontal) return;
    const dx = e.clientX - g.x;
    const inicio = g.trilha[0]!;
    const velocidade = (e.clientX - inicio.x) / Math.max(1, e.timeStamp - inicio.t); // px/ms no fim do gesto
    const largura = window.innerWidth;
    // passa com um quinto da tela, ou com um peteleco rápido no mesmo sentido
    const passa = valeu && (Math.abs(dx) >= largura * 0.2 || (Math.abs(velocidade) >= 0.35 && Math.abs(dx) >= 20 && Math.sign(velocidade) === Math.sign(dx)));
    el.style.translate = '';
    el.style.willChange = '';
    if (!passa) {
      if (dx && !semMovimento()) el.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 220, easing: 'cubic-bezier(.16,1,.3,1)' });
      return;
    }
    // o toque que terminou o gesto não pode virar clique no Jogar, nas estrelas ou no favorito
    ignorarClique.current = true;
    window.setTimeout(() => { ignorarClique.current = false; }, 400);
    const lado = dx < 0 ? 'proximo' : 'anterior'; // dedo para a esquerda traz o próximo, como virar página
    if (semMovimento()) { trocar(lado); return; }
    // a página termina de sair pelo lado do dedo, no ritmo do gesto, e só então o jogo troca
    const resta = largura - Math.abs(dx);
    const duracao = Math.min(220, Math.max(90, resta / Math.max(Math.abs(velocidade), 1.6)));
    const saida = el.animate([{ translate: `${dx}px 0` }, { translate: `${Math.sign(dx) * largura}px 0`, opacity: 0.3 }],
      { duration: duracao, easing: 'cubic-bezier(.3,.6,.6,1)', fill: 'forwards' });
    saida.onfinish = () => trocar(lado, saida);
  };

  // Setas do teclado também passam de jogo (fora de campos de texto e sem janela aberta por cima)
  useEffect(() => {
    if (!vizinhos) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      const alvo = e.target instanceof Element ? e.target : null; // o alvo pode ser a própria janela, que não tem closest
      if (alvo?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      if (document.documentElement.classList.contains('jogo-aberto')) return;
      trocar(e.key === 'ArrowLeft' ? 'anterior' : 'proximo');
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [vizinhos?.anterior.id, vizinhos?.proximo.id, onTrocar]); // eslint-disable-line react-hooks/exhaustive-deps

  async function avaliar(nota: number) {
    try {
      const r = await servico.avaliar(jogo.id, nota);
      setAvaliacao(r);
      onAvaliado?.(jogo.id, r);
      avisar(`Você deu ${nota} ${nota === 1 ? 'estrela' : 'estrelas'}`);
    } catch (e) { avisar(e instanceof Error ? e.message : 'Não foi possível avaliar.'); }
  }

  return (
    <section ref={pagina} className={'gx-view ativa gx-detalhe' + (vizinhos ? ' com-deslize' : '')} aria-label={jogo.nome}
      onPointerDown={toqueInicio} onPointerMove={toqueMove}
      onPointerUp={(e) => toqueFim(e, true)} onPointerCancel={(e) => toqueFim(e, false)}
      onClickCapture={(e) => { if (ignorarClique.current) { e.preventDefault(); e.stopPropagation(); ignorarClique.current = false; } }}>
      <button type="button" className="gx-voltar" onClick={onVoltar}>‹ Voltar</button>

      {/* Topo no estilo de página de produto: capa, nome, categoria com a média, e Jogar com a nota ao lado */}
      {/* div, não <header>: o estilo global transforma todo <header> na barra fixa do topo */}
      {/* O alto da página fica na cor do jogo (brilho do topo); a animação do jogo em ação está na galeria, abaixo de Sobre */}
      <div className={'gx-detalhe-topo' + (vizinhos ? ' com-setas' : '')}>
        {vizinhos && (
          <>
            <button type="button" className="gx-detalhe-seta anterior" onClick={() => trocar('anterior')}
              aria-label={`Jogo anterior: ${vizinhos.anterior.nome}`} title={vizinhos.anterior.nome}><Seta lado="esq" /></button>
            <button type="button" className="gx-detalhe-seta proximo" onClick={() => trocar('proximo')}
              aria-label={`Próximo jogo: ${vizinhos.proximo.nome}`} title={vizinhos.proximo.nome}><Seta lado="dir" /></button>
          </>
        )}
        <span data-capa={jogo.id} className="gx-cartao-capa gx-detalhe-capa" style={{ '--t1': jogo.cor1, '--t2': jogo.cor2 } as CSSProperties}>
          <CapaJogo jogo={jogo} />
        </span>
        <div className="gx-detalhe-info">
          <h1 className="gx-detalhe-nome">{jogo.nome}</h1>
          <p className="gx-detalhe-sub">{jogo.genero}<Media avaliacao={avaliacao} /></p>
          <div className="gx-detalhe-acoes">
            <button type="button" className="gx-btn gx-btn-jogar gx-detalhe-jogar"
              onClick={() => (jogo.pasta ? onJogar(jogo) : avisar(`"${jogo.nome}" chega em breve`))}>
              <Play /><span>{jogo.pasta ? 'Jogar' : 'Em breve'}</span>
            </button>
            <BotaoFavoritar favorito={fav} className="gx-detalhe-fav"
              onAlternar={() => onFavoritar(jogo).then(() => avisar(fav ? 'Removido dos favoritos' : 'Adicionado aos favoritos')).catch((e: Error) => avisar(e.message))} />
            <Estrelas nota={avaliacao?.minha ?? 0} onNota={avaliar} />
          </div>
        </div>
      </div>

      <section className="gx-secao">
        <h2 className="gx-secao-titulo">Sobre</h2>
        <p className="gx-secao-texto">{jogo.descricao}</p>
        <GaleriaJogo jogo={jogo} />
      </section>

      {/* Comentários à esquerda e ranking à direita (no celular, um embaixo do outro) */}
      <div className="gx-detalhe-colunas">
      <section className="gx-secao gx-col-comentarios">
        <h2 className="gx-secao-titulo">Comentários{comentarios && comentarios.length > 0 ? <span className="gx-secao-conta">{comentarios.length}</span> : null}</h2>
        <NovoComentario jogo={jogo} perfil={perfil} onPublicado={(c) => setComentarios((l) => [c, ...(l ?? [])])} />
        {comentarios === null ? <p className="perfil-dica">Carregando…</p>
          : erro ? <p className="perfil-dica">Não foi possível carregar os comentários.</p>
          : comentarios.length === 0 ? <p className="gx-secao-nota">Ninguém comentou ainda. Seja o primeiro.</p>
          : (
            <ul className="gx-lista-comentarios">
              {comentarios.map((c) => (
                <ItemComentario key={c.id} c={c} onApagado={() => setComentarios((l) => (l ?? []).filter((x) => x.id !== c.id))} />
              ))}
            </ul>
          )}
      </section>
      {jogo.ranking && (
        <section className="gx-secao gx-col-ranking">
          <h2 className="gx-secao-titulo">Ranking</h2>
          <p className="gx-secao-nota">{regraDoRanking(jogo)}</p>
          <ol className="gx-top gx-detalhe-ranking">
            {top === null ? <li className="perfil-dica">Carregando…</li>
              : top.length === 0 ? <li><SemRanking erro={erroRanking} /></li>
              : top.slice(0, 10).map((l) => <Linha key={l.posicao + l.apelido} l={l} jogo={jogo} />)}
          </ol>
        </section>
      )}

      </div>
    </section>
  );
}

function Media({ avaliacao }: { avaliacao: ResumoAvaliacao | null }) {
  if (!avaliacao?.total) return null;
  const media = avaliacao.media ?? 0;
  return (
    <span className="gx-media" aria-label={`Nota ${media.toLocaleString('pt-BR')} de 5, ${avaliacao.total} avaliações`}>
      <span aria-hidden="true"> · ★ </span>
      {media.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
      <span aria-hidden="true"> ({avaliacao.total})</span>
    </span>
  );
}

function Estrelas({ nota, onNota }: { nota: number; onNota: (n: number) => void }) {
  const [sobre, setSobre] = useState(0);
  const mostrar = sobre || nota;
  return (
    <div className="gx-avaliar">
      <div className="gx-estrelas" role="radiogroup" aria-label="Sua nota" onMouseLeave={() => setSobre(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={nota === n} aria-label={`Dar ${n} ${n === 1 ? 'estrela' : 'estrelas'}`}
            className={'gx-estrela' + (n <= mostrar ? ' cheia' : '')} onMouseEnter={() => setSobre(n)} onClick={() => onNota(n)}>
            ★
          </button>
        ))}
      </div>
      <span className="gx-avaliar-rotulo">{nota ? 'Sua nota' : 'Avaliar'}</span>
    </div>
  );
}

function NovoComentario({ jogo, perfil, onPublicado }: { jogo: Jogo; perfil: Perfil; onPublicado: (c: Comentario) => void }) {
  const avisar = useAviso();
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (t.length < 2 || enviando) return;
    setEnviando(true);
    setMsg(null);
    try {
      onPublicado(await servico.comentar(jogo.id, t));
      setTexto('');
      avisar('Comentário publicado');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Não foi possível publicar.');
    } finally { setEnviando(false); }
  }

  return (
    <form className="gx-novo-comentario" onSubmit={enviar}>
      <span className="gx-com-av" style={{ background: perfil.cor }} aria-hidden="true">{iniciais(perfil.apelido)}</span>
      <div className="gx-novo-campo">
        <textarea value={texto} maxLength={LIMITE} rows={3} placeholder={`O que você achou de ${jogo.nome}?`}
          aria-label="Escreva um comentário" onChange={(e) => { setTexto(e.target.value); setMsg(null); }} />
        <div className="gx-novo-rodape">
          <small className={msg ? 'gx-novo-erro' : 'perfil-dica'} role={msg ? 'alert' : undefined}>
            {msg ?? 'Sem links, e-mails ou telefones. Seja gentil.'}
          </small>
          <small className="perfil-dica">{texto.length}/{LIMITE}</small>
          <button type="submit" className="btn" disabled={enviando || texto.trim().length < 2}>{enviando ? 'Publicando…' : 'Publicar'}</button>
        </div>
      </div>
    </form>
  );
}

function ItemComentario({ c, onApagado }: { c: Comentario; onApagado: () => void }) {
  const avisar = useAviso();
  const [confirmar, setConfirmar] = useState<'apagar' | 'denunciar' | null>(null);
  const [denunciado, setDenunciado] = useState(false);

  async function agir() {
    try {
      if (confirmar === 'apagar') { await servico.apagarComentario(c.id); onApagado(); avisar('Comentário apagado'); }
      else { await servico.denunciarComentario(c.id); setDenunciado(true); avisar('Obrigado! A equipe vai revisar.'); }
    } catch (e) { avisar(e instanceof Error ? e.message : 'Não foi possível completar.'); }
    setConfirmar(null);
  }

  return (
    <li className="gx-comentario">
      <span className="gx-com-av" style={{ background: c.cor }} aria-hidden="true">{iniciais(c.apelido)}</span>
      <div className="gx-com-corpo">
        <p className="gx-com-cab"><strong>{c.apelido}{c.meu && ' (você)'}</strong><span>{vistoHa(c.criadoEm)}</span></p>
        <p className="gx-com-texto">{c.texto}</p>
        <div className="gx-com-acoes">
          {confirmar ? (
            <>
              <span>{confirmar === 'apagar' ? 'Apagar seu comentário?' : 'Denunciar este comentário?'}</span>
              <button type="button" onClick={agir}>Sim</button>
              <button type="button" onClick={() => setConfirmar(null)}>Não</button>
            </>
          ) : c.meu ? (
            <button type="button" onClick={() => setConfirmar('apagar')}>Apagar</button>
          ) : denunciado ? (
            <span>Denunciado</span>
          ) : (
            <button type="button" onClick={() => setConfirmar('denunciar')}>Denunciar</button>
          )}
        </div>
      </div>
    </li>
  );
}
