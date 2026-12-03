"""Estado dos jogos no servidor (rotas_estado.py): carteira do Network Runner por perfil, em qualquer aparelho."""
import uuid

from .conftest import com_perfil, novo_cliente, sql


def _partida(c) -> str:
    run = str(uuid.uuid4())
    assert c.post("/api/partidas/inicio", json={"jogoId": "g01", "runId": run}).status_code == 201
    return run


def test_moedas_valem_em_outro_aparelho_da_mesma_conta(app_ativo):
    ref = f"T-{uuid.uuid4().hex[:10].upper()}"
    c, pid = com_perfil(app_ativo, "Moedeiro", ref=ref)
    run = _partida(c)
    r = c.post("/api/estado/g01", json={"acao": "creditar", "base": 1200, "runId": run})
    assert r.status_code == 200, r.text
    assert r.json()["ganho"] == 1200 and r.json()["carteira"]["saldo"] == 1200

    outro = novo_cliente(app_ativo, ref)  # outro computador, mesma conta
    assert outro.put("/api/sessao/perfil", json={"perfilId": pid}).status_code == 204
    assert outro.post("/api/estado/g01", json={"acao": "consultar"}).json()["carteira"]["saldo"] == 1200


def test_moedas_so_contam_com_partida_aberta(app_ativo):
    c, _ = com_perfil(app_ativo, "SemPartida")
    r = c.post("/api/estado/g01", json={"acao": "creditar", "base": 10, "runId": str(uuid.uuid4())})
    assert r.status_code == 409
    run = _partida(c)
    c.post("/api/partidas/fim", json={"runId": run, "pontos": 10, "duracaoMs": 1})
    assert c.post("/api/estado/g01", json={"acao": "creditar", "base": 10, "runId": run}).status_code == 409
    assert c.post("/api/estado/g01", json={"acao": "creditar", "base": 100_001, "runId": run}).status_code == 422


def test_compra_confere_saldo_nivel_e_bonus(app_ativo):
    c, _ = com_perfil(app_ativo, "Comprador")
    run = _partida(c)
    c.post("/api/estado/g01", json={"acao": "creditar", "base": 600, "runId": run})
    assert c.post("/api/estado/g01", json={"acao": "comprar", "produto": "bonus", "nivel": 1}).json()["ok"] is False
    r = c.post("/api/estado/g01", json={"acao": "comprar", "produto": "bonus", "nivel": 0}).json()
    assert r["ok"] and r["carteira"]["saldo"] == 100 and r["carteira"]["niveis"]["bonus"] == 1
    assert c.post("/api/estado/g01", json={"acao": "comprar", "produto": "vida", "nivel": 0}).json()["ok"] is False
    assert c.post("/api/estado/g01", json={"acao": "creditar", "base": 10, "runId": run}).json()["ganho"] == 12
    assert c.post("/api/estado/g01", json={"acao": "equipar", "ativo": True}).json()["ok"] is False


def test_carteira_antiga_do_navegador_soma_e_chefes_ficam(app_ativo):
    c, _ = com_perfil(app_ativo, "Importador")
    antiga = {"saldo": 4321, "restoBonus": 3, "niveis": {"ima": 2, "violeta": 1, "inexistente": 9}, "violeta": True}
    r = c.post("/api/estado/g01", json={"acao": "importar", "carteira": antiga}).json()
    assert r["carteira"]["saldo"] == 4321 and r["carteira"]["niveis"]["ima"] == 2 and r["carteira"]["violeta"]
    assert "inexistente" not in r["carteira"]["niveis"]
    r = c.post("/api/estado/g01", json={"acao": "importar", "carteira": {"saldo": 100, "niveis": {"ima": 1}}}).json()
    assert r["carteira"]["saldo"] == 4421 and r["carteira"]["niveis"]["ima"] == 2
    c.post("/api/estado/g01", json={"acao": "chefe", "id": "porteiro-404"})
    c.post("/api/estado/g01", json={"acao": "chefe", "id": "porteiro-404"})
    assert c.post("/api/estado/g01", json={"acao": "consultar"}).json()["chefes"] == ["porteiro-404"]


def test_estado_e_de_cada_perfil_e_so_do_runner(app_ativo):
    a, _ = com_perfil(app_ativo, "PerfilA")
    b, _ = com_perfil(app_ativo, "PerfilB")
    a.post("/api/estado/g01", json={"acao": "importar", "carteira": {"saldo": 50, "niveis": {}}})
    assert b.post("/api/estado/g01", json={"acao": "consultar"}).json()["carteira"]["saldo"] == 0
    assert a.post("/api/estado/g02", json={"acao": "consultar"}).status_code == 404


def test_recorde_vem_das_partidas_do_perfil_em_qualquer_aparelho(app_ativo):
    ref = f"T-{uuid.uuid4().hex[:10].upper()}"
    c, pid = com_perfil(app_ativo, "Recordista", ref=ref)
    assert c.get("/api/recorde/g03").json() == {"recorde": None}
    for pontos in (40, 90, 60):
        run = str(uuid.uuid4())
        c.post("/api/partidas/inicio", json={"jogoId": "g03", "runId": run})
        sql("UPDATE partidas SET iniciada_em = now() - interval '10 minutes' WHERE run_id = %s", run)
        assert c.post("/api/partidas/fim", json={"runId": run, "pontos": pontos, "duracaoMs": 300000}).json()["aceita"]
    outro = novo_cliente(app_ativo, ref)
    outro.put("/api/sessao/perfil", json={"perfilId": pid})
    assert outro.get("/api/recorde/g03").json() == {"recorde": 90}
    assert c.get("/api/recorde/g99").status_code == 404
