# Flix Fighters

Duelo 2D contra a CPU em rounds de 99 segundos. Escolha Nilo para lutar com eletricidade ou Brasa para lutar com fogo. A primeira pessoa a vencer dois rounds ganha o duelo.

## Jogar

| Ação | PC | Celular |
|---|---|---|
| Andar | A/D ou ←/→ | Segure uma das setas |
| Socar | J | Golpe |
| Emendar um chute | J de novo ao acertar | Golpe de novo ao acertar |
| Especial | L | Especial |
| Defender | Solte a direção e termine o golpe | Solte a direção e termine o golpe |

Cada especial custa 30 de energia. O segundo comando de golpe pode entrar até 15 passos de simulação antes de o soco confirmar o acerto. A guarda cobre golpes altos e baixos, com um ponto de dano por bloqueio. Teclado e toque usam as mesmas regras. A CPU também pode saltar, esquivar e usar rasteiras. Esc pausa, R reinicia e sair da janela pausa a luta.

## Executar e testar

Na raiz do repositório, rode `npm ci` para instalar as dependências e `npm run dev:fighters` para abrir o jogo em `http://127.0.0.1:5188`. A prévia local usa `npm run build:fighters` e `npm run preview -w games/fighters`. Para escolher outra porta, acrescente `-- --port 5190` ao comando de prévia.

```sh
npm run test:fighters
npm run typecheck:fighters
npm run build:fighters
```

Com o jogo em execução, rode `node games/fighters/tools/browser-qa.cjs`. `QA_URL` seleciona a prévia local, `CHROME_PATH` o executável do Chrome/Edge e `QA_OUTPUT` a pasta para o relatório e as capturas. O roteiro usa teclado e eventos multitoque do Chromium. Alguns cenários de combate são preparados com `?debug` para tornar a verificação reproduzível.

## Arte e animação

As pranchas e retratos ficam em `public/art/brasa` e `public/art/nilo`. Os módulos `src/brasa.ts` e `src/nilo.ts` selecionam as poses conforme o tempo de introdução, preparo, acerto e recuperação. O projétil nasce no passo 24 do especial. A arte da arena fica em `public/art/stage`, e os ícones em `public/art/ui`. O [manifesto](assets.manifest.json) identifica os arquivos. A renderização usa Phaser Canvas a 960 × 540.

A simulação fica em `src/combat.ts`, os comandos em `src/controls.ts` e os efeitos de deslocamento e impacto em `src/art.ts`. O relógio inicia com **FIGHT!**, depois da apresentação e da contagem de três segundos.

[Decisão de motor](../../docs/FLIX_FIGHTERS.md) · [Validação da versão 0.2](../../docs/TEST_REPORTS/fighters-02.md)
