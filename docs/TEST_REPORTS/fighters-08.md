# Flix Fighters 0.8 · A fênix da Brasa e a lança do Nilo

Em pé, agachado ou no ar, o especial exige 100 de energia e consome a barra inteira. Brasa abre os braços em arco, une as palmas e projeta uma fênix cujas asas batem em voo. Nilo bate as mãos, forma uma lança elétrica ao afastá-las, segura a haste e a arremessa. As voltas douradas da guarda e o gume azul são ornamentos originais da arma.

![Cinco momentos dos especiais de Brasa e Nilo no jogo](fighters-08/especiais-na-arena.webp)

[Ver a fênix em movimento](fighters-08/especial-brasa.webm) · [Ver o arremesso da lança](fighters-08/especial-nilo.webm)

## Tempo para ver e reagir

| Momento | O que acontece na arena |
|---|---|
| Preparação · 48 passos, 0,8 s | A coreografia do lançador avança. Rival, câmera, projéteis anteriores e relógio da luta param. Pulo e direções podem ser preparados durante a pausa. |
| Soltura | O projétil aparece à altura da mão. O combate volta e o defensor tem pelo menos 14 passos jogáveis (0,23 s) antes do primeiro possível contato. |
| Voo | A ponta segue na horizontal a 6 px por passo. A postura do rival no momento da passagem determina o acerto. O especial causa 32 de dano em um acerto isolado, com redução em combo e 1 de dano no bloqueio. |

No chão, o tiro normal passa sobre quem se agacha. O tiro baixo acerta o rival agachado e pode ser evitado saltando. No ar, é possível usar um dash por salto com dois toques em A/D ou nas setas laterais, inclusive no controle por toque. A gravidade continua atuando. Em espaço livre, os 12 passos de dash cobrem 152 px no avanço ou 124,64 px no recuo.

## Resultado da revisão local

- Os 66 testes do jogo passaram. A suíte do repositório teve 664 testes aprovados e 25 ignorados. A verificação de tipos e a compilação passaram.
- No Chrome, o roteiro dos especiais cobriu 40 combinações de postura, alvo e direção, 12 comandos de teclado/toque e oito situações à queima-roupa. Tocar para pular durante a preparação do rival funcionou na retomada em quatro casos. Nos disparos normais, a fênix passou 8 px acima do Nilo agachado e a lança passou 4 px acima da Brasa nos dois sentidos.
- Os roteiros de movimento cobriram seis dashes terrestres e seis aéreos. Também foram conferidos a distância entre os corpos, a câmera e os 21 presets de cada personagem.
- O roteiro geral passou 25 verificações no Chrome 158. Em 299 intervalos entre quadros por condição, o contador marcou 60 FPS em velocidade normal e 59 FPS com CPU emulada a 4× mais lenta. O percentil 95 dos intervalos foi de 16,8 ms nas duas condições. O roteiro geral e o dos especiais foram repetidos na compilação final `index-DhSPgjSq.js`. Os controles de celular foram exercitados por toque emulado. Faltam medições em celular e PC de entrada físicos.

## Reprodução

Na raiz do repositório, execute `npm run test:fighters`, `npm run typecheck:fighters` e `npm run build:fighters`. Abra a prévia com `npm run preview -w games/fighters -- --port 5190`. Para reproduzir as verificações em Chromium, aponte `QA_URL` para a prévia e rode `node games/fighters/tools/browser-qa.cjs`. Use `QA_BRASA_SPECIAL=1` para o roteiro dos dois especiais e `QA_MOVEMENT_ONLY=1` para movimento e dash.
