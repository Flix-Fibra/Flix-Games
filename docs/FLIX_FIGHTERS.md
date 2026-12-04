# Flix Fighters — protótipo 0.8

## Ficha de gameplay (04/12/2026)

Nilo e Brasa duelam na Estação Aurora. O jogador controla a distância, escolhe quando socar, encadear um chute ou gastar a barra cheia no especial. No PC, recuar ativa a guarda. No toque, soltar a direção também protege. O ataque padrão muda de acordo com a postura, com golpes distintos no chão, agachado e no salto. Um empate repete o round. Quem conquista duas vitórias leva a partida.

O salto diagonal permite passar por cima do adversário e virar no pouso. No celular, arrastar para cima enquanto segura uma direção salta para aquele lado.

Dois toques na mesma direção dão um dash de 152 px para a frente ou aproximadamente 125 px para trás em espaço livre. No ar, há um dash por salto. No chão, um lutador para a 112 px do eixo do rival. Os golpes ainda alcançam o adversário nessa distância. A arena tem 1.184 px entre os limites de deslocamento. A câmera acompanha o centro da luta e abre junto às extremidades ou quando os jogadores se afastam.

No último golpe, o ataque se encerra e o corpo continua sujeito à gravidade. Nocaute, vitória, empate e derrota por tempo têm estados de apresentação próprios. O jogador perde por tempo com a vida que tinha quando o relógio zerou.

A seleção mostra um mural com uma ilustração própria para cada lutador. Brasa corre até seu lugar, freia e saúda. A apresentação de cada lutador acompanha a contagem 3, 2, 1. FIGHT! coincide com a liberação dos controles e do relógio de 99 segundos. As pranchas dos lutadores, retratos, arena e ícones têm arquivos separados. O [guia](../games/fighters/README.md) descreve comandos de PC e de toque, execução e localização das artes.

## Decisão de base

Conferência de fontes em 03/12/2026; inspeção de código/licença, não benchmark entre motores.

| Candidato | Evidência | Decisão |
|---|---|---|
| [Ikemen GO](https://github.com/ikemen-engine/Ikemen-GO) / [fiiight web](https://github.com/mathmati/fiiight) | `LICENCE.txt` MIT; port usa Go/WASM e WebGL2 (`engine/src/render_webgl2.go`). O README do port identifica conteúdo CC-NC no demo e dependência de GPU real. | Não incorporar o demo. Pipeline MUGEN e port mais complexos para este protótipo e PCs modestos. |
| [Neon Rumble](https://github.com/hao035414-cmyk/neon-rumble) | `LICENSE` MIT ©2026 koma; `src/engine.js` e `src/fighter.js` separam simulação, estados, hitboxes e rounds do desenho. | Boa referência de arquitetura. Nenhum código, personagem ou asset copiado; evitar importar o jogo completo. |
| [Phaser 3.90.0](https://github.com/phaserjs/phaser/tree/v3.90.0) | `package.json`, `LICENSE.md` e `src/core/TimeStep.js` da instalação local inspecionados. MIT; já usado no monorepo. Loop variável requer acumulador próprio para combate fixo. | Escolhido: Canvas, TypeScript, Vite; combate determinístico separado, passos de 1/60 s, limite de recuperação após travamentos. |

60 FPS é meta, não garantia em PC fraco. Medidas desta máquina não substituem teste no equipamento alvo. Licenças dos demos não são licença dos assets do Flix Fighters.

## Arte do elenco

Cada lutador implementa os [21 presets de animação](../games/fighters/animation-presets.json). Nilo tem 94 desenhos individuais e Brasa tem 100. A [guarda agachada do Nilo](TEST_REPORTS/fighters-073.md) usa o desenho original e tem uma transição para a esquiva sob um projétil. A [revisão 0.8.1](TEST_REPORTS/fighters-081.md) mostra a empunhadura na mão direita e a fênix saindo à frente das palmas. Na [revisão 0.8](TEST_REPORTS/fighters-08.md), a fênix da Brasa e a lança elétrica do Nilo nascem durante uma breve pausa da arena. O preset de especial inclui sequências em pé, agachado e no ar para cada lutador. A [revisão dos especiais](TEST_REPORTS/fighters-072.md) reúne os comandos e os testes. A [revisão da Brasa](TEST_REPORTS/fighters-07.md) mostra os passos, a distância de contato e o dash. O [catálogo ilustrado](TEST_REPORTS/fighters-06.md) documenta o modelo do Nilo.

## Isolamento e aprovação

Branch `feat/flix-fighters-prototype`, baseada em `52a6ffc` de `origin/Principal`. Jogo em `games/fighters`. Não alterar Runner, Zênite, catálogo, API, deploy ou Novidades: nada desta branch é publicação ao jogador. Integração à Principal depende de aprovação do solicitante. Não fazer deploy.
