# Modelo do Nilo

![Base de luta do Nilo](frames/idle/01.webp)

A base de luta é a referência para o Nilo de perfil, voltado para a direita. O cabelo é branco com sombras azul-gelo e mechas curtas espetadas. O quimono azul sem mangas tem gola larga clara e faixa branca com duas pontas. As faixas dos punhos são azul-claras com desenho branco. Os pés ficam descalços. Mantenha esses detalhes na entrada, na luta, no nocaute e no mural.

## Editar uma ação

1. Escolha a pasta da ação em [frames](frames) conforme o [catálogo do elenco](../../animation-presets.json). Cada WebP transparente guarda uma pose inteira. Os nomes começam em `01.webp` e seguem a ordem da animação.
2. Tome a base de luta como referência de altura, cabeça e comprimento dos membros. Uma guarda em pé tem cerca de 251 px na fonte e aparece com aproximadamente 208 px na arena. Use a mesma escala nos dois eixos. Preserve a redução natural de altura ao dobrar os joelhos, se inclinar ou cair.
3. Ajuste o ponto de apoio horizontal em [pivots.json](pivots.json), em pixels a partir da esquerda da imagem. O último pixel vertical do recorte marca o piso. Salto e ataque aéreo usam a altitude da simulação.
4. Reconstrua as pranchas com `python games/fighters/tools/bake-nilo.py`. Para comparar com a versão anterior, use `--output PASTA`. O jogo lê o índice `public/art/nilo/clips/atlas.json` e as pranchas por ação.
5. Confira a troca de ação na arena, de frente para cada lado. Nos ataques, o terceiro desenho coincide com o contato ou a soltura. Na queda, siga as duas pernas até os pés. O repouso é o último desenho de `ko`.

O [retrato e o mural](selection) derivam da mesma ilustração do Nilo. As faíscas de combate são desenhadas pelo jogo e podem acompanhar as mãos sem entrar no contorno da pose.

A esquiva agachada usa a [terceira pose de agachamento](frames/crouch/03.webp). Nilo aproxima o joelho de trás do chão, dobra o tronco e protege a cabeça com os punhos. Essa pose mede 128 px da sola ao topo do cabelo na fonte e 106,24 px na arena. As duas primeiras poses de agachamento seguem disponíveis na prancha.

Os [quadros de especial](frames/special) têm três sequências de quatro desenhos. Em pé, o Nilo usa 01 a 04. Agachado, usa 05 a 08, com os dois pés apoiados. No salto, usa 09 a 12, com os joelhos recolhidos e os pés suspensos. O raio sai no terceiro desenho de cada sequência. Palmas e antebraços mantêm o ângulo do especial em pé. A altura da saída em relação ao ponto de apoio é de 143, 104 e 106 px, respectivamente. No ar, soma-se a altitude do salto.
