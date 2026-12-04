# Flix Fighters 0.4 — passada, salto, dash e câmera

Revisão de 04/12/2026. O jogo roda localmente em Windows, em Phaser Canvas a 960 × 540, com simulação de 60 passos por segundo.

## Comparação visual com a 0.3

[Brasa antes e depois](fighters-04/brasa-comparacao.webp) · [Nilo antes e depois](fighters-04/nilo-comparacao.webp)

As animações lado a lado usam a versão 0.3 do commit `804b0ad` e a 0.4. O adversário fica parado e as versões recebem as mesmas entradas a partir das mesmas posições. A caminhada e o salto foram amostrados a cada dois passos da simulação com enquadramento fixo para facilitar a comparação. Os vídeos de partida abaixo mostram o enquadramento dinâmico.

| Medida | 0.3 | 0.4 |
|---|---:|---:|
| Altura máxima dos pés no salto | 126,1 px | 231,6 px |
| Passos fora do chão, a 60 Hz | 43 | 41 |
| Um ciclo de avanço da Brasa | 4 desenhos em 44 px | 32 fases em 72 px |
| Um ciclo de avanço do Nilo | 8 desenhos em 80 px | 24 fases em 114 px |
| Espaço entre os limites físicos da arena | 880 px | 1.184 px |

No desenho da nova passada da Brasa, a sola de apoio variou até 0,50 px na escala do jogo. No avanço do Nilo, a maior diferença de altura da cabeça entre poses adjacentes caiu de 12,45 px para 0,83 px. São medidas dos desenhos, separadas da taxa de apresentação do navegador. O recuo preserva a guarda. As folhas e os dois geradores de movimento estão no [manifesto de arte](../../games/fighters/assets.manifest.json).

## Provas no navegador

- [Brasa parte da seleção e cruza a CPU normal](fighters-04/salto-brasa.webm). Um dos cinco cenários inicia a partida normalmente. Os outros quatro padronizam a distância, zeram a energia inicial da CPU e adiam a primeira esquiva para comparar dispositivos. A CPU continua podendo andar e atacar.
- [Salto do Nilo no celular emulado](fighters-04/salto-mobile.webp). O gesto de arrastar uma direção para cima usa um polegar. Em paisagem, as barras e o relógio liberam o rosto no ápice.
- [Dash da Brasa](fighters-04/dash-brasa.webm) e [dash do Nilo](fighters-04/dash-nilo.webm). A suíte exercita A, D, as duas setas laterais e os dois botões de toque, com 101 px de avanço e 82,82 px de recuo em espaço livre. A animação tem impulso, deslocamento e freada. Não há invulnerabilidade.
- [Câmera até a ponta direita](fighters-04/camera-direita.webm). A área de luta se estende 152 px além de cada parede antiga. A câmera acompanha o par, abre no extremo e também pode se afastar quando os lutadores ficam longe entre si. O HUD fica fixo na tela.

A suíte do Fighters passou em 33 testes. A suíte do repositório passou em 631 e ignorou 25. A checagem de tipos e o build passaram. O roteiro geral do Chrome passou em 24 verificações e o de movimento em 13 cenários (5 saltos, 6 dashes e 2 extremos). Os testes incluem salto vertical e diagonal, colisão na parede, mudança de guarda após trocar de lado, acerto que interrompe o dash e manutenção dos dois lutadores visíveis. [Saída geral](fighters-04/browser.json) · [Telemetria do movimento](fighters-04/movement.json)

## Desempenho e limites

No Chrome 158, em 299 intervalos por condição, a mediana entre quadros foi de 16,7 ms e o percentil 95 de 16,8 ms em velocidade normal. Com CPU desacelerada 4×, a mediana foi de 33,3 ms e o percentil 95 de 83,3 ms. Há engasgos perceptíveis nessa condição. A medição é breve, em Chrome headless com GPU desativada e outras atividades locais durante a sessão. O teste com toque ocorreu em viewport móvel emulado. Desempenho em celular físico e conforto do gesto ainda precisam de avaliação em aparelho. A pasta de arte do jogo ocupa 6.310.840 bytes no disco.

## Reproduzir a validação

Na raiz, rode `npm run test:fighters`, `npm run typecheck:fighters` e `npm run build:fighters`. Inicie a prévia com `npm run preview -w games/fighters -- --port 5190`. Para o roteiro geral e o de movimento, em PowerShell:

```powershell
$env:QA_URL = 'http://127.0.0.1:5190/'
$env:QA_OUTPUT = 'games/fighters/qa-local/v04-smoke'
$env:QA_MOVEMENT_ONLY = '0'
node games/fighters/tools/browser-qa.cjs
$env:QA_OUTPUT = 'games/fighters/qa-local/v04'
$env:QA_MOVEMENT_ONLY = '1'
node games/fighters/tools/browser-qa.cjs
```

Os dados sobre os jogos de referência e a comparação de duração e altura estão no [estudo de movimento](../FLIX_FIGHTERS_MOVIMENTO.md).
