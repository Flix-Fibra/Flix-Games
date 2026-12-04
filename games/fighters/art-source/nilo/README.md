# Modelo do Nilo

![Base de luta do Nilo](frames/idle/01.webp)

A base de luta é a referência para o Nilo de perfil, voltado para a direita. O cabelo é branco com sombras azul-gelo e mechas curtas espetadas. O quimono azul sem mangas tem gola larga clara e faixa branca com duas pontas. As faixas dos punhos são azul-claras com desenho branco. Os pés ficam descalços. Mantenha esses detalhes na entrada, na luta, no nocaute e no mural.

## Editar uma ação

1. Escolha a pasta da ação em [frames](frames) conforme o [catálogo do elenco](../../animation-presets.json). Cada WebP transparente guarda uma pose inteira. Os nomes começam em `01.webp` e seguem a ordem da animação.
2. Tome a base de luta como referência de altura, cabeça e comprimento dos membros. Uma guarda em pé tem cerca de 251 px na fonte e aparece com aproximadamente 208 px na arena. Use a mesma escala nos dois eixos. Preserve a redução natural de altura ao dobrar os joelhos, se inclinar ou cair.
3. Ajuste o ponto de apoio horizontal em [pivots.json](pivots.json), em pixels a partir da esquerda da imagem. O último pixel vertical do recorte marca o piso. Salto e ataque aéreo usam a altitude da simulação.
4. Reconstrua as pranchas com `python games/fighters/tools/bake-nilo.py`. Para comparar com a versão anterior, use `--output PASTA`. O jogo lê o índice `public/art/nilo/clips/atlas.json` e as pranchas por ação.
5. Confira a troca de ação na arena, de frente para cada lado. Nos golpes físicos, o terceiro desenho coincide com o contato. Na queda, siga as duas pernas até os pés. O repouso é o último desenho de `ko`.

O [retrato e o mural](selection) derivam da mesma ilustração do Nilo. As faíscas de combate são desenhadas pelo jogo e podem acompanhar as mãos sem entrar no contorno da pose.

Segurar ↓ usa a [guarda agachada original](frames/crouch/02.webp), de 107 × 166 px na fonte e cerca de 89 × 138 px na arena. Ela é a referência de escala, rosto, cabelo e largura de ombros para alterações nessa postura. Durante a passagem de um projétil alto, o Nilo recolhe a cabeça pelo [quadro intermediário](frames/crouch/04.webp), chega à [esquiva profunda](frames/crouch/03.webp) e volta pelos mesmos desenhos. Confira os pés na mesma linha de chão e use a escala 0,83 nos dois eixos em toda a sequência. [Conferência na arena](../../../../docs/TEST_REPORTS/fighters-073.md)

Os [21 quadros do especial](frames/special) formam três sequências de sete desenhos. Em pé o Nilo usa 01 a 07, agachado usa 08 a 14 com os pés apoiados e no salto usa 15 a 21 com os joelhos recolhidos. Ele bate as mãos, abre espaço para a formação da haste, fecha a mão sobre a lança, arma o ombro e arremessa antes de voltar à guarda. A empunhadura acompanha a mão direita enquanto o braço esquerdo aponta para o rival. A haste passa à frente do tronco e os dedos da mão direita fecham sobre ela. Nos quadros 06, 13 e 20 a empunhadura deixa a mão aberta a 143, 104 e 106 px acima do apoio, respectivamente. No ar, soma-se a altitude do salto. A lança e as faíscas são elementos separados das poses.
