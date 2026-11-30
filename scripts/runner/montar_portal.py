#!/usr/bin/env python3
"""
Monta as folhas de quadros do portal do Flix Runner a partir da arte da equipe (assets/jogos/flix-runner/portal/).
As transições combinam a camada do portal com as poses RGBA da Julia e os mesmos PNGs de corrida da partida.

  - portal_entrada.png: Julia correndo para dentro do portal (GIF de entrada, sem o tchauzinho: quadros 0-4 e 14-20)
  - portal_saida.png:   Julia saindo do portal e voltando a correr (GIF de saída, todos os quadros)
  - portal_girando.png: o portal sozinho (vídeo webm com fundo transparente): abrindo, girando e fechando

Escala: a Julia dos GIFs (~360 px de altura) fica do tamanho da personagem do jogo (~81 unidades), desenhada em 2x
(RENDER do jogo). Imprime as medidas que o jogo usa (theme.ts, PORTAL).

Uso: python3 scripts/runner/montar_portal.py   (Pillow + NumPy; o webm precisa de ffmpeg com libvpx-vp9 no PATH,
ou FFMPEG=/caminho/do/ffmpeg)
"""
import json
import os
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
FONTE = RAIZ / "assets" / "jogos" / "flix-runner" / "portal"
SAIDA = RAIZ / "games" / "runner" / "public" / "img" / "portal"
ESCALA_GIF = 0.448        # 2 x (81 / 362): Julia do GIF -> personagem do jogo, em 2x
ALTURA_PORTAL = 266       # altura do portal do webm em 2x, igual à do portal dos GIFs (592 px x 0,448)
COLUNAS = 6


def caixa(imgs):
    """Retângulo que contém tudo o que não é transparente em todos os quadros."""
    x0 = y0 = 10**9
    x1 = y1 = 0
    for im in imgs:
        a = np.array(im)[..., 3]
        ys, xs = np.where(a > 8)
        if len(xs):
            x0, y0, x1, y1 = min(x0, xs.min()), min(y0, ys.min()), max(x1, xs.max()), max(y1, ys.max())
    return int(x0), int(y0), int(x1) + 1, int(y1) + 1


def folha(imgs, escala, nome):
    x0, y0, x1, y1 = caixa(imgs)
    w, h = round((x1 - x0) * escala), round((y1 - y0) * escala)
    linhas = (len(imgs) + COLUNAS - 1) // COLUNAS
    f = Image.new("RGBA", (w * min(COLUNAS, len(imgs)), h * linhas), (0, 0, 0, 0))
    for i, im in enumerate(imgs):
        q = im.crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS)
        f.paste(q, ((i % COLUNAS) * w, (i // COLUNAS) * h))
    SAIDA.mkdir(parents=True, exist_ok=True)
    # paleta de 256 cores (com transparência): arquivo bem menor para o celular, sem diferença visível na pixel art
    f.quantize(256, method=Image.Quantize.FASTOCTREE).save(SAIDA / f"{nome}.png", optimize=True)
    return {"w": w, "h": h, "x0": x0, "y0": y0, "escala": escala}


def montar_julia():
    """Mantém as roupas e os sapatos sólidos, mesmo quando a personagem encolhe dentro do portal."""
    atlas = Image.open(FONTE / "poses_julia.png").convert("RGBA")
    poses = []
    for i in range(10):
        x, y = (i % 5) * 202, (i // 5) * 202
        poses.append(atlas.crop((x, y, x + 202, y + 202)))
    corrida = []
    for i in range(4):
        im = Image.open(SAIDA.parent / "personagem" / f"run_{i}.png").convert("RGBA")
        im = im.resize((round(im.width * .686), round(im.height * .686)), Image.Resampling.LANCZOS)
        cell = Image.new("RGBA", (202, 202))
        cell.alpha_composite(im, (101 - round(im.width * .513), 191 - im.height))
        corrida.append(cell)

    # O último quadro da entrada original tem o portal aberto e nenhuma personagem.
    gif = Image.open(FONTE / "Julia_entrada_portal.gif")
    gif.seek(gif.n_frames - 1)
    portal = gif.convert("RGBA")
    portal = portal.crop(portal.getbbox())
    portal = portal.resize((round(portal.width * ESCALA_GIF), round(portal.height * ESCALA_GIF)), Image.Resampling.LANCZOS)
    entrada = [(corrida[i], x, 265, 1) for i, x in enumerate((47, 78, 109, 140))]
    entrada.extend([(poses[0], 167, 265, 1), (poses[1], 218, 265, 1), (poses[2], 239, 265, 1)])
    for scale in (.87, .67, .44, .21):
        entrada.append((poses[2], 255, round(137 + 128 * scale), scale))
    entrada.append((None, 255, 137, 1))
    saida = [(poses[3+i], 86 + i * 19, 265, 1) for i in range(7)]
    saida.extend((corrida[i % 4], round(218 + i * 129/11), 265, 1) for i in range(12))

    SAIDA.mkdir(parents=True, exist_ok=True)
    for nome, frames, w, px in (("entrada", entrada, 375, 255), ("saida", saida, 435, 86)):
        h = 267
        sheet = Image.new("RGBA", (COLUNAS * w, ((len(frames)+COLUNAS-1)//COLUNAS)*h))
        for i, (pose, x, foot, scale) in enumerate(frames):
            cell = Image.new("RGBA", (w, h))
            cell.alpha_composite(portal, (16 + px - portal.width//2, 266 - portal.height))
            if pose is not None:
                if scale != 1:
                    side = round(202 * scale)
                    pose = pose.resize((side, side), Image.Resampling.LANCZOS)
                cell.alpha_composite(pose, (16 + x - round(101*scale), foot - round(191*scale)))
            sheet.paste(cell, ((i%COLUNAS)*w, (i//COLUNAS)*h))
        sheet.save(SAIDA / f"portal_{nome}.png", optimize=True)


def main():
    montar_julia()
    info = {}
    # Portal sozinho (webm com transparência), 10 quadros por segundo
    ffmpeg = os.environ.get("FFMPEG", "ffmpeg")
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([ffmpeg, "-v", "error", "-c:v", "libvpx-vp9", "-i", str(FONTE / "Portal_Flix_Transparente.webm"),
                        "-vf", "fps=10", "-pix_fmt", "rgba", f"{tmp}/f%03d.png"], check=True)
        web = [Image.open(p).convert("RGBA") for p in sorted(Path(tmp).glob("f*.png"))]
    x0, y0, x1, y1 = caixa(web)
    m = folha(web, ALTURA_PORTAL / (y1 - y0), "portal_girando")
    m.update(portalX=m["w"] // 2, base=m["h"], quadros=len(web))
    info["girando"] = m
    print(json.dumps(info, indent=1))


if __name__ == "__main__":
    main()
