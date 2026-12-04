# Flix Fighters 0.8.1 · A soltura dos especiais

Na versão anterior, a ponta da lança e o bico da fênix ficavam na altura dos dedos ao disparar. Quase toda a ilustração se estendia para trás e o corpo do lutador a cobria. As capturas abaixo mostram a diferença no jogo.

![A soltura anterior, o preparo, a nova soltura e o voo de cada especial](fighters-081/soltura.webp)

- **Nilo** abre as mãos e forma a lança na mão direita, à frente do peito. A empunhadura acompanha a mão até o ombro e segue o braço no arremesso. Só os dedos que seguram a haste passam por cima dela. No primeiro quadro de voo, a ponta já está cerca de 81 px adiante da mão. [Ver o arremesso](fighters-081/nilo.webm)
- **Brasa** reúne as mãos e projeta a ave para a frente. A cauda nasce nas palmas e o bico fica cerca de 69 px adiante na soltura. A fênix conserva a posição e a fase do bater de asas ao entrar em voo. [Ver a fênix](fighters-081/brasa.webm)

O movimento começa no primeiro passo após a pausa. O defensor tem 14 passos jogáveis antes do dano. Se estiver encostado na parede e o corpo do projétil ainda o alcançar ao fim dessa janela, o jogo registra o contato. Ainda é possível agachar sob o especial normal e saltar sobre o baixo.

## Verificação local

O roteiro do Chrome mede as bordas da arte no último quadro nas mãos e no primeiro quadro livre. Também confere a ordem em que o navegador desenha cada personagem e seu projétil. Foram exercitados 40 cenários com especiais em pé, agachados e aéreos nos dois sentidos, 12 combinações de teclado e toque e oito situações à queima-roupa. O toque foi emulado no Chrome de desktop.

Os 68 testes do jogo passaram, incluindo o acerto nas duas paredes da arena. A compilação e a verificação de tipos passaram. Para reproduzir os testes visuais, rode a prévia local, aponte `QA_URL` para ela e execute `node games/fighters/tools/browser-qa.cjs` com `QA_BRASA_SPECIAL=1`.
