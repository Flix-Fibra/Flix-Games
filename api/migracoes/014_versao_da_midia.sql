-- Versão das imagens do jogo (capa, prévia e telas): os 8 primeiros caracteres hexadecimais do SHA-256 do conteúdo
-- desses arquivos, calculada por scripts/sincronizar-catalogo.mjs. O portal acrescenta "?v=<versão>" ao endereço de
-- cada imagem: o Cloudflare manda o navegador guardar imagens por 4 h, mesmo com "no-cache" no nginx, e uma imagem
-- trocada com o mesmo nome continuava antiga para quem já a tinha visto (Network Runner, 03/12/2026).
-- Mudou o conteúdo, muda o endereço; nada mudou, a cópia guardada continua valendo.
ALTER TABLE jogos ADD COLUMN versao_midia TEXT CHECK (versao_midia ~ '^[0-9a-f]{8}$');
