# Flix Fighters — protótipo 0.1

## Ficha de gameplay (03/12/2026)

Duelo lateral, jogador contra CPU, melhor de três vitórias de round (primeiro a duas), 99 segundos por round. Empate repete o round sem conceder vitória. Arena: Estação Aurora, terraço industrial ao anoitecer. Nilo usa eletricidade e alcance; Brasa usa fogo e pressão de curta distância. Ambos são conceitos originais, desenhados proceduralmente, sem imagens ou sons de terceiros.

Verbos: andar, correr, saltar, agachar, defender, esquivar, socar, chutar e lançar um especial. Soco confirmado pode cancelar em chute; chute confirmado pode cancelar em especial. Defesa reduz dano, exige estar no chão e não atacar; rasteira exige defesa agachada. Esquiva tem invulnerabilidade curta e recuperação vulnerável. CPU decide periodicamente, sem ler botões do jogador.

Direção visual: arcade industrial, azul petróleo, eletricidade ciano e fogo coral; silhuetas distintas, HUD HTML no topo, arena central livre. Câmera fixa 960×540; parallax discreto; resolução limitada a 1×. Arte procedural provisória, não sprites finais de produção. Partida sem persistência, ranking ou integração ao hub nesta fase.

## Decisão de base

Conferência de fontes em 03/12/2026; inspeção de código/licença, não benchmark entre motores.

| Candidato | Evidência | Decisão |
|---|---|---|
| [Ikemen GO](https://github.com/ikemen-engine/Ikemen-GO) / [fiiight web](https://github.com/mathmati/fiiight) | `LICENCE.txt` MIT; port usa Go/WASM e WebGL2 (`engine/src/render_webgl2.go`). O README do port identifica conteúdo CC-NC no demo e dependência de GPU real. | Não incorporar o demo. Pipeline MUGEN e port mais complexos para este protótipo e PCs modestos. |
| [Neon Rumble](https://github.com/hao035414-cmyk/neon-rumble) | `LICENSE` MIT ©2026 koma; `src/engine.js` e `src/fighter.js` separam simulação, estados, hitboxes e rounds do desenho. | Boa referência de arquitetura. Nenhum código, personagem ou asset copiado; evitar importar o jogo completo. |
| [Phaser 3.90.0](https://github.com/phaserjs/phaser/tree/v3.90.0) | `package.json`, `LICENSE.md` e `src/core/TimeStep.js` da instalação local inspecionados. MIT; já usado no monorepo. Loop variável requer acumulador próprio para combate fixo. | Escolhido: Canvas, TypeScript, Vite; combate determinístico separado, passos de 1/60 s, limite de recuperação após travamentos. |

60 FPS é meta, não garantia em PC fraco. Medidas desta máquina não substituem teste no equipamento alvo. Licenças dos demos não são licença dos assets do Flix Fighters.

## Isolamento e aprovação

Branch `feat/flix-fighters-prototype`, baseada em `52a6ffc` de `origin/Principal`. Jogo em `games/fighters`. Não alterar Runner, Zênite, catálogo, API, deploy ou Novidades: nada desta branch é publicação ao jogador. Integração à Principal depende de aprovação do solicitante. Não fazer deploy.
