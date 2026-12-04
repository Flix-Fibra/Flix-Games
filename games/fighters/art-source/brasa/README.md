# Modelo da Brasa

![Modelo usado para conferir as poses](reference.png)

A Brasa é a lutadora mais baixa do elenco. O modelo mantém o rabo de cavalo castanho alto com presilha branca e dourada, a túnica vermelha com acabamento dourado, o short escuro e os sapatos baixos. A guarda tem cerca de 228 px de altura na fonte e 182 px na arena.

Os [21 presets](../../animation-presets.json) estão em [frames](frames). Cada WebP transparente contém uma pose de corpo inteiro voltada para a direita. O jogador também vê esses desenhos espelhados quando troca de lado. A pasta [selection](selection) contém a ilustração e o cenário usados no mural.

- **Passada.** Avanço e recuo têm oito desenhos próprios. O ciclo acompanha 60 px de avanço ou 50 px de recuo. A altura e o apoio mudam conforme o peso passa de uma perna para a outra. A posição do corpo na arena acompanha a simulação em todos os passos, inclusive quando o mesmo desenho dura mais de um passo.
- **Entrada.** Os desenhos 01 a 06 formam o ciclo da corrida. A seguir vêm derrapagem, frenagem, mãos juntas, saudação, palma com a chama e guarda.
- **Ataques.** O terceiro desenho corresponde à extensão do soco, chute, rasteira e golpe no ar. O especial em pé usa os quadros 01 a 06 e o agachado usa 07 a 12. A chama sai das palmas nos quadros 04 e 10. A versão baixa combina a base de pernas flexionadas com o mesmo desenho das mãos e dos antebraços. No jogo, o centro da chama sai a 130 px do chão em pé e a 104 px agachada.
- **Registro.** Os [pivôs](pivots.json) são medidos a partir da esquerda de cada recorte. O último pixel vertical é a referência do chão. Ao alterar uma pose, confira o apoio, o contorno de braços e pernas e o ponto de impacto no jogo.
- **Reconstrução.** Na raiz do repositório, use `python games/fighters/tools/fighter_atlas.py brasa` com Pillow instalado. Cada ação gera seu próprio WebP e uma entrada no índice `public/art/brasa/clips/atlas.json`. A opção `--output PASTA` permite conferir uma nova montagem separadamente.
