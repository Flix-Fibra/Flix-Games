# Flix Fighters — validação do protótipo 0.1

Data: 03/12/2026. Base: `52a6ffc`, branch `feat/flix-fighters-prototype`. Testes executados no Windows, Node 24.21.0, Chrome Headless 158.0.8127.37. Sem deploy ou merge.

## Resultado

| Verificação | Resultado |
|---|---|
| `npm run test:fighters` | 16/16 testes aprovados |
| `npm run typecheck:fighters` | Passou |
| `npm run typecheck` | Passou, monorepo inteiro |
| `npm test` | 614 aprovados; 25 ignorados em um arquivo de solver opcional do Minigolfe (`RUN` desabilitado); 24 arquivos passaram, um ignorado |
| `npm run build:fighters` | Passou; JS 1.213,23 KB (326,52 KB gzip), CSS 5,15 KB (1,86 KB gzip), HTML 0,37 KB; inclui Phaser |
| Chromium, desenvolvimento e build final | 12 verificações de navegador passaram; nenhum erro de execução ou recurso ausente |
| Revisão visual | Menu, combate e tela estreita inspecionados por capturas; HUD não cobre os lutadores; arte visivelmente provisória |
| Isolamento | Nenhuma alteração em `games/runner`, `games/zenite`, `packages`, `web`, `api` ou `deploy` |

Os 16 testes novos cobrem preparação do round, startup/um acerto por golpe, alcance, chip damage, guarda baixa, impossibilidade de defender atacando, salto/pouso/limites, colisão de corpos, custo e impacto de projétil, falta de energia, cancelamento após acerto, esquiva/cooldown, KO/vitória em duas, timeout/reset, empate e CPU determinística terminando partidas com os dois personagens.

O robô de navegador usa teclas reais via CDP para andar, saltar e atacar; verifica pausa/congelamento, reset, perda de foco, seleção de Brasa, resultado e revanche. Alguns estados são preparados por `?debug` para não depender de sorte/tempo de luta. Portanto, teste de vitória no navegador **não** comprova habilidade de um humano vencer a CPU. As partidas completas contra jogador imóvel são cobertas na simulação.

## Desempenho observado

Canvas 2D 960×540, viewport 1280×800, navegador headless com `--disable-gpu`. 299 intervalos de `requestAnimationFrame` por condição (aproximadamente cinco segundos), durante o jogo:

| Condição | Mediana | P95 | FPS exibido |
|---|---|---|---|
| Normal | 16,7 ms | 16,8 ms | 60 |
| CPU 4× mais lenta por emulação CDP | 16,7 ms | 16,8 ms | 60 |

É uma amostra curta de cadência do navegador, não perfil completo de uso de memória/GPU nem benchmark de hardware fraco. Sem garantia de 60 FPS na frota real. Não foram executados Ikemen/fiiight ou Neon Rumble para comparação de FPS; a escolha de motor decorre da inspeção de arquitetura, licenças e compatibilidade com o projeto.

## Evidência e reprodução

- [Relatório JSON do build final](fighters-01/report.json).
- [Menu](fighters-01/menu.png) e [combate](fighters-01/combate.png).
- Capturas locais adicionais: `games/fighters/qa-local/03-pausa.png`, `04-vitoria.png`, `05-estreito.png` (não versionadas).
- Executar build, iniciar `npm run preview -w games/fighters -- --port 5190`, definir `QA_URL=http://127.0.0.1:5190/` e rodar `node games/fighters/tools/browser-qa.cjs`.

Na primeira tentativa, dependências reaproveitadas por junction resolviam pacotes internos na cópia antiga; o typecheck geral falhou. A junction foi substituída por instalação própria e os tipos/testes passaram. O primeiro servidor na porta 5188 ficou inacessível ao navegador de teste; repetição em 5189 (dev) e 5190 (build) passou. Não foram alteradas configurações de firewall ou servidores existentes.

## Pendências reais

Arte final/sprites, animações mais ricas, balanceamento com pessoas, teste manual e hardware fraco real. Apenas teclado; viewport 390×844 não teve overflow horizontal, mas não há controles de toque. Não testado em Firefox/Safari/dispositivos físicos. Áudio sintetizado sem avaliação auditiva. Um especial por personagem; sem supremo, agarrão, multiplayer, campanha, save, ranking ou contrato do hub. Licença MIT do Phaser incluída no build; assets e código próprios não recebem automaticamente a licença do motor.

Antes de integrar à Principal: aceite do solicitante. Antes de qualquer futura publicação: decidir integração ao catálogo/hub e acrescentar texto aprovado em Novidades. Não publicar este protótipo automaticamente.
