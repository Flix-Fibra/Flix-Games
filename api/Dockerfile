FROM python:3.12.16-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /app

# Dependências com versões travadas (requirements.txt é gerado a partir do requirements.in)
COPY api/requirements.txt api/requirements-dev.txt ./
ARG INSTALAR_DEV=0
RUN pip install -r requirements.txt \
 && if [ "$INSTALAR_DEV" = "1" ]; then pip install -r requirements-dev.txt; fi

COPY api/app ./app
COPY api/migracoes ./migracoes
COPY api/tests ./tests
# Catálogo do personagem: fonte única, a mesma que os jogos usam (packages/flix-avatar)
COPY packages/flix-avatar/src/catalog.json packages/flix-avatar/src/palettes.json ./avatar/
# Catálogo do personagem Flix (gerado por scripts/personagem/montar.py): a API só aceita ids que estão nele
COPY web/public/personagem/catalogo.json ./personagem/
# Preços da loja do Network Runner: os mesmos do jogo (a API confere as compras com eles)
COPY games/runner/src/precosLoja.json ./runner/

# Não roda como root dentro do container
RUN useradd --system --uid 10001 --no-create-home flix
USER flix

EXPOSE 8000
# Aplica migrações e sobe a API. 0.0.0.0 é DENTRO do container; fora, o compose publica só em 127.0.0.1.
CMD ["sh", "-c", "python -m app.migracoes && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips=127.0.0.1"]
