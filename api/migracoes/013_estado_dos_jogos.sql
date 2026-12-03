-- Estado dos jogos guardado no servidor, por perfil e por jogo (pedido da equipe em 03/12/2026: um jogador perdeu as
-- milhares de moedas do Network Runner que só existiam no navegador). Vale em qualquer aparelho e sobrevive a limpar
-- o navegador. O conteúdo de `dados` é de cada jogo; quem o altera é a API (rotas_estado.py), nunca o jogo direto.
CREATE TABLE estado_jogo (
    perfil_id     UUID        NOT NULL REFERENCES perfis (id) ON DELETE CASCADE,
    jogo_id       TEXT        NOT NULL REFERENCES jogos (id),
    dados         JSONB       NOT NULL DEFAULT '{}'::jsonb,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (perfil_id, jogo_id)
);
