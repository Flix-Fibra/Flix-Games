import { useCallback, useEffect, useState } from 'react';
import { iniciais, limparNome, nomeCompleto } from '../dados/apelido';
import { formatarPontos, tipoAparelho, vistoHa } from '../dados/formatar';
import { servico } from '../dados/servico';
import type { AlteracaoPerfil, Aparelho, Jogo, Perfil as TPerfil } from '../dados/tipos';
import { EditorPersonagem } from './personagem/EditorPersonagem';
import { fotoDoRosto } from '../personagem/flix';
import { useAviso } from './Aviso';
import { Camera, IconeAparelho, Lapis, Mini, Pessoa, Trocar, Trofeu } from './Icones';
import { EditarPerfil } from './QuemVaiJogar';

interface Props {
  jogos: Jogo[];
  perfil: TPerfil;
  perfis: TPerfil[];
  /** Paleta de cores de fundo do perfil (vem da API), para o formulário de editar. */
  cores: string[];
  onSalvar: (dados: AlteracaoPerfil) => Promise<void>;
  onTrocarPerfil: () => void;
  onSair: () => Promise<void>;
  onAtualizado: (p: TPerfil) => void;
}

export function Perfil({ jogos, perfil, perfis, cores, onSalvar, onTrocarPerfil, onSair, onAtualizado }: Props) {
  const avisar = useAviso();
  const [aparelhos, setAparelhos] = useState<Aparelho[] | null>(null);
  const [editor, setEditor] = useState(false); // editor do personagem
  const [editando, setEditando] = useState(false); // formulário "Editar perfil" (nickname, nome, cor)
  const fecharEdicao = useCallback(() => setEditando(false), []);
  // Foto do rosto do personagem salvo
  const [foto, setFoto] = useState<string | null>(null);
  useEffect(() => {
    setFoto(null);
    if (!perfil.personagem) return;
    let ativo = true;
    void fotoDoRosto(perfil.personagem).then((u) => { if (ativo) setFoto(u); });
    return () => { ativo = false; };
  }, [perfil.personagem]);

  useEffect(() => { servico.aparelhos().then(setAparelhos).catch(() => setAparelhos([])); }, []);

  const comRanking = jogos.filter((j) => j.ranking);
  const comPosicao = comRanking.filter((j) => perfil.jogos[j.id]?.posicao);
  const melhor = [...comPosicao].sort((a, b) => perfil.jogos[a.id]!.posicao! - perfil.jogos[b.id]!.posicao!)[0];
  const feitas = perfil.conquistas.filter((c) => c.feita).length;

  async function salvarEdicao(dados: AlteracaoPerfil) {
    await onSalvar(dados); // erro volta para o formulário, que mostra a mensagem
    avisar('Perfil salvo');
  }

  async function ocultar(valor: boolean) {
    try {
      await onSalvar({ oculto: valor });
      avisar(valor ? 'Seu perfil está oculto no ranking' : 'Seu perfil voltou a aparecer no ranking');
    } catch (err) { avisar(err instanceof Error ? err.message : 'Não foi possível salvar.'); }
  }

  // Ligar a exibição envia junto o nome do perfil (a API exige nome para mostrar)
  async function mostrarNome(valor: boolean) {
    const n = limparNome(perfil.nome ?? '');
    if (valor && !n) { avisar('Preencha o nome em Editar perfil para mostrá-lo no ranking.'); return; }
    try {
      await onSalvar(valor ? { nome: n, sobrenome: limparNome(perfil.sobrenome ?? ''), mostrarNome: true } : { mostrarNome: false });
      avisar(valor ? 'Seu nome aparece no ranking, abaixo do nickname' : 'Seu nome não aparece mais no ranking');
    } catch (err) { avisar(err instanceof Error ? err.message : 'Não foi possível salvar.'); }
  }

  async function desconectar(a: Aparelho) {
    try {
      if (a.atual) { await onSair(); return; }
      await servico.desconectarAparelho(a.id);
      setAparelhos((lista) => lista?.filter((x) => x.id !== a.id) ?? null);
      avisar(`${a.nome} desconectado`);
    } catch (err) { avisar(err instanceof Error ? err.message : 'Não foi possível desconectar.'); }
  }

  return (
    <section className="gx-view ativa" aria-label="Perfil">
      <div className="titulo-pagina">
        <h1>Meu perfil</h1>
        <p>Como os outros clientes veem você no Flix Games</p>
      </div>

      <div className="perfil">
        <section className="card perfil-conta">
          <div className="perfil-foto">
            <button className="perfil-avatar" type="button" aria-label="Editar personagem" style={{ background: perfil.cor, color: '#fff' }}
              onClick={() => setEditor(true)}>
              <span id="p-avatar">{foto ? <img className="avatar-foto" src={foto} alt="" draggable={false} /> : iniciais(perfil.apelido)}</span>
              <span className="perfil-avatar-trocar" aria-hidden="true"><Camera />Trocar</span>
            </button>
          </div>
          <div className="perfil-dados">
            <h2>{perfil.apelido}</h2>
            {nomeCompleto(perfil) && <p className="gx-nome-real">{nomeCompleto(perfil)}{perfil.mostrarNome ? '' : ' · só você vê'}</p>}
            <p>Cliente Flix · jogando desde {perfil.desde}</p>
            <span className="perfil-papel">Nível {perfil.nivel}</span>
          </div>
          <div className="perfil-acoes">
            <button className="btn light gx-trocar" type="button" onClick={() => setEditando(true)}><Lapis />Editar perfil</button>
            {/* O avatar também abre o editor ao toque, mas o "Trocar" sobre ele só aparece com o mouse: no celular, este botão é o caminho visível */}
            <button className="btn light gx-trocar" type="button" onClick={() => setEditor(true)}><Pessoa />Editar avatar</button>
            <button className="btn light gx-trocar" type="button" onClick={onTrocarPerfil}><Trocar />Trocar perfil</button>
            <button className="btn light gx-trocar" type="button" onClick={() => void onSair()}>Sair da conta</button>
          </div>
          <dl className="perfil-fatos">
            <div><dt>Partidas</dt><dd>{perfil.partidas.toLocaleString('pt-BR')}</dd></div>
            <div><dt>Conquistas</dt><dd>{feitas} de {perfil.conquistas.length}</dd></div>
            <div><dt>Melhor posição</dt><dd>{melhor ? `${perfil.jogos[melhor.id]!.posicao}º · ${melhor.nome}` : '—'}</dd></div>
          </dl>
        </section>

        <div className="perfil-grade">
          <section className="card">
            <h3>Privacidade no ranking</h3>
            <p className="perfil-dica">Nickname, nome e cor ficam em <strong>Editar perfil</strong>, no cartão acima.</p>
            <div className="perfil-form">
              <label className="gx-switch">
                <input type="checkbox" checked={perfil.mostrarNome} onChange={(e) => mostrarNome(e.target.checked)} />
                <span className="gx-switch-trilho" aria-hidden="true" />
                <span><strong>Mostrar meu nome no ranking</strong><small>Desligado, só você vê o seu nome. Ligado, ele aparece discretamente abaixo do nickname.</small></span>
              </label>
              <label className="gx-switch">
                <input type="checkbox" checked={perfil.oculto} onChange={(e) => ocultar(e.target.checked)} />
                <span className="gx-switch-trilho" aria-hidden="true" />
                <span><strong>Ocultar meu perfil do ranking</strong><small>Outros clientes não veem seu nickname nem sua posição.</small></span>
              </label>
            </div>
          </section>

          <section className="card">
            <h3>Minhas posições</h3>
            <ul className="gx-lista">
              {comRanking.map((j) => {
                const s = perfil.jogos[j.id];
                return (
                  <li key={j.id}>
                    <Mini jogo={j} />
                    <span><strong>{j.nome}</strong><small>{s?.posicao ? `Recorde: ${formatarPontos(s.melhor ?? 0, j.unidade)}` : 'Ainda não jogou'}</small></span>
                    <span className="gx-pos-grande">{s?.posicao ? `${s.posicao}º` : '—'}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card">
            <h3>Conquistas</h3>
            <div className="gx-conquistas">
              {perfil.conquistas.map((c) => (
                <div key={c.nome} className={'gx-conquista' + (c.feita ? '' : ' bloq')}>
                  <div className="gx-conquista-ic"><Trofeu /></div>
                  <strong>{c.nome}</strong><small>{c.desc}</small>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <h3>Aparelhos conectados</h3>
            <p className="perfil-dica">Sair desconecta só o aparelho escolhido. Os outros continuam conectados.</p>
            <ul className="aparelhos">
              {aparelhos === null ? <li className="perfil-dica">Carregando…</li> : aparelhos.map((a) => (
                <li key={a.id} className={'aparelho' + (a.atual ? ' atual' : '')}>
                  <span className="aparelho-icone"><IconeAparelho tipo={tipoAparelho(a.nome)} /></span>
                  <span className="aparelho-texto">
                    <strong>{a.nome}{a.atual && <span className="selo-aparelho">Este aparelho</span>}</strong>
                    <span>{a.atual ? 'agora' : vistoHa(a.vistoEm)}</span>
                  </span>
                  <button className="btn light aparelho-sair" type="button" onClick={() => desconectar(a)}>{a.atual ? 'Sair' : 'Desconectar'}</button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      {editor && <EditorPersonagem perfil={perfil} onSalvo={onAtualizado} onFechar={() => setEditor(false)} />}
      {editando && <EditarPerfil perfil={perfil} perfis={perfis} cores={cores} onSalvar={salvarEdicao} onFechar={fecharEdicao} />}
    </section>
  );
}
