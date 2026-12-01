"""
Prepara a arte do Sleigh Stack (games/natal) a partir das imagens geradas por IA (fundo verde chapado #00FF00).

Uso: python scripts/natal/preparar-arte.py "<pasta dos originais>"
     (padrão: "Sleigh Stack Assets" na raiz do repositório; a pasta fica fora do Git)

O que faz em cada imagem:
- tira o fundo verde: tudo que é "verde de fundo" ligado à borda da imagem, mais o verde-chroma forte em qualquer
  lugar (bolsões entre braço e corpo). Verdes escuros dentro da arte (listras do cachecol, guirlanda) ficam;
- separa os quadros de uma folha pelas colunas vazias entre eles;
- reduz cada quadro sem borrar (média da área e alfa cortado em 50%), para ficar pixel art nítida;
- monta uma tira com quadros do mesmo tamanho, alinhados embaixo e no centro.
Saída: games/natal/public/img/*.png e games/natal/src/arte.json (tamanho dos quadros).
"""
import json
import sys
from collections import deque
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
ORIGEM = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / "Sleigh Stack Assets"
DESTINO = RAIZ / "games" / "natal" / "public" / "img"
JSON = RAIZ / "games" / "natal" / "src" / "arte.json"


def verde_fundo(r, g, b):
    return g > 90 and g > r * 1.35 + 10 and g > b * 1.35 + 10


def verde_chroma(r, g, b):
    return g > 170 and r < 130 and b < 130


def tirar_fundo(im: Image.Image) -> Image.Image:
    im = im.convert("RGBA")
    w, h = im.size
    px = im.load()
    fundo = bytearray(w * h)
    fila = deque()
    for x in range(w):
        fila.append((x, 0))
        fila.append((x, h - 1))
    for y in range(h):
        fila.append((0, y))
        fila.append((w - 1, y))
    while fila:
        x, y = fila.popleft()
        i = y * w + x
        if fundo[i]:
            continue
        r, g, b, _ = px[x, y]
        if not verde_fundo(r, g, b):
            continue
        fundo[i] = 1
        if x > 0: fila.append((x - 1, y))
        if x < w - 1: fila.append((x + 1, y))
        if y > 0: fila.append((x, y - 1))
        if y < h - 1: fila.append((x, y + 1))
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if fundo[y * w + x] or verde_chroma(r, g, b):
                px[x, y] = (0, 0, 0, 0)
            elif g > max(r, b) + 30 and g > 150:
                # borda com respingo de verde: puxa o verde para baixo
                px[x, y] = (r, max(r, b), b, a)
    return im


def sem_verde(im: Image.Image) -> Image.Image:
    """Para artes que não têm verde nenhum: some qualquer pixel esverdeado (escada desenhada, molduras)."""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and g > r + 25 and g > b + 25:
                px[x, y] = (0, 0, 0, 0)
    return im


def colunas_ocupadas(im: Image.Image):
    a = im.getchannel("A")
    w, h = im.size
    dados = a.load()
    return [any(dados[x, y] > 0 for y in range(0, h, 2)) for x in range(w)]


def separar(im: Image.Image, n: int):
    """Divide a folha em n quadros pelas faixas de colunas vazias (junta as faixas mais próximas se sobrar)."""
    occ = colunas_ocupadas(im)
    faixas = []
    x = 0
    w = len(occ)
    while x < w:
        if occ[x]:
            ini = x
            while x < w and occ[x]:
                x += 1
            faixas.append([ini, x])
        x += 1
    # descarta sujeira muito fina
    faixas = [f for f in faixas if f[1] - f[0] > 3]
    while len(faixas) > n:
        # junta o par com o menor vão
        k = min(range(len(faixas) - 1), key=lambda i: faixas[i + 1][0] - faixas[i][1])
        faixas[k] = [faixas[k][0], faixas[k + 1][1]]
        del faixas[k + 1]
    if len(faixas) != n:
        raise SystemExit(f"esperava {n} quadros e achei {len(faixas)}")
    quadros = []
    for x0, x1 in faixas:
        q = im.crop((x0, 0, x1, im.height))
        quadros.append(q.crop(q.getbbox()))
    return quadros


def reduzir(q: Image.Image, escala: float) -> Image.Image:
    w = max(1, round(q.width * escala))
    h = max(1, round(q.height * escala))
    # alfa pré-multiplicado para a média não puxar a cor do fundo transparente
    r = q.resize((w, h), Image.BOX, reducing_gap=None)
    px = r.load()
    for y in range(h):
        for x in range(w):
            cr, cg, cb, ca = px[x, y]
            px[x, y] = (cr, cg, cb, 255 if ca >= 128 else 0)
    return r


def premultiplicar(q: Image.Image) -> Image.Image:
    # a área transparente vira a cor média do vizinho opaco: evita bordas escuras na média
    q = q.copy()
    px = q.load()
    w, h = q.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] > 0:
                        nr, ng, nb, _ = px[nx, ny]
                        px[x, y] = (nr, ng, nb, 0)
                        break
    return q


def tira(nome: str, quadros, alvo_alt=None, alvo_larg=None, info=None):
    """Reduz os quadros com a mesma escala (pelo mais alto/largo) e monta a tira."""
    if alvo_alt:
        escala = alvo_alt / max(q.height for q in quadros)
    else:
        escala = alvo_larg / max(q.width for q in quadros)
    peq = [reduzir(premultiplicar(q), escala) for q in quadros]
    fw = max(p.width for p in peq)
    fh = max(p.height for p in peq)
    folha = Image.new("RGBA", (fw * len(peq), fh), (0, 0, 0, 0))
    for i, p in enumerate(peq):
        folha.paste(p, (i * fw + (fw - p.width) // 2, fh - p.height))
    folha.save(DESTINO / f"{nome}.png", optimize=True)
    if info is not None:
        info[nome] = {"w": fw, "h": fh, "n": len(peq)}
    print(f"{nome}: {len(peq)} x {fw}x{fh}")


def abrir(nome: str) -> Image.Image:
    for cand in (nome, nome + ".jpg"):
        p = ORIGEM / cand
        if p.exists():
            im = Image.open(p).convert("RGB")
            # originais enormes: reduz antes (sem misturar cores) para o recorte não demorar
            s = 1400 / max(im.size)
            if s < 1:
                im = im.resize((round(im.width * s), round(im.height * s)), Image.NEAREST)
            return im
    raise SystemExit(f"falta {nome} em {ORIGEM}")


def cobrir(im: Image.Image, w: int, h: int) -> Image.Image:
    im = im.convert("RGB")
    s = max(w / im.width, h / im.height)
    r = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x = (r.width - w) // 2
    y = (r.height - h) // 2
    return r.crop((x, y, x + w, y + h))


def main():
    DESTINO.mkdir(parents=True, exist_ok=True)
    info = {}
    folhas = [
        # nome, arquivo, quadros, altura alvo
        ("noel-andar", "noel-andar.png", 4, 46),
        ("noel-escada", "noel-escada.png", 2, 46),
        ("noel-po", "noel-po.png", 2, 46),
        ("noel-pego", "noel-pego.png", 2, 52),
        ("noel-vitoria", "noel-vitoria.png", 1, 50),
        ("biscoito-andar", "biscoito-andar.png", 2, 40),
        ("biscoito-escada", "biscoito-escada.png", 2, 40),
        ("bengala-andar", "bengala-andar.png", 2, 44),
        ("bengala-escada", "bengala-escada.png", 2, 44),
        ("fuligem-andar", "fuligem-andar.png", 2, 40),
        ("fuligem-escada", "fuligem-escada.png", 2, 40),
    ]
    for nome, arq, n, alt in folhas:
        im = tirar_fundo(abrir(arq))
        if nome == "noel-escada":
            im = sem_verde(im)
        tira(nome, separar(im, n), alvo_alt=alt, info=info)

    for nome, arq, larg in (
        ("biscoito-amassado", "biscoito-amassado.png", 52),
        ("bengala-amassado", "bengala-amassado.png", 52),
        ("fuligem-amassado", "fuligem-amassado.png", 52),
        ("treno", "treno.png", 156),
        ("congelado", "congelado.png", 52),
    ):
        im = tirar_fundo(abrir(arq))
        tira(nome, [im.crop(im.getbbox())], alvo_larg=larg, info=info)

    # peças do boneco: 128 px de largura (o jogo corta em 16 partes de 8 px)
    for nome in ("peca-base", "peca-tronco", "peca-cachecol", "peca-cabeca"):
        im = tirar_fundo(abrir(nome + ".png"))
        im = im.crop(im.getbbox())
        if nome == "peca-cachecol":
            # cachecol mais fino (pedido de 01/12/2026): achata para 128 x 18 antes de reduzir
            im = im.resize((im.width, round(im.width * 18 / 128)), Image.NEAREST)
        tira(nome, [im], alvo_larg=128, info=info)

    tira("itens-bonus", separar(tirar_fundo(abrir("itens-bonus.png")), 3), alvo_alt=30, info=info)
    tira("po-magico", separar(sem_verde(tirar_fundo(abrir("po-magico.png"))), 4), alvo_alt=40, info=info)
    tira("hud-icones", separar(tirar_fundo(abrir("hud-icones.png")), 2), alvo_alt=22, info=info)

    # piso: uma tábua (repete na horizontal), 30 px de altura com neve e pingentes
    im = tirar_fundo(abrir("piso.png"))
    tira("piso", [im.crop(im.getbbox())], alvo_alt=30, info=info)
    # escada: 32 px de largura (repete na vertical)
    im = tirar_fundo(abrir("escada.png"))
    bb = im.getbbox()
    im = im.crop((bb[0], 0, bb[2], im.height))  # altura inteira para repetir sem emenda
    tira("escada", [im], alvo_larg=30, info=info)

    im = tirar_fundo(abrir("logo.png"))
    tira("logo", [im.crop(im.getbbox())], alvo_larg=420, info=info)

    # fundos (sem recorte de cor)
    cobrir(abrir("fundo-fase2.png"), 640, 720).save(DESTINO / "fundo-vila.jpg", quality=88)
    cobrir(abrir("fundo-titulo.png"), 960, 720).save(DESTINO / "fundo-titulo.jpg", quality=88)
    telas = DESTINO / "telas"
    telas.mkdir(exist_ok=True)
    cobrir(abrir("fundo-titulo.png"), 1280, 720).save(telas / "abertura.webp", quality=85)

    # capa: só o quadro de dentro (a imagem veio com moldura verde)
    im = tirar_fundo(abrir("capa.png"))
    cap = im.crop(im.getbbox()).convert("RGB")
    lado = min(cap.size)
    cap = cap.crop(((cap.width - lado) // 2, (cap.height - lado) // 2, (cap.width + lado) // 2, (cap.height + lado) // 2))
    cap.resize((512, 512), Image.LANCZOS).save(DESTINO / "capa-cheia.png", optimize=True)

    JSON.parent.mkdir(parents=True, exist_ok=True)
    JSON.write_text(json.dumps(info, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("ok:", JSON)


if __name__ == "__main__":
    main()
