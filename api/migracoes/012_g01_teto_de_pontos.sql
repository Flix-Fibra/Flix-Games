-- G01 (Network Runner): desde 17/11/2026 a pontuação é distância (m) x vírus abatidos, que cresce muito mais rápido
-- que a distância sozinha. O teto do catálogo (1.000.000) ficou da regra antiga e recusava partidas boas de verdade
-- como "pontuação fora da faixa do jogo" (relato da equipe, 30/11/2026). O teto novo é o mesmo limite que a API aceita
-- em /partidas/fim (2.000.000.000), que ainda cabe na coluna INTEGER.
UPDATE jogos SET pontos_max = 2000000000 WHERE id = 'g01';

-- Partidas do G01 recusadas só pelo teto antigo voltam a contar. Como a API para na primeira regra que falha, as
-- outras regras nunca foram conferidas nelas: confere aqui com os mesmos valores de rotas_jogos.py
-- (PARTIDA_EXPIRA = 6 horas, FOLGA_MS = 2000, duração mínima do jogo).
UPDATE partidas p
   SET status = 'finalizada', motivo = NULL
  FROM jogos j
 WHERE j.id = p.jogo_id
   AND p.jogo_id = 'g01'
   AND p.status = 'rejeitada'
   AND p.motivo = 'pontuação fora da faixa do jogo'
   AND p.pontos BETWEEN j.pontos_min AND j.pontos_max
   AND p.finalizada_em - p.iniciada_em <= interval '6 hours'
   AND p.duracao_ms >= j.duracao_min_ms
   AND p.duracao_ms <= EXTRACT(EPOCH FROM (p.finalizada_em - p.iniciada_em)) * 1000 + 2000;
