# Flix Fighters 0.7.2 · Os três especiais

Brasa e Nilo podem lançar o especial em pé, agachados ou durante um salto. Quem segura para baixo desvia do disparo normal e continua vulnerável ao disparo baixo, independentemente da altura de seu personagem. Na 0.7.1, o fogo normal atingia Nilo agachado e Brasa conseguia evitar o raio normal na mesma situação.

| Postura | PC | Celular | Efeito na luta |
| --- | --- | --- | --- |
| Normal | E ou X em pé | Especial em pé | Acerta o adversário em pé. Passa sobre ele agachado. |
| Baixa | S ou ↓ + E ou X | ↓ + Especial | Acerta em pé e agachado. O rival pode bloquear ou saltar por cima. |
| Aérea | W ou ↑ para pular, depois E ou X | Pular e tocar em Especial | Dispara em linha reta à altura das mãos no salto. Pode alcançar um rival no ar. |

As três variantes usam 30 de energia, 24 passos de preparação e 6 px de deslocamento do projétil por passo a 60 Hz. Um acerto simples causa 16 de dano, ou 1 contra a guarda. Quando o especial aéreo precisa terminar a carga durante a descida, o lutador sustenta a posição até a soltura e depois cai. O projétil segue na altura em que foi lançado. A CPU escolhe a postura de ataque pelo que vê do adversário.

## Arte e contato

![Brasa e Nilo disparam em pé, agachados e no ar](fighters-072/seis-especiais.webp)

O especial baixo sai a 104 px do chão para os dois lutadores. No normal, as palmas ficam a 130 px para a Brasa e 143 px para o Nilo. A nova pose de esquiva do Nilo abaixa o topo do cabelo para cerca de 106 px. A Brasa usa a pose profunda desde o primeiro passo da esquiva e o desenho intermediário ao levantar. A orientação das mãos, o eixo de voo e as aparências de fogo e eletricidade distinguem os personagens.

Cada personagem tem arte própria de preparo, soltura e recuperação nas três posturas. Os quadros e os pontos de apoio ficam nas fichas da [Brasa](../../games/fighters/art-source/brasa/README.md) e do [Nilo](../../games/fighters/art-source/nilo/README.md).

## Resultados na versão de revisão

Na build `index-BaGfwX28.js`, o Chrome passou em 40 situações de combate, quatro medições de esquiva e 12 combinações de comandos no teclado e no toque. As medições compararam os pixels desenhados com e sem o projétil enquanto ele cruzava a cabeça do adversário agachado.

| Defesa | Contra o fogo da Brasa | Contra o raio do Nilo |
| --- | --- | --- |
| Agachar diante do normal | 100 de vida, ao menos 4 px de folga | 100 de vida, ao menos 2 px de folga |
| Agachar diante do baixo | 84 de vida | 84 de vida |
| Bloquear o baixo | 99 de vida | 99 de vida |
| Saltar sobre o baixo | 100 de vida | 100 de vida |

O especial aéreo de cada lutador acertou um adversário no salto. [Dados do Chrome](fighters-072/special.json) · [Brasa sob o raio normal](fighters-072/esquiva-brasa-1.webp) · [Nilo sob o fogo normal](fighters-072/esquiva-nilo-1.webp)

Os 58 testes do jogo, a checagem de tipos, a compilação e as 24 verificações de partida e interface passaram. Na suíte completa do repositório foram 656 aprovados e 25 ignorados. O teste de celular foi emulado no Chrome.

## Como reproduzir

Execute `npm run test:fighters`, `npm run typecheck:fighters` e `npm run build:fighters` na raiz. Com a prévia aberta, rode `node games/fighters/tools/browser-qa.cjs` com `QA_BRASA_SPECIAL=verify` e `QA_URL` apontando para a prévia. O roteiro usa os dois lutadores como atacante, inverte o lado da arena e repete os controles com teclado e toque emulado.
