import { useState } from 'react';
import type { Jogo, Perfil, ResumoAvaliacao } from '../dados/tipos';
import { useAviso } from './Aviso';
import { DetalheJogo } from './DetalheJogo';
import { JogosFiltrados, useFiltroJogos } from './FiltroJogos';

interface Props {
  jogos: Jogo[];
  perfil: Perfil;
  onJogar: (jogo: Jogo) => void;
  onFavoritar: (jogo: Jogo) => Promise<void>;
  onAvaliado?: (jogoId: string, avaliacao: ResumoAvaliacao) => void;
}

/**
 * Página "Jogos": todos os jogos do hub, com pesquisa por nome e filtros (Favoritos, Todos, Novos, Mais jogados e
 * as categorias, que são os gêneros dos jogos). A pesquisa vale dentro do filtro escolhido.
 */
export function Jogos({ jogos, perfil, onJogar, onFavoritar, onAvaliado }: Props) {
  const avisar = useAviso();
  const [aberto, setAberto] = useState<Jogo | null>(null); // jogo aberto no botão "Ver"
  const filtro = useFiltroJogos(jogos, perfil, { comFavoritos: true, semJogos: 'Os jogos chegam em breve.' });
  const { lista } = filtro;

  function jogar(j: Jogo) {
    if (j.pasta) onJogar(j);
    else avisar(`"${j.nome}" chega em breve`);
  }

  // Setas da página do jogo: passam pelos jogos da lista que está na tela (filtro e pesquisa valendo)
  if (aberto) return <DetalheJogo jogo={aberto} perfil={perfil} onJogar={jogar} onFavoritar={onFavoritar} onVoltar={() => setAberto(null)} onAvaliado={onAvaliado}
    lista={lista} onTrocar={setAberto} />;

  return (
    <section className="gx-view ativa" aria-label="Jogos">
      <div className="titulo-pagina">
        <h1>Jogos</h1>
        <p>Escolha um jogo para começar.</p>
      </div>

      {jogos.length === 0 ? (
        <p className="perfil-dica gx-vazio">Os jogos chegam em breve.</p>
      ) : (
        <JogosFiltrados estado={filtro} perfil={perfil} onJogar={jogar} onVer={setAberto} onFavoritar={onFavoritar} />
      )}
    </section>
  );
}
