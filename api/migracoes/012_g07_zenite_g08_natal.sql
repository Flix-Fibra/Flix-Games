-- Dois jogos novos entram no catálogo (pedido do solicitante, 01/12/2026), ocupando linhas ainda sem jogo:
-- G07 (era "Plataforma Flix", ranking por menor tempo) vira o Zênite: ação e plataforma, ranking por pontos.
-- G08 (era "Missão Relâmpago") vira o Sleigh Stack, o jogo de Natal.
-- Nome, capa e pasta vêm do game.json de cada jogo (npm run catalogo); aqui só o que o game.json não traz.
UPDATE jogos
   SET genero         = 'Plataforma',
       descricao      = 'Suba a Torre do Sinal, enfrente os chefes e recupere a antena. Ganhe novas armas e habilidades a cada fase.',
       metrica        = 'Pontos na torre',
       unidade        = 'pontos',
       ordem          = 'maior',
       pontos_min     = 0,
       pontos_max     = 1000000,
       duracao_min_ms = 20000
 WHERE id = 'g07';

UPDATE jogos
   SET genero         = 'Arcade',
       descricao      = 'Ajude o Papai Noel: pise nas peças para montar os bonecos de neve nos trenós e fuja dos biscoitos de gengibre.',
       cor1           = '#d4142c',
       cor2           = '#14532d',
       metrica        = 'Pontos',
       unidade        = 'pontos',
       ordem          = 'maior',
       pontos_min     = 0,
       pontos_max     = 1000000,
       duracao_min_ms = 10000
 WHERE id = 'g08';
