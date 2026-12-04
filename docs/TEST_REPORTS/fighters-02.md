# Flix Fighters 0.2 — 04/12/2026

Teste do build de revisão em Windows e Chromium 158.0.8127.91 com renderização Canvas. A suíte do jogo aprovou 21 testes e o monorepo passou na checagem de tipos. Vite gerou o build local. As ilustrações e os ícones em `public/art` ocupam 878.351 bytes no total.

## Luta e controles

O roteiro do [teste de navegador](../../games/fighters/tools/browser-qa.cjs) aprovou 17 verificações, incluindo contagem 3, 2, 1 e FIGHT!, movimento e soco no teclado, pausa por perda de foco, vitória e revanche. Em viewport móvel com multitoque emulado, segurar direção com um dedo e tocar em Especial com outro disparou o projétil. Dois toques em Golpe acertaram o combo. Ao soltar a direção, o jogador voltou à guarda. O teste preparou posição e vida em partes do roteiro para isolar os resultados. O relatório completo está no [JSON](fighters-02/report.json).

## Arte conferida

- [Seleção e retratos](fighters-02/menu.png)
- [Saudação e contagem](fighters-02/entrada.png)
- [FIGHT! no início do round](fighters-02/fight.png)
- [Especial da Brasa no celular emulado](fighters-02/brasa.png)
- [Especial do Nilo](fighters-02/nilo.png)

## Desempenho e limites

O Chrome headless com GPU desativada registrou mediana de 16,7 ms por quadro em ambas as condições, em 299 intervalos por condição. O percentil 95 foi de 16,7 ms em velocidade normal e 33,4 ms com a CPU desacelerada 4×. A experiência em aparelho físico, conforto dos botões, estabilidade em partidas longas e equilíbrio entre os personagens aguardam teste por jogadores.
