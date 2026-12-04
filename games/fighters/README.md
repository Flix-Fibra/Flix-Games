# Flix Fighters

Duelo 2D contra a CPU em rounds de 99 segundos. Escolha Nilo para lutar com eletricidade ou Brasa para lutar com fogo. A primeira pessoa a vencer dois rounds ganha o duelo.

## Jogar

| Ação | PC | Celular |
|---|---|---|
| Andar | A/D ou ←/→ | ←/→ |
| Dash para frente ou para trás | Toque duas vezes na mesma tecla A/D ou ←/→ | Toque duas vezes na mesma seta lateral |
| Pular ou abaixar | W/S ou ↑/↓ | ↑/↓ |
| Saltar por cima do rival | Perto dele, avance e pule com W ou ↑ | Segure ← ou → e arraste o mesmo dedo para cima. Também pode tocar em ↑ com outro dedo. |
| Ataque padrão | Q ou Z | Golpe |
| Ataque baixo ou aéreo | Ataque agachado ou durante o salto | ↓ + Golpe ou pule e toque em Golpe |
| Emendar um chute | Q ou Z de novo ao acertar | Golpe de novo ao acertar |
| Especial normal | Em pé, E ou X | Em pé, toque em Especial |
| Especial baixo | Segure S ou ↓ e aperte E ou X | Segure ↓ e toque em Especial |
| Especial aéreo | Pule com W ou ↑ e aperte E ou X | Pule e toque em Especial |
| Defender | Segure a direção contrária ao rival | Recue ou solte os direcionais |

Brasa e Nilo usam os mesmos comandos. Agache para deixar o especial normal passar. O disparo baixo de qualquer lutador atinge o adversário agachado. Pule por cima dele ou bloqueie para reduzir o dano a 1. No especial aéreo, o lutador termina a carga no ar antes de cair e dispara em linha reta à altura das mãos. O que vale para o acerto é a posição do adversário quando o projétil chega.

O dash dura 12 passos (0,20 s). Solte e toque na mesma direção novamente em até 0,20 s. Avança 152 px ou recua cerca de 125 px em espaço livre. O mesmo comando funciona uma vez por salto e volta a ficar disponível ao pousar. No chão, os eixos dos dois lutadores mantêm 112 px de distância. Andar ou fazer dash contra um rival parado termina nesse limite. Socos e chutes ainda acertam de perto, e um salto que passa acima da cabeça permite trocar de lado. Durante o dash é possível levar um golpe. A câmera acompanha o duelo e abre quando os lutadores se afastam ou chegam às pontas da plataforma.

Com 100 de energia, o especial consome a barra inteira. Cada round começa com 50. Durante os 0,8 s de preparação, o relógio, o rival e os projéteis em jogo param. Brasa desenha um arco com os braços e une as palmas para invocar a fênix. Nilo bate as mãos, abre espaço para a lança elétrica e a arremessa. Na soltura, a lança já aponta para além da mão direita e a fênix sai com a cauda junto às palmas. As duas avançam desde o primeiro passo em que o rival recupera o controle. [Ver a comparação e os vídeos](../../docs/TEST_REPORTS/fighters-081.md). Há pelo menos 14 passos (0,23 s) para reagir antes do contato. Depois da soltura, a lança e a fênix percorrem 300 px em meio segundo de voo livre. Um acerto isolado tira 32 de vida. O segundo comando de golpe pode entrar até 15 passos de simulação antes de o soco confirmar o acerto. A guarda cobre golpes altos e baixos, com um ponto de dano por bloqueio. No PC, estando à esquerda do rival, A recua em guarda. Se cruzar para a direita, D passa a recuar. O salto diagonal conserva a direção escolhida. A direção também pode entrar nos seis primeiros passos depois de começar um salto vertical. Ao passar sobre o adversário, o lutador vira para ele no pouso. Esc pausa, R reinicia e sair da janela pausa a luta.

## Treino local

Na prévia desta máquina, clique em **Entrar no treino local** ou abra [o jogo com o painel de treino](http://127.0.0.1:5190/?debug). Escolha o lutador e inicie a partida normalmente. O painel abaixo da arena pode ser recolhido e as opções podem ser alteradas durante a luta.

- **Comportamento da CPU** permite escolher Lutar, Parada, Agachada ou Em guarda. Ao parar, ela termina o movimento em andamento e continua reagindo aos impactos.
- **Jogador imortal** e **CPU imortal** travam a vida de cada lado separadamente. Os golpes continuam registrando contato, recuo e combos.
- **Meu especial sempre cheio** libera a barra do jogador. **Tempo infinito** suspende o relógio do round. Ao desmarcar, a contagem continua do ponto em que parou.

As escolhas valem para os próximos rounds e revanches na mesma página. **Sair do treino** abre uma partida normal. O painel fica disponível em localhost, 127.0.0.1 e no endereço IPv6 de loopback.

## Executar e testar

Na raiz do repositório, rode `npm ci` para instalar as dependências e `npm run dev:fighters` para abrir o jogo em `http://127.0.0.1:5188`. A prévia local usa `npm run build:fighters` e `npm run preview -w games/fighters`. Para escolher outra porta, acrescente `-- --port 5190` ao comando de prévia.

```sh
npm run test:fighters
npm run typecheck:fighters
npm run build:fighters
```

Com o jogo em execução, rode `node games/fighters/tools/browser-qa.cjs`. `QA_URL` seleciona a prévia local, `CHROME_PATH` o executável do Chrome/Edge e `QA_OUTPUT` a pasta para o relatório e as capturas. O roteiro usa teclado e eventos multitoque do Chromium. Alguns cenários de combate são preparados com `?debug` para tornar a verificação reproduzível. Com `QA_ENDINGS=verify`, o mesmo roteiro testa os desfechos e registra a textura desenhada no canvas para o Nilo caído. Com `QA_MOVEMENT_ONLY=1`, testa movimentação, dash e câmera em separado.

## Arte e animação

Os originais de locomoção e fim de round estão em [art-source](art-source). Com Python e Pillow instalados, execute na raiz do repositório `python games/fighters/tools/fighter_atlas.py brasa` ou `python games/fighters/tools/fighter_atlas.py nilo` para remontar a prancha daquele personagem. O navegador carrega as pranchas prontas de `public/art`.

Avanço, recuo e dash usam desenhos inteiros de cada personagem na pasta de arte correspondente. A comparação da pose reprovada com a correção e as provas de queda ficam no [relatório da revisão de anatomia](../../docs/TEST_REPORTS/fighters-05.md). A câmera e os limites da arena ficam em `src/stage.ts` e `src/combat.ts`.

As pranchas e retratos ficam em `public/art/brasa` e `public/art/nilo`. Cada personagem possui um pôster de seleção em `mural.webp`. Os dois usam uma prancha nomeada por ação e um índice de quadros, com originais individuais. A [ficha da Brasa](art-source/brasa/README.md) documenta a passada, a entrada e os apoios. As 21 ações obrigatórias do elenco estão na [lista de presets](animation-presets.json). A [ficha de modelo do Nilo](art-source/nilo/README.md) explica como alterar uma pose sem mudar a aparência do restante do lutador. Os módulos `src/brasa.ts` e `src/nilo.ts` selecionam as poses conforme o tempo de introdução, preparo, acerto e recuperação. O projétil nasce no passo 48 da apresentação. As artes da fênix e da lança ficam em `public/art/specials`, e `src/special-art.ts` as posiciona na mão e em voo. A arte da arena fica em `public/art/stage`, e os ícones em `public/art/ui`. O [manifesto](assets.manifest.json) identifica os arquivos. A renderização usa Phaser Canvas a 960 × 540.

A simulação fica em `src/combat.ts`, os comandos em `src/controls.ts` e os efeitos de deslocamento e impacto em `src/art.ts`. O relógio inicia com **FIGHT!**, depois da apresentação e da contagem de três segundos.

[Decisão de motor](../../docs/FLIX_FIGHTERS.md) · [Pesquisa de animação e assets](../../docs/FLIX_FIGHTERS_MOVIMENTO.md) · [Validação de distância e movimento da Brasa](../../docs/TEST_REPORTS/fighters-07.md)
