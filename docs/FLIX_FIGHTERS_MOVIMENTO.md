# Flix Fighters · movimento e referências

Pesquisa de 04/12/2026. O objetivo desta revisão é fazer o pé acompanhar o deslocamento e o contato visual coincidir com o acerto, inclusive ao saltar ou abaixar.

## O que aproveitar dos jogos de luta

| Referência | Aplicação no protótipo |
|---|---|
| O guia de *Injustice 2* descreve a defesa ao segurar a direção oposta ao adversário e um modo de prática com gravação. [WB Games](https://dcgamessupport.wbgames.com/hc/en-us/articles/360001922507-Injustice-2-Beginner-Guide) | Recuar mantém a guarda e reduz a velocidade. A direção muda quando os lutadores trocam de lado. Como evolução de baixo custo, um boneco de treino com ações repetíveis ajudaria a avaliar alcance e recuperação. |
| Mariel Cartwright apresenta o processo de animação de *Skullgirls*, com foco em leitura e resposta durante golpes rápidos. [Palestra da animadora na GDC](https://www.youtube.com/watch?v=Mw0h9WmBlsw) | Distribuir desenhos entre antecipação, contato e retorno. A corrida precisa mostrar alternância de apoio dos pés. A pose de impacto precisa aparecer no primeiro instante em que o jogo permite acertar. |
| A equipe de *Guilty Gear Xrd* detalha a construção da aparência desenhada de seus personagens numa produção 3D. [Apresentação da Arc System Works na GDC](https://media.gdcvault.com/gdc2015/presentations/Motomura_Junya_GuiltyGearXrd.pdf) | Usar a silhueta como critério de revisão. Em tamanho real de jogo, a rasteira deve ficar claramente abaixo da linha da cintura, e a perna do ataque aéreo precisa se destacar do tronco. |

## Existem animações gratuitas?

| Opção | O que oferece | Como entraria no projeto |
|---|---|---|
| [Dojo Jim, publicado pelo autor](https://opengameart.org/content/dojo-jim) | Prancha 2D de 25 quadros, caminhada, soco e combo. A página identifica licença CC0. | Referência rápida de cadência. A resolução de 64×64 e o desenho do personagem diferem das ilustrações de Brasa e Nilo. |
| [Universal Animation Library, Quaternius](https://quaternius.com/packs/universalanimationlibrary.html) | Biblioteca humanoide 3D com locomoção e combate, CC0. Há uma edição gratuita parcial e edições mais completas. | Para um elenco maior, testar um movimento da edição gratuita num esqueleto comum em Blender e renderizar pranchas 2D. Exige adaptar um modelo a cada lutador. |
| [Mixamo, perguntas frequentes da Adobe](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) | Animações para bípedes, acesso com Adobe ID. A Adobe permite o uso de personagens e animações em jogos comerciais. | Outra opção para estudar movimento ou animar um modelo próprio. Antes de versionar arquivos-fonte de terceiros, conferir os termos de distribuição aplicáveis. |

Os três recursos foram pesquisados. O jogo usa os desenhos produzidos para Brasa e Nilo. Para estes dois lutadores, acrescentar intermediários aos modelos aprovados evita refazer os personagens em 3D. Para avaliar um futuro fluxo com esqueleto, o experimento mais barato seria uma única caminhada, comparando tempo de autoria, estabilidade do pé e resultado em tamanho de tela.

## Critérios práticos de revisão

1. **Entrada da Brasa.** Ver a corrida em velocidade normal e depois quadro a quadro. Conferir alternância dos pés, frenagem, ausência de salto lateral na troca de pose e posição da sombra.
2. **Ataque.** Exercitar abaixo, acima e fora do alcance do rival. Conferir que o efeito nasce na região atingida, só uma vez por golpe. O especial deve sair da palma nos dois lados da arena.
3. **Controle.** Testar na mesma partida as duas famílias de teclas, o ataque durante salto diagonal e a defesa após cruzar o rival. Um toque rápido entre dois passos da simulação tem que sobreviver até a leitura de entrada.
4. **Desempenho.** Medir mediana e P95 entre quadros com o desenho completo. Uma média próxima de 60 FPS pode esconder um intervalo de 33 ms durante a entrada. Validar também no computador mais fraco disponível e em celular físico.

## Revisão 0.4 · passada e salto por cima

A distância entre os pés e o chão expôs um problema na 0.3. O pé do saltador atingia 126,1 px acima do piso. Os corpos em guarda mediam aproximadamente 184 px e 207 px. A regra liberava a passagem a partir de apenas 85 px de separação vertical. Era possível cruzar pelo tronco e também bater no corpo durante a descida e voltar ao lado de partida.

| Referência observada | Comparação com o Fighters |
|---|---|
| O guia de Ryu em *Street Fighter X Tekken* apresenta 4 quadros de preparação e indica 35 quadros no campo de duração tanto para o salto vertical quanto para o diagonal. O guia também ilustra o uso do salto para trocar o lado de ataque. [Tabela e exemplos da Capcom](https://static.capcom.com/streetfighter/downloads/04P_sf_Ryu.pdf#page=2) | Medimos 43 passos com os pés fora do chão na 0.3. Na 0.4 são 41 a 60 Hz, com ápice de 231,6 px. O salto responde de imediato. A semelhança buscada foi cruzar com um arco curto e legível. Os campos de tempo dos dois jogos têm convenções diferentes. |
| Em *Guilty Gear Xrd*, a equipe posa quadros-chave individualmente e descreve a decisão de desativar a interpolação automática entre eles. [Apresentação da Arc System Works, p. 27](https://media.gdcvault.com/gdc2015/presentations/Motomura_Junya_GuiltyGearXrd.pdf#page=27) | Na 0.3, quatro poses da Brasa completavam um ciclo em apenas 44 px. A troca de desenho também alterava a posição do tronco e dos pés. A revisão priorizou manter o pé de apoio no mesmo ponto da arena e deslocar o quadril por cima dele. |

O manual de *Ultra Street Fighter IV* descreve dois toques para a frente ou para trás como comando de dash. No Fighters, a janela escolhida para os dois toques é de 12 passos, ou 0,20 s. O avanço de 101 px e o recuo de 82,82 px são parâmetros próprios. A câmera responde à distância entre os lutadores e à aproximação da parede, conforme a referência de enquadramento pedida para a arena. [Manual da Capcom, p. 4](https://static.capcom.com/manuals/usfiv/USFIV_360_DMNL_EN.pdf#page=4)

Para repetir a medida, colocar os lutadores em solo plano, dar um único comando de salto diagonal e contar os passos até voltar ao chão. Com 120 px entre os centros e adversário parado, na 0.3 a Brasa cruzava a 89 px de altura e o Nilo pousava do mesmo lado. Na 0.4 ambos passam a cerca de 231 px. O teste de regressão repete o caso com os dois lutadores à esquerda e à direita, a distâncias iniciais de 50, 90, 120 e 150 px, verifica a altura na troca de lado e a orientação depois do pouso. Contra uma CPU que se movimenta, a distância inicial e a reação do adversário mudam o ponto de encontro.

Os recursos de animação de terceiros pesquisados na 0.3 seguem como opções para elencos futuros. Para esta revisão trabalhamos com a arte própria aprovada e a versão anterior do jogo como controle para a comparação visual.

## Revisão 0.5 · aprovação visual de animações

Na captura que motivou a revisão, a Brasa vence com um chute e o Nilo cai à direita. O defeito se reproduzia também ao exibir o quadro 22 da prancha antiga do Nilo sobre uma cor lisa. Os dois joelhos levantados, somados ao volume extra da calça junto ao quadril, davam a leitura de três pernas. O vencedor continuava na pose do último ataque. Em um nocaute aéreo havia ainda um problema independente: a simulação deixava de aplicar gravidade assim que fechava o placar.

Antes de aprovar uma animação de luta:

1. **Inspecionar a arte isolada.** Usar a guarda aprovada como referência de tamanho da cabeça e comprimento dos membros. Seguir visualmente cada perna da pelve ao joelho e ao pé, inclusive a perna mais distante. Conferir braços, roupa, contorno e pontos de apoio nos quadros intermediários. Quando o contorno sugere um membro extra, corrigir ou trocar o desenho.
2. **Conferir a transição em movimento.** Ver a sequência a velocidade normal e quadro a quadro. Observar se o pé plantado desliza, se o joelho inverte a dobra ou se um braço aparece em dois lugares na troca de pose. Conferir as duas orientações e o instante em que o controle é solto.
3. **Reproduzir a situação completa na arena.** Capturar o golpe final, a queda, o repouso e a pose do vencedor, primeiro no chão e depois com o derrotado no ar. Uma derrota por tempo, com vida restante, pede uma reação diferente. Conferir placar, próximo round e revanche em separado.
4. **Guardar as duas evidências.** A telemetria comprova qual resultado e quadro o jogo selecionou. O recorte do canvas mostra se aquela pose tem leitura anatômica convincente. Repetir a revisão visual sempre que a prancha mudar.

A reprodução e as capturas desta correção ficam no [relatório da 0.5](TEST_REPORTS/fighters-05.md).
