# Network Runner — transições e aceleração

A avaliação de 1 de dezembro de 2026 compara o commit `e9ff9a3` com a compilação local `index-CCRzdOHs.js`. As duas versões rodaram no mesmo PC, em Chrome 158 com WebGL. Os ensaios de percurso usaram perfis novos de navegador, limite de download de 10 Mb/s e latência simulada de 60 ms.

## O que foi medido

O teste acompanha a posição da camada visível da pista e os quadros apresentados pelo vídeo no navegador. Durante cada travessia, registra quanto tempo o fundo fica sem apresentar movimento e quando o primeiro quadro do portal aparece. A tecla de pulo é enviada pelo navegador durante a corrida e sua resposta é registrada após a renderização.

- **Corrida desde o menu.** Comercial, Pampa, Santa Catarina, Paraná e São Paulo, alternando trechos com e sem D até o primeiro chefe.
- **Corrida em velocidade máxima.** Início forçado em Minas, seguido de Resende, Rio, Espírito Santo e Goiás até o chefe. Minas começa sem o tempo de preparação da fase anterior, o que permite verificar a pista enquanto chega o primeiro vídeo.

| Medida na corrida desde o menu | Versão anterior | Compilação local |
|---|---:|---:|
| Corrida do Pampa com vídeo visível ao segurar D | 5,7% | 98,5% |
| Corrida do Paraná com vídeo visível ao segurar D | 1,6% | 98,1% |
| Maior intervalo sem movimento de fundo durante as travessias | 1.596 ms | 51,3 ms |

Na compilação local, os nove trechos de entrada e saída observados nessa rota apresentaram animação em até 43 ms. A entrada do Pampa e a do Paraná fizeram um pedido HTTP completo cada. O mesmo clipe carregado foi aproveitado na travessia.

Na rota em velocidade máxima, a maior pausa visual durante as travessias foi de 2.182 ms na referência. A compilação local registrou 83,6 ms e 83,8 ms em duas passagens. O maior intervalo de movimento da pista nessas passagens foi de 33,9 ms. Nas quatro fases alcançadas a partir da fase anterior, o vídeo esteve visível em 97,7% a 100% da corrida na segunda passagem. Quando o ensaio entrou diretamente em Minas, a pista rolou sobre o panorama até o vídeo estar disponível.

Os seis perfis de desktop e notebook aplicaram os 540 comandos enviados. Do evento de teclado ao primeiro quadro com o efeito, a mediana foi de 5,5 ms, o P95 foi de 20,4 ms e o máximo foi de 40,5 ms. A aferição termina após a renderização pelo jogo e exclui a latência física do teclado e do monitor.

Os dois perfis móveis simulados aplicaram os 30 gestos enviados. A mediana foi de 47,1 ms e o P95 foi de 54,5 ms. O desempenho de celulares físicos permanece por medir.

No iframe com a mesma restrição de origem do portal da Flix, o menu frio transferiu 17,4 MB e demorou 17,1 s com a banda limitada. Segurando D desde o primeiro quadro, a pista já estava visível e o filme do Comercial começou a animar em 102 ms. Os primeiros quadros dos clipes de saída do Comercial e de entrada no Pampa apareceram em 31 ms e 27 ms. Também houve reprodução usando o endereço de rede em um ensaio que bloqueou o uso de URLs de blob.

## Arquivos e entrega

| Grupo | Antes | Depois |
|---|---:|---:|
| Ambientes de ES, RR, PE e duas resoluções do RJ | 155,41 MB | 36,55 MB |
| Dez percursos acelerados, 8,8 s a 30 quadros/s | 53,07 MB | 21,82 MB |
| Quatro clipes de entrada e saída do Paraná e de Resende | 8,09 MB | 2,57 MB |

As dez versões equilibradas de 22 s ocupam 33,10 MB no total, em 960 × 540 a 30 quadros/s. O jogo também dispõe dos vídeos em HD para computadores com capacidade e banda aferidas. Os arquivos otimizados preservam a duração e o enquadramento. O detalhe fino da folhagem e da água pode ficar mais suave.

Os recursos de distribuição têm endereços por SHA-256. Os 359 arquivos versionados da compilação local tiveram o conteúdo conferido pelo hash do endereço. Para ativar o cache longo em produção, consultar o [procedimento de deploy](../../deploy/LEIAME.md). No ensaio local com o iframe isolado, a segunda abertura do menu voltou a transferir os recursos mesmo com cache imutável. A publicação na CDN precisa de verificação própria.
