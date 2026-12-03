"""Estado dos jogos guardado no servidor (migração 013): o que o jogador conquista vale em qualquer aparelho.

Por enquanto só o Network Runner (g01): carteira de moedas, itens da loja e chefes já vencidos. Antes ficava só no
navegador (IndexedDB do hub) e sumia ao trocar de computador ou limpar o navegador (relato da equipe, 03/12/2026).

O jogo não fala com a API: pede ao hub por postMessage, e o hub chama esta rota com a sessão do perfil. Cada pedido é
uma transação com a linha do perfil travada (FOR UPDATE), então duas abas ganhando moedas ou comprando ao mesmo tempo
não se atropelam. Os preços vêm do mesmo arquivo que o jogo usa (games/runner/src/precosLoja.json).
"""
import json
import os
from pathlib import Path
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from psycopg.types.json import Jsonb

from .rotas_jogos import PARTIDA_EXPIRA
from .sessao import Db, SessaoComPerfil

router = APIRouter(prefix="/api")

RUNNER = "g01"
MAX_POR_CREDITO = 100_000      # o mesmo limite que o jogo já usava por pedido
MAX_IMPORTADO = 50_000_000     # saldo trazido do navegador antigo (milhares de moedas cabem com folga)
MAX_CHEFES = 50


def _precos() -> dict[str, list[int]]:
    for p in (os.environ.get("RUNNER_DIR"), Path(__file__).resolve().parent.parent / "runner",
              Path(__file__).resolve().parents[2] / "games" / "runner" / "src"):
        if p and (Path(p) / "precosLoja.json").exists():
            return json.loads((Path(p) / "precosLoja.json").read_text(encoding="utf-8"))
    raise RuntimeError("Preços da loja do Runner não encontrados (games/runner/src/precosLoja.json)")


PRECOS = _precos()


def carteira_nova() -> dict[str, Any]:
    return {"saldo": 0, "restoBonus": 0, "niveis": {p: 0 for p in PRECOS}, "violeta": False}


def _normalizar(c: Any) -> dict[str, Any]:
    """Carteira gravada: completa produtos novos do catálogo e descarta lixo."""
    base = carteira_nova()
    if not isinstance(c, dict):
        return base
    base["saldo"] = max(0, int(c.get("saldo") or 0))
    base["restoBonus"] = max(0, int(c.get("restoBonus") or 0)) % 5
    niveis = c.get("niveis") if isinstance(c.get("niveis"), dict) else {}
    for p, precos in PRECOS.items():
        base["niveis"][p] = min(len(precos), max(0, int(niveis.get(p) or 0)))
    base["violeta"] = bool(c.get("violeta")) and base["niveis"].get("violeta", 0) > 0
    return base


def creditar(c: dict[str, Any], base: int) -> int:
    """Mesma conta do jogo (economia.ts): uma moeda extra a cada cinco por nível de bônus."""
    bonus = c["restoBonus"] + base * c["niveis"]["bonus"]
    ganho = base + bonus // 5
    c["restoBonus"] = bonus % 5
    c["saldo"] += ganho
    return ganho


def adquirir(c: dict[str, Any], produto: str, nivel_esperado: int) -> bool:
    nivel = c["niveis"][produto]
    precos = PRECOS[produto]
    if nivel != nivel_esperado or nivel >= len(precos) or c["saldo"] < precos[nivel]:
        return False
    c["saldo"] -= precos[nivel]
    c["niveis"][produto] += 1
    if produto == "violeta":
        c["violeta"] = True
    return True


class CarteiraAntiga(BaseModel):
    """Carteira que ficou no IndexedDB do hub antes desta versão."""

    saldo: int = Field(ge=0, le=MAX_IMPORTADO)
    niveis: dict[str, int]
    violeta: bool = False
    model_config = ConfigDict(extra="ignore")


class Pedido(BaseModel):
    acao: Literal["consultar", "creditar", "comprar", "equipar", "chefe", "importar"]
    base: int | None = Field(default=None, ge=1, le=MAX_POR_CREDITO)
    run_id: UUID | None = Field(default=None, alias="runId")
    produto: str | None = None
    nivel: int | None = Field(default=None, ge=0, le=20)
    ativo: bool | None = None
    id: str | None = Field(default=None, pattern=r"^[a-z0-9-]{1,40}$")
    carteira: CarteiraAntiga | None = None
    model_config = ConfigDict(extra="forbid", populate_by_name=True)


@router.post("/estado/{jogo_id}")
def estado_do_jogo(jogo_id: str, pedido: Pedido, s: SessaoComPerfil, c: Db) -> dict:
    if jogo_id != RUNNER:
        raise HTTPException(404, "Este jogo não guarda estado no servidor.")
    perfil = s["perfil_id"]
    c.execute(
        "INSERT INTO estado_jogo (perfil_id, jogo_id) VALUES (%s, %s) ON CONFLICT DO NOTHING", (perfil, jogo_id)
    )
    linha = c.execute(
        "SELECT dados FROM estado_jogo WHERE perfil_id = %s AND jogo_id = %s FOR UPDATE", (perfil, jogo_id)
    ).fetchone()
    dados: dict[str, Any] = dict(linha["dados"]) if linha else {}
    carteira = _normalizar(dados.get("carteira"))
    chefes: list[str] = [x for x in dados.get("chefes", []) if isinstance(x, str)][:MAX_CHEFES]
    ganho, ok, mudou = 0, True, False

    a = pedido.acao
    if a == "creditar":
        if pedido.base is None or pedido.run_id is None:
            raise HTTPException(422, "Faltou a quantidade ou a partida.")
        aberta = c.execute(
            """SELECT 1 FROM partidas WHERE run_id = %s AND perfil_id = %s AND jogo_id = %s
                  AND status = 'iniciada' AND iniciada_em > now() - %s::interval""",
            (pedido.run_id, perfil, jogo_id, PARTIDA_EXPIRA),
        ).fetchone()
        if not aberta:
            raise HTTPException(409, "Moedas só contam durante uma partida.")
        ganho, mudou = creditar(carteira, pedido.base), True
    elif a == "comprar":
        if pedido.produto not in PRECOS or pedido.nivel is None:
            raise HTTPException(422, "Produto inválido.")
        ok = mudou = adquirir(carteira, pedido.produto, pedido.nivel)
    elif a == "equipar":
        if pedido.ativo is None:
            raise HTTPException(422, "Faltou dizer se equipa.")
        ok = mudou = carteira["niveis"]["violeta"] > 0
        if ok:
            carteira["violeta"] = pedido.ativo
    elif a == "chefe":
        if not pedido.id:
            raise HTTPException(422, "Faltou o chefe.")
        if pedido.id not in chefes and len(chefes) < MAX_CHEFES:
            chefes.append(pedido.id)
            mudou = True
    elif a == "importar":
        # Junta a carteira de um navegador antigo à do servidor (o hub apaga a cópia local logo antes de enviar,
        # então cada navegador manda a sua uma vez só). Saldos somam; de cada item fica o maior nível.
        if pedido.carteira is None:
            raise HTTPException(422, "Faltou a carteira.")
        antiga = _normalizar(pedido.carteira.model_dump())
        carteira["saldo"] += antiga["saldo"]
        for p in PRECOS:
            carteira["niveis"][p] = max(carteira["niveis"][p], antiga["niveis"][p])
        carteira["violeta"] = carteira["violeta"] or antiga["violeta"]
        mudou = True

    if mudou:
        dados["carteira"], dados["chefes"] = carteira, chefes
        c.execute(
            "UPDATE estado_jogo SET dados = %s, atualizado_em = now() WHERE perfil_id = %s AND jogo_id = %s",
            (Jsonb(dados), perfil, jogo_id),
        )
    return {"carteira": carteira, "chefes": chefes, "ganho": ganho, "ok": ok}
