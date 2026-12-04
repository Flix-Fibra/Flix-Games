"""Pack original, full-body drawings for Nilo. Requires Pillow and NumPy.

    python games/fighters/tools/bake-nilo-footwork.py

The default sources are the six lossless sheets in games/fighters/art-source/nilo.
Pass a source directory to use original PNGs or replacement WebPs. Use --output DIR
to generate a separate copy. The existing public poses.webp supplies the other
legacy frames. Registration uniformly scales and translates a complete drawing.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image


GAME = Path(__file__).resolve().parents[1]
ART = GAME / "public/art/nilo"
SOURCES = GAME / "art-source/nilo"
CELL_WIDTH, CELL_HEIGHT = 378, 315
PIVOT_X = 148.5
BASELINE = 302
WALK = [("walk", 0), ("walk", 1), ("pass", 3), ("pass", 2),
        ("walk", 2), ("pass", 0), ("pass", 1), ("walk", 3)]
# Four independent crops. The upper row's feet cross the nominal sheet midpoint.
FALL = [((0, 0, 721, 620), 329), ((721, 0, 1448, 620), 1030),
        ((0, 620, 721, 1086), 293), ((721, 620, 1448, 1086), 1016)]
RESULT_PELVIS = [256, 755, 1320, 1846]


def register(crop, anchor, scale):
    pixels = np.array(crop)
    pixels[pixels[:, :, 3] < 21] = 0
    drawing = Image.fromarray(pixels)
    bounds = drawing.getbbox()
    character = drawing.crop(bounds)
    size = (round(character.width * scale), round(character.height * scale))
    character = character.resize(size, Image.Resampling.LANCZOS)
    x = round(PIVOT_X - (anchor - bounds[0]) * scale)
    y = BASELINE - character.height
    if x < 0 or x + character.width > CELL_WIDTH or y < 0:
        raise ValueError("A drawing crosses its cell boundary")
    frame = Image.new("RGBA", (CELL_WIDTH, CELL_HEIGHT))
    frame.alpha_composite(character, (x, y))
    return frame


def step_frame(sheet, name, index):
    col, row = index % 4, index // 4
    cuts = [int(sheet.width * i / 4) for i in range(5)]
    if name == "dash" and row == 1:
        # The rear foot of the second backdash drawing crosses the nominal grid.
        cuts = [0, 380, 850, 1325, sheet.width]
    box = (cuts[col], int(sheet.height * row / 2), cuts[col + 1], int(sheet.height * (row + 1) / 2))
    crop = sheet.crop(box)
    opaque = np.asarray(crop)[:, :, 3] > 125
    rows, _ = np.where(opaque)
    crown = opaque & (np.indices(opaque.shape)[0] < rows.min() + 55)
    crown_center = np.where(crown)[1].mean()
    horizontal_shift = [-3, 15, 46, 6, 2, -10, -13, -5] if name == "dash" else [0, 0, 2, 3, -1, -2, -2, -1]
    return register(crop, crown_center - 14 - horizontal_shift[index], 0.60)


def save_atlas(frames, columns, path, quality):
    rows = (len(frames) + columns - 1) // columns
    atlas = Image.new("RGBA", (columns * CELL_WIDTH, rows * CELL_HEIGHT))
    for index, frame in enumerate(frames):
        atlas.paste(frame, (index % columns * CELL_WIDTH, index // columns * CELL_HEIGHT))
    atlas.save(path, quality=quality, method=6)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sources", nargs="?", type=Path, default=SOURCES)
    parser.add_argument("--output", type=Path, default=ART)
    args = parser.parse_args()
    sheets = {}
    for name in ("walk", "pass", "retreat", "dash", "fall", "result"):
        path = args.sources / (name + ".webp")
        if not path.exists():
            path = args.sources / (name + ".png")
        with Image.open(path) as source:
            sheets[name] = source.convert("RGBA")
    args.output.mkdir(parents=True, exist_ok=True)
    steps = WALK + [(name, i) for name in ("retreat", "dash") for i in range(8)]
    frames = [step_frame(sheets[name], name, i) for name, i in steps]
    save_atlas(frames, 6, args.output / "footwork.webp", 92)

    fall = [register(sheets["fall"].crop(box), pelvis - box[0], 0.477) for box, pelvis in FALL]
    results = []
    for i, pelvis in enumerate(RESULT_PELVIS):
        box = (543 * i, 0, 543 * (i + 1), 724)
        results.append(register(sheets["result"].crop(box), pelvis - box[0], 0.393))
    save_atlas(fall + results, 4, args.output / "endings.webp", 93)

    # Repair the old public sheet too, keeping every other decoded cell unchanged.
    legacy = Image.open(ART / "poses.webp").convert("RGBA")
    columns = legacy.width // CELL_WIDTH
    legacy.paste(fall[-1], ((22 % columns) * CELL_WIDTH, (22 // columns) * CELL_HEIGHT))
    legacy.save(args.output / "poses.webp", lossless=True, method=6)


if __name__ == "__main__":
    main()
