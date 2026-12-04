# Flix Fighters 0.5 — anatomia e derrota

## Reprodução da falha

Com a Brasa à esquerda e o Nilo à direita, o roteiro preparou o último chute a curta distância e deixou o jogo aplicar o dano, contar a vitória e iniciar o round seguinte. Na 0.4, o corpo do Nilo vinha do quadro 22 de `nilo/poses.webp`. Dois joelhos dobrados e um terceiro volume de calça tornavam a anatomia ambígua mesmo com o desenho isolado. A perna da Brasa continuava estendida durante todo o resultado do round. Num segundo ensaio, o personagem nocauteado durante o salto permaneceu a 103 px acima do piso.

[Comparação da mesma cena](fighters-05/nilo-antes-depois.webp) · [Quatro poses do Nilo](fighters-05/queda-nilo.webp) · [Último golpe e desfecho no jogo](fighters-05/nilo-ko.webm)

O teste também registrou o [Nilo junto à parede esquerda](fighters-05/nilo-no-canto.png) e a [queda da Brasa após um golpe no ar](fighters-05/queda-aerea-brasa.webm).

## Mudanças

A 0.5 usa uma sequência de corpo inteiro para a reação, a queda, o contato com o chão e o repouso do Nilo. Na pose final, a perna estendida e a flexionada têm contornos separados, cada uma com um pé. A célula antiga também foi substituída na prancha distribuída. Os dois personagens têm desenhos de avanço, recuo e dash, com escala proporcional e apoio no chão. A Brasa ganhou poses próprias de queda, repouso e vitória.

A simulação preserva a imagem do chute decisivo durante a pausa de impacto, encerra as ações de combate e deixa a gravidade levar os lutadores ao piso. A animação de repouso só começa depois do contato com o chão. O placar fecha uma vez. A derrota por tempo mantém a vida restante e tem reação própria. Um empate em que ambos zeram a vida resulta em duas quedas.

## Como foi revisado

A arte foi revisada em três escalas: quadro isolado sobre fundo liso, sequência de poses e cena com os dois lutadores no canvas. No caso reportado, a revisão seguiu cada perna do quadril ao pé e conferiu o quadro final voltado para a Brasa. As diretrizes de revisão visual estão no [estudo de movimento](../FLIX_FIGHTERS_MOVIMENTO.md).

O teste de navegador identifica o arquivo e o recorte efetivamente desenhados em cena. No repouso do Nilo, verifica a quarta célula da primeira linha de `endings.webp`. No último chute, a Brasa retira o pé, recua em guarda e ergue o punho. A medição dos contornos no canvas de 960 × 540 encontrou 11,7 px livres entre os dois no centro da arena e 10,5 px no cenário espelhado junto à parede. Os testes de simulação cobrem nocaute no ar, último golpe, empate com dois nocautes, derrota por tempo e reinício da rodada. Quando a arte mudar, a leitura da anatomia precisa voltar a ser conferida visualmente.

## Resultados locais em 4 de dezembro de 2026

| Verificação | Resultado |
| --- | --- |
| Regras do jogo, controles e câmera | 38 testes aprovados |
| Repositório completo | 636 testes aprovados e 25 ignorados. Checagens de tipos e compilação concluídas |
| Finais de round no Chrome | 8 cenários e 114 verificações aprovadas, incluindo nocaute no salto e revanche. [Dados de desfecho](fighters-05/ending.json) |
| Movimento e câmera | 5 saltos por cima do rival, 6 dashes e 2 extremos de arena aprovados. [Dados de movimento](fighters-05/movement.json) |
| Partida e interface | 24 verificações aprovadas com teclado e toque emulado. [Dados do navegador](fighters-05/browser.json) |

O Chrome 158 local registrou 60 FPS na amostra normal e 53 FPS com a CPU desacelerada quatro vezes. Na segunda amostra, 95% dos intervalos entre quadros ficaram em até 33,4 ms. Celular físico e PC de entrada seguem pendentes de teste.

Para reproduzir, abra o [guia do jogo](../../games/fighters/README.md), inicie a prévia local e execute o roteiro:

```powershell
$env:QA_URL = 'http://127.0.0.1:5190/'
$env:QA_OUTPUT = 'games/fighters/qa-local/v05'
$env:QA_ENDINGS = 'verify'
node games/fighters/tools/browser-qa.cjs
```
