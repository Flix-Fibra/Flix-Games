/**
 * Novidades do Início (card "Novidades", o primeiro da fileira). Fonte única: este arquivo, atualizado pela equipe
 * a cada entrega que o jogador percebe (jogo novo no catálogo, mudança visível na plataforma).
 *
 * REGRA DO PROJETO (03/12/2026): toda melhoria que o jogador percebe entra aqui no mesmo commit ou PR da melhoria,
 * antes do deploy. Quem publica confere se o que vai ao ar já tem novidade. Detalhes no CLAUDE.md da raiz.
 *
 * Regras:
 * - mais recente primeiro; `data` no formato AAAA-MM-DD;
 * - texto para o cliente: o que ele ganha, sem detalhe técnico;
 * - `tipo: 'jogo'` leva `jogoId` e só aparece quando o jogo está no catálogo publicado (novidade de jogo que ainda
 *   não está no hub fica guardada aqui e aparece sozinha quando ele entrar); sem `texto`, usa a descrição do jogo.
 *   A data dela também põe o jogo no filtro "Novos" da aba Jogos por DIAS_DE_NOVO dias.
 *
 * - `tipo: 'conteudo'`: novidade dentro de um jogo que já está no catálogo (cenário novo, fases, modo, personagem,
 *   mudança que o jogador sente na partida). Leva `jogoId`, `titulo` e `texto`; aparece em Atualizações com o nome do
 *   jogo (tocar abre o jogo) e só enquanto o jogo estiver no catálogo publicado. Não mexe no filtro "Novos".
 *
 * - `imagem` (opcional, quando ajuda a entender): caminho em web/public/novidades/ (WebP, 16:9, ~960 px de largura),
 *   com `imagemAlt` descrevendo o que ela mostra. Sem dado pessoal real na imagem (use perfis de teste).
 *
 * O "ranking" das novidades não vem daqui: são os líderes de cada jogo, lidos da API na hora (sem somar pontuações
 * de jogos diferentes, que medem coisas diferentes; ver Q20 em docs/andamento.md).
 */
export type TipoNovidade = 'jogo' | 'conteudo' | 'plataforma';

export interface Novidade {
  data: string;
  tipo: TipoNovidade;
  titulo: string;
  texto?: string;
  jogoId?: string;
  imagem?: string;
  imagemAlt?: string;
}

export const NOVIDADES: Novidade[] = [
  {
    data: '2026-12-04',
    tipo: 'plataforma',
    titulo: 'Tema claro mais suave',
    texto: 'No tema claro, o item escolhido e os botões marcados agora ficam em cinza, em vez de preto.',
  },
  {
    data: '2026-12-03',
    tipo: 'plataforma',
    titulo: 'Favoritos com pesquisa e filtros',
    texto: 'Nos Favoritos do Início, agora dá para pesquisar pelo nome e filtrar por categoria, novos e mais jogados, como na aba Jogos.',
  },
  {
    data: '2026-12-03',
    tipo: 'plataforma',
    titulo: 'Veja cada jogo em ação',
    texto: 'Na página de cada jogo, em Sobre, agora tem uma animação do jogo rodando e novas imagens, para você conhecer antes de jogar.',
  },
  {
    data: '2026-12-03',
    tipo: 'conteudo',
    jogoId: 'g07',
    titulo: 'Nova habilidade: onda de choque',
    texto: 'No Pátio de Bobinas, a Iara aprende a onda de choque: no meio do pulo, aperte para baixo e ataque ao mesmo tempo para bater no chão e derrubar os inimigos por perto. A barra amarela avisa quando ela está pronta.',
  },
  {
    data: '2026-12-03',
    tipo: 'conteudo',
    jogoId: 'g07',
    titulo: 'Iara com combo e ataques no ar',
    texto: 'A Iara agora encadeia três golpes seguidos, ataca durante o pulo e pode mergulhar em direção ao chão. No primeiro chefe, um aviso ensina a hora certa de atacar.',
  },
  {
    data: '2026-12-03',
    tipo: 'plataforma',
    titulo: 'Passe de jogo em jogo',
    texto: 'Na página de cada jogo, as setas dos lados levam ao jogo anterior e ao próximo, sem precisar voltar para a lista. No celular, é só deslizar o dedo para o lado.',
  },
  {
    data: '2026-12-03',
    tipo: 'plataforma',
    titulo: 'Editar perfil e avatar pela aba Perfil',
    texto: 'Na aba Perfil, os botões Editar perfil e Editar avatar abrem direto a troca de nickname, nome e cor e o editor do seu personagem.',
  },
  {
    data: '2026-12-03',
    tipo: 'conteudo',
    jogoId: 'g02',
    titulo: 'Voo cada vez mais rápido',
    texto: 'O avião acelera a cada obstáculo que você passa, até chegar à velocidade máxima. Quanto mais longe, maior o desafio.',
  },
  {
    data: '2026-12-03',
    tipo: 'plataforma',
    titulo: 'Seu recorde em qualquer aparelho',
    texto: 'O recorde que aparece dentro dos jogos agora fica guardado na sua conta: não zera mais quando você abre o jogo de novo e vale em qualquer aparelho.',
  },
  {
    data: '2026-12-03',
    tipo: 'conteudo',
    jogoId: 'g01',
    titulo: 'Moedas, loja e paisagens do Brasil',
    texto: 'Junte moedas nas corridas e troque por equipamentos na loja; as moedas ficam guardadas na sua conta. As fases agora duram um minuto e atravessam paisagens de várias regiões do Brasil.',
  },
  {
    data: '2026-12-02',
    tipo: 'conteudo',
    jogoId: 'g07',
    titulo: 'Cada fase conta no ranking',
    texto: 'Cada fase concluída já soma pontos no ranking, sem precisar chegar ao topo da torre.',
  },
  { data: '2026-12-01', tipo: 'jogo', jogoId: 'g08', titulo: 'Sleigh Stack chegou' },
  { data: '2026-12-01', tipo: 'jogo', jogoId: 'g07', titulo: 'Zênite chegou' },
  {
    data: '2026-11-30',
    tipo: 'conteudo',
    jogoId: 'g01',
    titulo: 'Duelos contra chefes e cenários em movimento',
    texto: 'Os portais agora levam a duelos contra seis chefes, como o Rei do Ping e o Porteiro 404, com ataques altos e rasteiros para desviar. Os cenários ganharam movimento, e o jogo, efeitos sonoros.',
  },
  {
    data: '2026-11-30',
    tipo: 'conteudo',
    jogoId: 'g01',
    titulo: 'Pontuações acima de 1 milhão',
    texto: 'Partidas com mais de 1 milhão de pontos agora contam no ranking, inclusive as que tinham ficado de fora.',
  },
  {
    data: '2026-11-27',
    tipo: 'conteudo',
    jogoId: 'g06',
    titulo: 'Mira com rebote',
    texto: 'A linha de mira agora para na parede e mostra para onde a bola vai depois de bater.',
  },
  {
    data: '2026-11-27',
    tipo: 'plataforma',
    titulo: 'Pausa nos jogos',
    texto: 'A barra de cima dos jogos ganhou o botão de pausa. E, ao tocar no X, o jogo pausa e pergunta se você quer mesmo sair, para ninguém perder a partida sem querer.',
  },
  {
    data: '2026-11-26',
    tipo: 'conteudo',
    jogoId: 'g06',
    titulo: 'Minigolfe em 3D com 25 buracos',
    texto: 'Visual novo em 3D e um percurso de 25 buracos: 9 fases novas para aprender e as 16 antigas em ordem de dificuldade. Pás do moinho, blocos e pistões agora empurram a bola de verdade.',
  },
  { data: '2026-11-25', tipo: 'jogo', jogoId: 'g02', titulo: 'Voo Rasante chegou' },
  { data: '2026-11-25', tipo: 'jogo', jogoId: 'g06', titulo: 'Minigolfe Flix chegou' },
  {
    data: '2026-11-24',
    tipo: 'plataforma',
    titulo: 'Ranking geral com Pontos Flix',
    texto: 'Agora há um ranking que reúne todos os jogos. Em cada jogo, sua melhor partida do mês vale até 1.000 Pontos Flix, conforme quantos jogadores você superou; o geral soma tudo e recomeça no dia 1 de cada mês. No ranking de cada jogo, escolha o jogo pela lista com pesquisa e veja o recorde de todos os tempos ou só o do mês.',
  },
  { data: '2026-11-24', tipo: 'jogo', jogoId: 'g09', titulo: 'Sinal Verde chegou' },
  { data: '2026-11-23', tipo: 'jogo', jogoId: 'g12', titulo: 'Flix Grid chegou' },
  {
    data: '2026-11-19',
    tipo: 'plataforma',
    titulo: 'Seu personagem dentro dos jogos',
    texto: 'O personagem que você cria aqui agora aparece nos jogos, começando pelo Network Snake. E, enquanto você joga, a plataforma por trás fica parada para o jogo rodar mais leve.',
  },
  {
    data: '2026-11-19',
    tipo: 'plataforma',
    titulo: 'Pesquisa e novos filtros em Jogos',
    texto: 'Procure um jogo pelo nome, veja os Novos e os Mais jogados e confira a nota de cada jogo em estrelas. O coração abaixo de cada jogo favorita sem precisar abrir.',
    imagem: '/novidades/pesquisa-e-filtros.webp',
    imagemAlt: 'Aba Jogos com o campo de pesquisa, os filtros Favoritos, Todos, Novos e Mais jogados e os jogos com a nota em estrelas',
  },
  {
    data: '2026-11-19',
    tipo: 'plataforma',
    titulo: 'Nickname único e nome no ranking',
    texto: 'Cada jogador tem um nickname só seu, que ninguém mais pode usar. Ao criar o perfil, você escolhe a cor e informa nome e sobrenome; o nome só aparece no ranking, discretamente abaixo do nickname, se você ligar essa opção.',
    imagem: '/novidades/nickname-e-nome.webp',
    imagemAlt: 'Criação de perfil com a cor de fundo escolhida, nickname, nome, sobrenome e a opção de mostrar o nome no ranking',
  },
  {
    data: '2026-11-19',
    tipo: 'plataforma',
    titulo: 'Ficha do jogador e favoritos no Início',
    texto: 'Selecione o seu personagem para ver a ficha do jogador, com foto 3x4 e o seu avatar de corpo inteiro. Os jogos que você marcou com o coração ficam no card Favoritos. Prefere não ter avatar? Escolha “Sem avatar” no editor.',
  },
  { data: '2026-11-19', tipo: 'jogo', jogoId: 'g04', titulo: 'Space Ping chegou' },
  {
    data: '2026-11-18',
    tipo: 'plataforma',
    titulo: 'Editor de personagem novo',
    texto: 'Visuais desenhados pela equipe Flix: dezenas de combinações de corpo e cabelo para montar o seu personagem.',
    imagem: '/novidades/editor-de-personagem.webp',
    imagemAlt: 'Editor de personagem com os visuais de cabelo e a opção Sem avatar',
  },
  { data: '2026-11-18', tipo: 'jogo', jogoId: 'g15', titulo: 'Nest Shot chegou' },
  { data: '2026-11-18', tipo: 'jogo', jogoId: 'g14', titulo: 'Signal Drop chegou' },
  { data: '2026-11-18', tipo: 'jogo', jogoId: 'g01', titulo: 'Network Runner chegou' },
  {
    data: '2026-11-18',
    tipo: 'plataforma',
    titulo: 'Até 4 jogadores por conta',
    texto: 'Cada conta Flix pode ter até 4 perfis, cada um com apelido, ranking e progresso próprios.',
  },
  {
    data: '2026-11-18',
    tipo: 'plataforma',
    titulo: 'Plataforma mais rápida',
    texto: 'Animações mais leves em qualquer aparelho, e o Network Snake responde na hora a cada curva.',
  },
  { data: '2026-11-17', tipo: 'jogo', jogoId: 'g10', titulo: 'Estoque Flix chegou' },
  { data: '2026-11-17', tipo: 'jogo', jogoId: 'g03', titulo: 'Network Snake no ar' },
];

/** Quantos dias um jogo fica no filtro "Novos" da aba Jogos, contados da data da novidade dele. */
export const DIAS_DE_NOVO = 30;

/**
 * Jogos novos: os que têm novidade do tipo 'jogo' nos últimos DIAS_DE_NOVO dias, do mais recente para o mais antigo.
 * A data de chegada do jogo é a da novidade: uma fonte só, a mesma que aparece no card Novidades do Início.
 */
export function jogosNovos<T extends { id: string }>(jogos: T[], hoje = new Date()): T[] {
  const limite = new Date(hoje.getTime() - DIAS_DE_NOVO * 86_400_000);
  const porId = new Map(jogos.map((j) => [j.id, j]));
  const vistos = new Set<string>();
  return NOVIDADES.filter((n) => n.tipo === 'jogo' && n.jogoId && new Date(`${n.data}T12:00:00`) >= limite)
    .sort((a, b) => b.data.localeCompare(a.data))
    .flatMap((n) => {
      const j = porId.get(n.jogoId!);
      if (!j || vistos.has(j.id)) return [];
      vistos.add(j.id);
      return [j];
    });
}

/** "19 de nov." a partir de AAAA-MM-DD (meio-dia, para o fuso não trocar o dia). */
export function dataDaNovidade(data: string): string {
  return new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
}
