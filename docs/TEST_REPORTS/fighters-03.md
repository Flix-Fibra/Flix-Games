# Flix Fighters 0.3 — movimento e mural

Revisão local de 04/12/2026, Windows, Chrome 158 e Phaser Canvas a 960 × 540.

## Evidências da partida

- [Entrada da Brasa com Nilo na arena](fighters-03/entrada.webp). Captura do canvas em 36 amostras ao longo de três segundos. A gravação registra o cenário e os lutadores. O contador e o FIGHT! são elementos de interface e foram verificados separadamente no navegador.
- [Mural da Brasa](fighters-03/mural-brasa.webp) e [mural do Nilo](fighters-03/mural-nilo.webp). Alternar a seleção troca a ilustração e o personagem que entra na partida.
- [Ataque baixo](fighters-03/rasteira.webp) e [ataque durante o salto](fighters-03/aereo.webp). Cada um tem preparação, contato e recuperação. O ponto de contato usa medidas individuais do primeiro desenho ativo de Brasa e Nilo.
- A Brasa tem 46 poses e mede aproximadamente 184 px em guarda. O Nilo tem 64 poses e mede aproximadamente 208 px em pé. Os 18 arquivos de arte do jogo ocupam 3.911.403 bytes no disco.

## Testes

| Verificação | Resultado |
|---|---|
| Simulação e controles do Fighters | 26 testes passaram. Cobrem acerto por alcance e altura, esquiva ao abaixar ou pular, guarda ao recuar dos dois lados, guarda durante o impacto, combo, projétil a curta distância, CPU e rounds. |
| Suíte do repositório | 624 testes passaram, 25 foram ignorados. Os 26 do Fighters fazem parte desse total. |
| TypeScript do jogo e do repositório, build Vite | Passaram. |
| [Roteiro do navegador](../../games/fighters/tools/browser-qa.cjs) | 24 verificações passaram. Incluem mural, abertura 3–2–1 e FIGHT!, golpe baixo, aéreo e especial por teclado, multitoque simultâneo, golpe baixo e aéreo por toque, pausa, vitória e revanche. Zero exceções de execução ou falhas de carregamento observadas. [Saída do Chrome](fighters-03/report.json). |
| Telas de seleção | Painel e pôster conferidos a 1280×800, 360×740 e 844×390. Controles de luta ficam abaixo da arena em tela de toque. |

Os testes de golpes colocam os lutadores em posições conhecidas e, em alguns trechos, seguram a CPU por alguns quadros. Os comandos passam pelo teclado ou pelos eventos de toque do Chromium.

## Tempo entre quadros

O roteiro mediu 299 intervalos por condição, em uma execução breve com GPU desativada no Chrome. A suíte geral também estava em execução durante parte da sessão. Em velocidade normal, mediana e percentil 95 ficaram em 16,7 ms. Com a CPU desacelerada quatro vezes, a mediana chegou a 33,3 ms e o percentil 95 a 33,4 ms. Isso equivale a cerca de 30 apresentações por segundo nessa condição. A simulação trabalha em passos de 1/60 s.

O conforto dos botões em celular físico, a estabilidade de partidas longas e o equilíbrio de alcance entre os dois personagens precisam de teste com jogadores e hardware alvo. A pesquisa de referências e a proposta de treino estão no [estudo de movimento](../FLIX_FIGHTERS_MOVIMENTO.md).
