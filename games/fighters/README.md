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
| Especial | E ou X | Especial |
| Defender | Segure a direção contrária ao rival | Recue ou solte os direcionais |

O dash dura 12 passos (0,20 s). Solte e toque na mesma direção novamente em até 0,20 s. Avança 101 px ou recua cerca de 83 px em espaço livre. Durante o dash é possível levar um golpe. A câmera acompanha o duelo e abre quando os lutadores se afastam ou chegam às pontas da plataforma.

Cada especial custa 30 de energia. O segundo comando de golpe pode entrar até 15 passos de simulação antes de o soco confirmar o acerto. A guarda cobre golpes altos e baixos, com um ponto de dano por bloqueio. No PC, estando à esquerda do rival, A recua em guarda. Se cruzar para a direita, D passa a recuar. O salto diagonal conserva a direção escolhida. A direção também pode entrar nos seis primeiros passos depois de começar um salto vertical. Ao passar sobre o adversário, o lutador vira para ele no pouso. Esc pausa, R reinicia e sair da janela pausa a luta.

## Executar e testar

Na raiz do repositório, rode `npm ci` para instalar as dependências e `npm run dev:fighters` para abrir o jogo em `http://127.0.0.1:5188`. A prévia local usa `npm run build:fighters` e `npm run preview -w games/fighters`. Para escolher outra porta, acrescente `-- --port 5190` ao comando de prévia.

```sh
npm run test:fighters
npm run typecheck:fighters
npm run build:fighters
```

Com o jogo em execução, rode `node games/fighters/tools/browser-qa.cjs`. `QA_URL` seleciona a prévia local, `CHROME_PATH` o executável do Chrome/Edge e `QA_OUTPUT` a pasta para o relatório e as capturas. O roteiro usa teclado e eventos multitoque do Chromium. Alguns cenários de combate são preparados com `?debug` para tornar a verificação reproduzível.

## Arte e animação

Os ciclos de passada estão em `footwork.webp` na pasta de cada personagem. A geração offline fica em `tools/bake-brasa-footwork.cjs` e `tools/bake-nilo-footwork.py`. A câmera e os limites da arena ficam em `src/stage.ts` e `src/combat.ts`.

As pranchas e retratos ficam em `public/art/brasa` e `public/art/nilo`. Cada personagem possui um pôster de seleção em `mural.webp`. Brasa usa um atlas de movimento recortado, e Nilo divide os movimentos em pranchas de locomoção, técnica e guarda. Os módulos `src/brasa.ts` e `src/nilo.ts` selecionam as poses conforme o tempo de introdução, preparo, acerto e recuperação. O projétil nasce no passo 24 do especial. A arte da arena fica em `public/art/stage`, e os ícones em `public/art/ui`. O [manifesto](assets.manifest.json) identifica os arquivos. A renderização usa Phaser Canvas a 960 × 540.

A simulação fica em `src/combat.ts`, os comandos em `src/controls.ts` e os efeitos de deslocamento e impacto em `src/art.ts`. O relógio inicia com **FIGHT!**, depois da apresentação e da contagem de três segundos.

[Decisão de motor](../../docs/FLIX_FIGHTERS.md) · [Pesquisa de animação e assets](../../docs/FLIX_FIGHTERS_MOVIMENTO.md) · [Validação da revisão](../../docs/TEST_REPORTS/fighters-04.md)
