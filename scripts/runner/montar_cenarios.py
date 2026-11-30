"""Prepara os dois planos em loop do Runner. Execute com Python, NumPy e Pillow."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
IMAGES = ROOT / "games/runner/public/img/cenarios"
OUT = IMAGES / "camadas"


def panorama_periodico(im, overlap=144):
    """Costura a última margem à primeira por um caminho de menor diferença de cor."""
    src = np.asarray(im, dtype=np.float32)
    left, right = src[:, -overlap:], src[:, :overlap]
    cost = np.abs(left - right).mean(axis=2)
    cost += .04 * abs(np.arange(overlap) - overlap / 2)
    h = im.height
    back = np.zeros((h, overlap), dtype=np.int8)
    best = cost[0]
    for y in range(1, h):
        padded = np.pad(best, 1, constant_values=1e9)
        choices = np.stack([padded[:-2], padded[1:-1], padded[2:]])
        back[y] = choices.argmin(axis=0) - 1
        best = cost[y] + choices.min(axis=0)
    cut = np.empty(h, dtype=int)
    cut[-1] = best.argmin()
    for y in range(h - 1, 0, -1):
        cut[y-1] = cut[y] + back[y, cut[y]]
    alpha = np.clip((np.arange(overlap)[None, :] - cut[:, None] + 3) / 6, 0, 1)[..., None]
    join = left * (1-alpha) + right * alpha
    loop = np.concatenate((join[:, overlap//2:], src[:, overlap:-overlap], join[:, :overlap//2]), axis=1)
    return Image.fromarray(loop.astype('uint8')).resize(im.size, Image.Resampling.LANCZOS)


def separar_ceu(im):
    # A cor e a ligação com a borda superior preservam galhos, telhados e torres.
    pix = np.asarray(im).astype(int)
    r, g, b = pix[:210].transpose(2, 0, 1)
    candidate = ((b > 139) & (b > r + 20) & (b > g + 5)) | ((r > 163) & (g > 179) & (b >= g - 5))
    flood = Image.fromarray(np.pad(candidate.astype('uint8')*255, ((1,0),(0,0)), constant_values=255))
    ImageDraw.floodfill(flood, (0,0), 127)
    sky = np.asarray(flood)[1:] == 127
    # Escolhe um pedaço do céu livre de objetos para o plano distante.
    # O espelho só ocorre nesse pequeno recorte de nuvens.
    w, h = 270, 81
    window = sky[:h].sum(axis=0)
    counts = np.convolve(window, np.ones(w, dtype=int), 'valid')
    brightness = np.maximum(r[:h] - 105, 0).mean(axis=0)
    scores = counts + np.convolve(brightness, np.ones(w)/w, 'valid') * .3
    x = int(scores.argmax())
    crop = im.crop((x, 0, x+w, h))
    # Substitui pixels isolados de antenas/galhos do recorte pela cor local do céu.
    clean = np.array(crop)
    for y in range(h):
        valid = np.where(sky[y, x:x+w])[0]
        if len(valid):
            invalid = np.where(~sky[y, x:x+w])[0]
            for channel in range(3):
                clean[y, invalid, channel] = np.interp(invalid, valid, clean[y, valid, channel])
        elif y:
            clean[y] = clean[y-1]
    crop = Image.fromarray(clean)
    far = Image.new("RGB", (w*2,h))
    far.paste(crop,(0,0))
    far.paste(crop.transpose(Image.Transpose.FLIP_LEFT_RIGHT),(w,0))
    # O céu se mistura gradualmente à névoa original perto da linha do horizonte.
    mix = np.clip((148 - np.arange(210)) / 82, 0, 1)[:,None] * sky
    a = np.full((im.height, im.width),255,dtype=np.uint8)
    a[:210] = np.rint(255*(1-mix))
    near = im.convert('RGBA')
    near.putalpha(Image.fromarray(a).filter(ImageFilter.GaussianBlur(.32)))
    return far, near


def main():
    OUT.mkdir(exist_ok=True)
    for source in sorted(IMAGES.glob("*.jpg")):
        pano = panorama_periodico(Image.open(source).convert("RGB"))
        far, near = separar_ceu(pano)
        far.save(OUT / f"{source.stem}-ceu.webp", quality=91, method=5)
        near.save(OUT / f"{source.stem}.webp", quality=92, method=5)


if __name__ == '__main__':
    main()
