# Flix Fighters 0.7.3 · Guarda agachada do Nilo

Na 0.7.2, segurar ↓ selecionava uma pose de 258 × 128 px, que abria as pernas e escondia parte da gola e do rosto. Na escala da arena, ela ocupava aproximadamente 214 × 106 px. Era o dobro da largura do agachamento aprovado.

Na 0.7.3, segurar ↓ seleciona o [desenho original](../../games/fighters/art-source/nilo/frames/crouch/02.webp) de 107 × 166 px. Ele usa o mesmo pivô de 38 px e a mesma escala de 0,83 da versão aprovada. Na arena mede aproximadamente 89 × 138 px. Os pés ficam no piso e o desenho espelha ao trocar de lado. O arquivo-fonte coincide byte a byte com o anterior à alteração de esquiva, no commit `446f5dc`.

Quando Nilo já está agachado e um projétil alto se aproxima da cabeça, ele se recolhe brevemente. Assim que a cauda passa, volta ao mesmo desenho de guarda. A seleção dessa pose é visual. A simulação continua usando a mesma altura de defesa para os dois lutadores, e o especial baixo continua acertando quem está agachado.

![Desenhos do Nilo comparados em uma única escala e linha de piso](fighters-073/modelo.png)

O intermediário mede 102 × 153 px e a pose mais baixa mede 109 × 128 px na fonte. As três poses agachadas usam a mesma escala e o mesmo pivô horizontal. O Nilo mantém os pés próximos e baixa a cabeça entre os punhos.

## Teste na arena

![Nilo em pé, segurando para baixo, sob a chama e novamente em guarda agachada](fighters-073/na-arena.webp)

Ao segurar ↓, a guarda ocupou 88,81 × 137,78 px na arena. No momento da passagem da chama, a esquiva ocupou 90,47 × 106,24 px. Nos dois sentidos, o Chrome registrou a sequência 02 → 04 → 03 → 04 → 02 e 4 px de folga mínima até a chama. O Nilo manteve 100 de vida no disparo normal e caiu para 84 no disparo baixo sem bloqueio.

[Mesma situação na versão anterior](fighters-073/antes.webp) · [Medições por orientação, quadro e tipo de especial](fighters-073/chrome.json)

A build `index-ck5d1FB6.js` passou nos 58 testes do jogo, na checagem de tipos e nas 24 verificações de partida e interface no Chrome. Na suíte completa foram 656 testes aprovados e 25 ignorados. O toque foi emulado no navegador.
