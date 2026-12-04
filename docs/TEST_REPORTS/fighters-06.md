# Flix Fighters 0.6 · identidade do Nilo e presets do elenco

A versão 0.5 alternava entre seis pranchas criadas em revisões diferentes. Na 0.6, o Nilo tem 75 desenhos individuais, organizados por ação. A base, o soco, o passo, o especial e o nocaute usam o quimono azul de gola clara e o cabelo branco da referência escolhida para o personagem. Mural e miniatura de seleção derivam da mesma ilustração.

![Cinco ações equivalentes da versão anterior e da atual](fighters-06/nilo-comparacao.webp)

### Catálogo que cada lutador deve implementar

| Grupo | Presets |
| --- | --- |
| Apresentação | Entrada na arena, base de luta |
| Movimento | Avanço, recuo em guarda, dash para a frente, dash para trás, salto, aterrissagem |
| Defesa e reação | Defesa, agachamento, esquiva, reação ao golpe |
| Ataque | Soco, chute, ataque baixo, ataque aéreo, especial |
| Fim de round | Nocaute e repouso, vitória, derrota por tempo, empate |

O [catálogo compartilhado](../../games/fighters/animation-presets.json) define os 21 nomes. Os dois renderizadores consomem seus presets. A Brasa conserva seus desenhos e o tempo de cada movimento. Um lutador novo precisa preencher o mesmo catálogo. A quantidade de desenhos e o ritmo de cada ação podem variar de personagem para personagem.

[Ver todos os 75 desenhos do Nilo, em ordem](fighters-06/nilo-presets.webp) · [Fontes editáveis e ficha de modelo](../../games/fighters/art-source/nilo/README.md) · [Mapeamento da Brasa](../../games/fighters/src/brasa-clips.ts)

### Contato e apoio

Cada pose do Nilo tem seu próprio ponto de apoio horizontal. Isso mantém os pés apoiados quando o contorno do desenho muda. Os ataques chegam à extensão no terceiro quadro. O alcance do chute do Nilo passou de 164 para 137 unidades da arena, do eixo do lutador à ponta do pé. O ponto de contato do soco, da rasteira e do ataque aéreo foi medido da mesma forma. O projétil elétrico nasce entre as palmas na soltura. A nova prancha de nocaute mantém a perna próxima estendida, a outra dobrada e os dois pés visíveis.

### Como reproduzir

Na raiz do repositório, execute `npm run test:fighters`, `npm run typecheck:fighters` e `npm run build:fighters`. A [execução local](../../games/fighters/README.md) usa o Chrome e o endereço da prévia em `QA_URL`. O roteiro `games/fighters/tools/browser-qa.cjs` aceita `QA_NILO_PRESETS=1` para inspecionar os quadros desenhados na arena, `QA_ENDINGS=verify` para testar finais de round e `QA_MOVEMENT_ONLY=1` para movimento e câmera. Sem essas variáveis, testa a partida e os controles.

### Verificação local em 4 de dezembro de 2026

| Verificação | Resultado |
| --- | --- |
| Catálogo, simulação, controles e câmera | 41 testes do jogo aprovados. Suíte geral com 639 aprovados e 25 ignorados. Checagem de tipos e compilação concluídas. |
| Arte realmente desenhada pelo Chrome | 21 presets nas duas direções, 42 verificações aprovadas. O roteiro identifica a imagem e o retângulo do quadro usados pelo canvas. [Registros](fighters-06/presets.json) · [Lado direito](fighters-06/arena-direita.webp) · [Lado esquerdo](fighters-06/arena-esquerda.webp) |
| Movimento e desfechos | 13 situações de movimento, dash e câmera e 8 de fim de round aprovadas. [Movimento](fighters-06/movement.json) · [Desfechos](fighters-06/ending.json) · [Vídeo do último golpe](fighters-06/nilo-ko.webm) |
| Partida e seleção | 24 verificações aprovadas no Chrome, incluindo teclado e toque emulado. [Mural do Nilo](fighters-06/mural.webp) · [Resultados](fighters-06/browser.json) |

A leitura do rosto, da roupa e da anatomia foi revisada nas imagens. Os dados automatizados identificam qual pose chegou à tela e se o corpo cabe no enquadramento. Celular físico e PC de entrada seguem pendentes de teste. A amostra local registrou 60 FPS e caiu para 42 FPS com a CPU desacelerada quatro vezes.
