# Flix Fighters 0.7 · passada da Brasa e distância de combate

## Jogabilidade

| Medida na simulação a 60 Hz | Versão 0.6 | Versão 0.7 |
| --- | ---: | ---: |
| Dash livre para a frente | 101 px | 127 px |
| Dash livre para trás | 82,82 px | 104,14 px |
| Duração do dash | 12 passos | 12 passos |
| Distância mínima entre os eixos, com ambos no chão | 50 px | 112 px |

Quem anda ou faz dash contra um rival parado absorve o próprio avanço ao chegar ao contato. Se os dois avançam ao mesmo tempo, cada um cede conforme a distância que tentou percorrer. Na parede, a resolução mantém os dois dentro da arena. Os braços e as pernas dos golpes podem entrar na silhueta do adversário. A separação dos corpos diminui durante a passagem sobre a cabeça para permitir a troca de lado no salto.

O ponto de impacto foi medido na extremidade do membro no desenho ativo. O soco e o chute da Brasa alcançam 109 e 126 px a partir de seu eixo. Os do Nilo alcançam 97 e 137 px. O teste considera a borda do corpo atingido, a 20 px do eixo do defensor. A distância mínima de 112 px permite acertar com os quatro golpes. Dano, custo de energia e tempo de recuperação conservam os valores da 0.6.

## Modelo e passada

A Brasa usa 85 desenhos individuais nos mesmos 21 presets do Nilo. A guarda tem cerca de 182 px na arena, enquanto o Nilo tem cerca de 208 px. A entrada tem 12 poses e o especial, seis. A chama sai das palmas na quarta pose do especial. Os oito desenhos de cada passada foram refeitos, e os oito desenhos de dash e quatro de nocaute da revisão anterior foram reaproveitados e registrados no novo formato.

A passada avança conforme a distância percorrida. A versão anterior compensava o deslocamento da personagem entre desenhos, o que efetivamente parava o corpo na tela por alguns passos da simulação. A 0.7 mantém o corpo acompanhando a posição de jogo em cada passo. O apoio alterna entre as duas pernas em ciclos de 60 px no avanço e 50 px no recuo. Cabelo e túnica acompanham a transferência de peso nos desenhos.

[Brasa na arena](fighters-07/brasa-na-arena.webp) · [Prancha dos 85 desenhos](fighters-07/brasa-presets.webp) · [Fontes editáveis e ficha de modelo](../../games/fighters/art-source/brasa/README.md) · [Catálogo de presets](../../games/fighters/animation-presets.json)

## O que apareceu na arena

![Distância de contato entre Brasa e Nilo](fighters-07/distancia.webp)

Na 0.6, o corpo da Brasa permanecia no mesmo ponto da tela em 23 das 36 transições de avanço e em 43 das 63 de recuo, embora a personagem continuasse se deslocando na simulação. No mesmo percurso da 0.7, essas contagens foram zero. A mediana do deslocamento da sola de apoio na troca de desenho foi 1,9 px no avanço e 2,65 px no recuo. O maior deslizamento observado no recuo foi 9,85 px. [Comparativo animado](fighters-07/brasa-passada-antes-depois.webp) · [Medições](fighters-07/passada.json)

Os testes com cada personagem nos dois lados da arena registraram 112 px na aproximação, depois do dash e no canto. Ambos acertaram soco e chute a partir dessa distância. No teste de salto com o afastamento maior, uma tentativa de salto com dois dedos esbarrou no ombro do adversário. A largura da colisão agora diminui gradualmente durante a subida. Na compilação final, a Brasa passou sobre o Nilo nesse cenário e os cinco testes de salto em partida passaram. [Vídeo de aproximação, jab, recuo, dash e chute](fighters-07/passada-e-distancia.webm) · [Dados de contato](fighters-07/spacing.json)

| Verificação | Resultado |
| --- | --- |
| Poses desenhadas pelo Chrome | 84 aprovadas. Os 21 presets de cada lutador foram desenhados nas duas direções. Os 42 recortes do Nilo coincidem com os da revisão aprovada. [Brasa](fighters-07/presets-brasa.json) · [Nilo](fighters-07/presets-nilo.json) |
| Movimento e desfechos | 13 cenários de salto, dash e câmera e 8 de fim de round aprovados. [Movimento](fighters-07/movement.json) · [Desfechos](fighters-07/ending.json) |
| Partida completa e interface | 24 verificações aprovadas com teclado e toque emulado, incluindo entrada, combo, especial e revanche. [Dados do Chrome](fighters-07/browser.json) |
| Regras do jogo, comandos, arte e câmera | 45 testes do jogo aprovados. A suíte completa registrou 643 aprovados e 25 ignorados. Compilação e checagem de tipos concluídas. |

A validação de toque usou emulação no Chrome. Celular físico e PC de entrada continuam pendentes de teste.

## Reprodução local

Na raiz, execute `npm run test:fighters`, `npm run typecheck:fighters` e `npm run build:fighters`. Inicie a [prévia local](../../games/fighters/README.md). O roteiro `games/fighters/tools/browser-qa.cjs` usa `QA_URL` para selecionar a prévia e `QA_OUTPUT` para salvar as evidências. Para medir a passada quadro a quadro, defina `QA_GAIT=verify`. Para conferir distância e alcance, defina `QA_SPACING=1`. Para conferir os 21 desenhos selecionados em cada orientação, use `QA_PRESETS=brasa` ou `QA_PRESETS=nilo`. Movimento/câmera e finais de round têm roteiros próprios (variáveis `QA_MOVEMENT_ONLY=1` e `QA_ENDINGS=verify`).
