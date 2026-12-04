import { useMemo, useState } from 'react';
import type { Jogo, Perfil } from '../dados/tipos';
import { jogosNovos } from '../dados/novidades';
import { normalizarBusca } from '../dados/formatar';
import { CartaoJogo } from './CartaoJogo';
import { Coracao, Lupa } from './Icones';

const TODOS = 'Todos';
const FAVORITOS = 'Favoritos';
const NOVOS = 'Novos';
const MAIS_JOGADOS = 'Mais jogados';

export interface EstadoFiltro {
  filtro: string;
  setFiltro: (f: string) => void;
  busca: string;
  setBusca: (b: string) => void;
  /** botões de filtro, na ordem da tela, com quantos jogos cada um tem */
  filtros: (readonly [string, number])[];
  /** jogos na tela: filtro escolhido e pesquisa valendo (as setas da página do jogo passam por eles) */
  lista: Jogo[];
  /** mensagem quando a lista fica vazia */
  vazio: string;
}

/**
 * Pesquisa por nome e filtros (Todos, Novos, Mais jogados e as categorias, que são os gêneros dos jogos) sobre uma
 * lista de jogos. Usado na aba Jogos (com o filtro Favoritos, antes de Todos) e nos Favoritos do Início (sobre os
 * favoritos, sem esse filtro). O estado fica em quem chama: voltar da página do jogo encontra a mesma pesquisa.
 */
export function useFiltroJogos(jogos: Jogo[], perfil: Perfil, { comFavoritos, semJogos }: { comFavoritos: boolean; semJogos: string }): EstadoFiltro {
  const [filtro, setFiltro] = useState(TODOS);
  const [busca, setBusca] = useState('');

  // Categorias vêm dos próprios jogos: aparece só categoria que tem jogo, com a contagem.
  const categorias = useMemo(() => {
    const conta = new Map<string, number>();
    for (const j of jogos) conta.set(j.genero, (conta.get(j.genero) ?? 0) + 1);
    return [...conta.entries()].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
  }, [jogos]);

  const favoritos = comFavoritos ? jogos.filter((j) => perfil.favoritos.includes(j.id)) : [];
  const novos = useMemo(() => jogosNovos(jogos), [jogos]);
  // Mais jogados: só quem já teve partida terminada, do mais para o menos jogado (empate: ordem da lista)
  const maisJogados = useMemo(() => jogos.filter((j) => (j.partidas ?? 0) > 0).sort((a, b) => (b.partidas ?? 0) - (a.partidas ?? 0)), [jogos]);

  // Filtro que sumiu (a última categoria dos favoritos saiu da lista): volta a Todos
  const existe = filtro === TODOS || filtro === NOVOS || filtro === MAIS_JOGADOS || (comFavoritos && filtro === FAVORITOS)
    || categorias.some(([c]) => c === filtro);
  const atual = existe ? filtro : TODOS;
  const doFiltro = atual === TODOS ? jogos : atual === FAVORITOS ? favoritos : atual === NOVOS ? novos
    : atual === MAIS_JOGADOS ? maisJogados : jogos.filter((j) => j.genero === atual);
  const termo = normalizarBusca(busca);
  const lista = termo ? doFiltro.filter((j) => normalizarBusca(j.nome).includes(termo)) : doFiltro;

  // Favoritos vem antes de Todos; depois, Novos e Mais jogados; por fim, as categorias
  const filtros = [
    ...(comFavoritos ? [[FAVORITOS, favoritos.length] as const] : []),
    [TODOS, jogos.length] as const, [NOVOS, novos.length] as const, [MAIS_JOGADOS, maisJogados.length] as const, ...categorias,
  ];

  const vazio = jogos.length === 0 ? semJogos
    : termo ? `Nenhum jogo com “${busca.trim()}” no nome${atual === TODOS ? '' : ` em ${atual}`}.`
    : atual === FAVORITOS ? 'Você ainda não tem favoritos. Toque no coração abaixo de um jogo para favoritá-lo.'
    : atual === NOVOS ? 'Nenhum jogo chegou nos últimos 30 dias.'
    : atual === MAIS_JOGADOS ? 'Ninguém terminou uma partida ainda.'
    : 'Nenhum jogo nesta categoria.';

  return { filtro: atual, setFiltro, busca, setBusca, filtros, lista, vazio };
}

interface Props {
  estado: EstadoFiltro;
  perfil: Perfil;
  onJogar: (jogo: Jogo) => void;
  onVer: (jogo: Jogo) => void;
  onFavoritar: (jogo: Jogo) => Promise<void>;
  /** "remover": lixeira no lugar do coração (Favoritos do Início) */
  favoritoComo?: 'alternar' | 'remover';
}

/** Pesquisa, filtros e grade de cartões: o mesmo bloco na aba Jogos e nos Favoritos. */
export function JogosFiltrados({ estado, perfil, onJogar, onVer, onFavoritar, favoritoComo }: Props) {
  const { filtro, setFiltro, busca, setBusca, filtros, lista, vazio } = estado;
  return (
    <>
      <label className="gx-busca">
        <Lupa />
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Pesquisar jogos pelo nome"
          aria-label="Pesquisar jogos pelo nome" autoComplete="off" enterKeyHint="search" />
      </label>

      <div className="gx-categorias" role="tablist" aria-label="Filtros">
        {filtros.map(([nome, n]) => (
          <button key={nome} type="button" role="tab" aria-selected={filtro === nome}
            className={'gx-categoria' + (filtro === nome ? ' ativo' : '') + (nome === FAVORITOS ? ' fav' : '')} onClick={() => setFiltro(nome)}>
            {nome === FAVORITOS && <Coracao />}{nome}<span className="gx-categoria-n">{n}</span>
          </button>
        ))}
      </div>

      {lista.length === 0 && <p className="perfil-dica gx-vazio">{vazio}</p>}
      <ul className="gx-grade-jogos">
        {lista.map((j) => (
          <CartaoJogo key={j.id} jogo={j} favorito={perfil.favoritos.includes(j.id)}
            onJogar={onJogar} onVer={onVer} onFavoritar={onFavoritar} favoritoComo={favoritoComo} />
        ))}
      </ul>
    </>
  );
}
