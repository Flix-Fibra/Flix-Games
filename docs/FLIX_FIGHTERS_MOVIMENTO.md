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
