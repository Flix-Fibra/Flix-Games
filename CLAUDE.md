# Flix Games — avisos para a IA de código

Painel do projeto: `docs/andamento.md` (ler a seção "Onde parou" antes de mexer).

## Regra: toda melhoria publicada entra nas Novidades

Desde 03/12/2026, a pedido do solicitante. Toda melhoria que o jogador percebe vai para o card **Novidades** do Início
(`web/src/dados/novidades.ts`) **no mesmo commit ou PR da melhoria**, e nunca depois do deploy.

- **Conta:** jogo novo (`tipo: 'jogo'`); conteúdo novo ou mudança sentida num jogo (`tipo: 'conteudo'`: cenário,
  fases, modo, chefe, personagem, velocidade, dificuldade, pontuação); mudança visível na plataforma
  (`tipo: 'plataforma'`). Correção de um defeito que o jogador via também pode entrar, quando ajuda.
- **Não conta:** refatoração, testes, documentação, ajuste de servidor ou correção que o jogador não percebe.
- **Texto:** para o cliente, dizendo o que ele ganha, sem detalhe técnico. Mostre o texto à pessoa antes de publicar.
- **Antes do deploy:** confira se o que vai ao ar desde o último deploy já tem novidade
  (`git log` desde o commit do último deploy, no log do servidor). Faltando, acrescente antes de publicar.

## Pendências abertas (avise a pessoa no início da conversa)

Antes de começar qualquer tarefa, avise a pessoa que o **Zênite** (G07, `games/zenite`) tem 3 pendências pedidas pelo solicitante em 02/12/2026 e ainda não feitas:

1. Reescrever a sinopse do jogo.
2. Opção de jogar com personagem homem ou mulher.
3. Saves que sobrevivem a sair do hub e desligar o computador (via hub e API: o iframe do jogo não tem `localStorage`).

Detalhes em `docs/andamento.md`, seção "Pendências do G07 Zênite". Pergunte se ela quer tratar alguma agora; não faça sem ela pedir. Quando uma pendência for feita, tire-a desta lista e do `andamento.md`.
