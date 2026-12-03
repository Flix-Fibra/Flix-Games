# Flix Fighters

Protótipo standalone 2D, player vs CPU. Sem deploy, sem cadastro no catálogo e sem integração ao hub.

Na raiz do monorepo, com Node e npm:

```sh
npm ci
npm run dev:fighters
# http://127.0.0.1:5188
npm run test:fighters
npm run typecheck:fighters
npm run build:fighters
npm run preview -w games/fighters
```

Se a porta estiver ocupada, `npm run dev -w games/fighters -- --port 5189`. O servidor aceita apenas conexões locais. Build em `games/fighters/dist`, base relativa para futura hospedagem em subpasta. Nada configura publicação automática.

## Jogar

Escolha Nilo (eletricidade/alcance) ou Brasa (fogo/pressão), dificuldade Fácil ou Normal e clique em Entrar na arena. Primeiro a duas vitórias; 99 segundos por round; empate não dá ponto. A CPU sempre usa o outro personagem.

| Teclas | Ação |
|---|---|
| A/D ou setas | Andar |
| Shift + direção | Correr |
| W ou seta acima | Saltar |
| S ou seta abaixo | Agachar |
| J / K | Soco / chute |
| S + K | Rasteira |
| Espaço / S + Espaço | Defesa alta / agachada |
| I | Esquiva para trás |
| L | Especial (30 de energia) |
| Esc / R | Pausar / reiniciar duelo |

J → K → L pode encadear após acerto, respeitando o momento do golpe. Ataques errados precisam terminar a recuperação. Segurar ataque não repete automaticamente. Som sintetizado pode ser desligado no botão. Sair da janela pausa e limpa teclas; continuar exige ação do jogador.

## Arquivos e evolução

- `src/combat.ts`: simulação fixa de 60 passos/s, regras, colisões, CPU com semente.
- `src/combat.test.ts`: testes de regras sem navegador.
- `src/art.ts`: desenho original dos dois lutadores, arena e efeitos. Para substituir por sprites, manter a simulação e trocar esta camada; registrar arquivos e origem no manifesto.
- `src/main.ts`: Phaser Canvas, entradas, áudio, acumulador e HUD HTML.
- `src/style.css`: menus e HUD responsivos.
- `assets.manifest.json`: inventário/proveniência dos assets; nenhuma mídia externa carregada.
- `public/PHASER-LICENSE.txt`: texto MIT distribuído também no build.
- `tools/browser-qa.cjs`: teste local Chromium via CDP, com capturas e métricas.

Para QA, servidor rodando: `node games/fighters/tools/browser-qa.cjs` a partir da raiz. `QA_URL`, `QA_OUTPUT` e `CHROME_PATH` são opcionais. Padrão Chrome no Windows; selecione o executável do Chromium/Edge em outro ambiente. Resultados ficam em `qa-local/` (ignorado pelo Git). O teste usa `?debug`, expõe `window.__fighters` e prepara estados para validar entradas e fim de partida; não equivale a uma partida manual completa. Sem `?debug`, não há acesso global de teste.

Decisão de motor, limites e aprovação: [documento técnico](../../docs/FLIX_FIGHTERS.md). Evidências: [relatório](../../docs/TEST_REPORTS/fighters-01.md).

## Limites desta versão

Arte procedural provisória, sem sprite sheets finais. Um especial por personagem; sem supremo, agarrão, campanha, gamepad, multiplayer, controle por toque, ranking ou save. Há defesa alta/agachada e rasteira, mas não sistema completo de overhead/throw. Balanceamento inicial não validado por jogadores. Sem garantia de 60 FPS em PC fraco real. Sem testes em Firefox, Safari ou celular físico. Som testado no fluxo de execução, sem avaliação auditiva. Não integrar à Principal ou publicar sem aprovação.
