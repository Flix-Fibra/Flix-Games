# Flix Fighters 0.7.1 · Especial da Brasa

Segure **S ou ↓** e aperte **E ou X** para lançar a chama agachada. No celular, segure **↓** com um dedo e toque em **Especial** com o outro. A postura fica definida ao apertar o botão de ataque, inclusive se o comando precisar esperar alguns passos para sair.

## Reprodução do defeito

Na versão 0.7, Brasa se levantava ao usar o especial agachada. A chama saía a 130 px do chão nos dois comandos. Com Nilo em guarda baixa, chegava ao desenho da cabeça e seguia adiante. O motor verificava a altura central do projétil contra um corpo agachado de 108 px. O desenho do Nilo nessa postura chega a aproximadamente 138 px, incluindo o cabelo. O teste em Chrome reproduziu o problema dos dois lados da arena e com teclado e toque. [Captura anterior](fighters-071/antes.webp)

## O que mudou

| Especial | Quadro de disparo | Altura do centro | Avanço da palma em relação ao eixo da Brasa |
| --- | --- | ---: | ---: |
| Em pé | 04 | 130 px | 84 px |
| Agachada | 10 | 104 px | 78 px |

As seis poses novas combinam pernas flexionadas com o tronco e os braços da animação existente. A palma e o antebraço no quadro do disparo mantêm o desenho e a inclinação do original. O fogo percorre 6 px por passo, sempre à altura de saída. Virar para a esquerda espelha o movimento. As faíscas de preparo e recuperação acompanham as mãos nas duas posturas. [Comparação das poses](fighters-071/poses.jpg)

O contato com a cabeça do Nilo agachado considera o núcleo laranja da chama e a posição da testa à frente do tronco. O brilho externo e as pontas do cabelo ficam fora dessa verificação. Nilo pode bloquear o especial ou saltar sobre a chama. O disparo continua custando 30 de energia e causando 16 de dano em um acerto simples, ou 1 na defesa.

## Conferência local

![Lançamento agachado com a mão aberta](fighters-071/lancamento.webp)

![Trajetória horizontal na altura do rosto do Nilo agachado](fighters-071/aproximacao.webp)

A build `index-DM1q2xgH.js` passou nos 12 cenários do especial no Chrome. Nilo terminou com 84 de vida nos acertos em pé e agachado e com 100 no salto. A chama manteve a altura em todos os passos registrados. O rastro cresce com a distância percorrida e deixou livres os antebraços no primeiro quadro. [Medições de trajetória, contato e comandos](fighters-071/chrome.json)

Os 51 testes do jogo passaram, assim como a checagem de tipos e a compilação. A suíte do repositório registrou 649 testes aprovados e 25 ignorados.

O roteiro de navegador combina as duas direções da luta, as duas alturas de disparo e três posições do Nilo (em pé, agachado e saltando). Também envia o comando pelo teclado e por dois toques simultâneos. Para repetir, execute a prévia local e rode `node games/fighters/tools/browser-qa.cjs` com `QA_BRASA_SPECIAL=verify` e `QA_URL` apontando para a prévia. A emulação de toque cobre o comando no Chrome. O desempenho em celular físico continua pendente.
