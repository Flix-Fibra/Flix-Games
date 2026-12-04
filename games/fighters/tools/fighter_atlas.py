"""Pack a fighter's individual, already registered drawings. Python 3 and Pillow.

Run from any directory. --output writes a separate set for review. Each action
gets its own WebP. Phaser reads all the frame names and pivots from one index.
"""
import argparse
import json
from pathlib import Path

from PIL import Image

GAME = Path(__file__).resolve().parents[1]
PAD = 3
MAX_WIDTH = 1024


def pack_clip(source, action, pivots, target):
    folder = source / "frames" / action
    expected = [f"{index:02d}.webp" for index in range(1, len(pivots) + 1)]
    if not expected or sorted(p.name for p in folder.glob("*.webp")) != expected:
        raise ValueError(f"{action}: expected one numbered drawing per pivot")
    images, frames = [], []
    x = y = PAD
    row_height = right = 0
    for filename, pivot in zip(expected, pivots):
        with Image.open(folder / filename) as raw:
            if raw.mode != "RGBA":
                raise ValueError(f"{action}/{filename}: missing transparency")
            image = raw.copy()
        w, h = image.size
        if not 0 <= pivot <= w or w + 2 * PAD > MAX_WIDTH:
            raise ValueError(f"{action}/{filename}: invalid pivot or drawing size")
        if x + w + PAD > MAX_WIDTH:
            x, y = PAD, y + row_height + PAD
            row_height = 0
        images.append((image, x, y))
        frames.append({
            "filename": f"{action}/{Path(filename).stem}",
            "frame": {"x": x, "y": y, "w": w, "h": h},
            "sourceSize": {"w": w, "h": h},
            "pivot": {"x": round(pivot / w, 6), "y": 1},
        })
        x += w + PAD
        right, row_height = max(right, x), max(row_height, h)
    sheet = Image.new("RGBA", (right, y + row_height + PAD))
    for image, x, y in images:
        sheet.paste(image, (x, y))
    sheet.save(target / f"{action}.webp", quality=93, method=6)
    return {"image": f"{action}.webp", "frames": frames}


def main(default_character=None):
    parser = argparse.ArgumentParser(description=__doc__)
    if default_character is None:
        parser.add_argument("character", choices=("brasa", "nilo"))
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    character = default_character or args.character
    source = GAME / "art-source" / character
    target = args.output or GAME / "public/art" / character / "clips"
    presets = json.loads((GAME / "animation-presets.json").read_text("utf-8"))
    anchors = json.loads((source / "pivots.json").read_text("utf-8"))
    folders = {d.name for d in (source / "frames").iterdir() if d.is_dir()}
    if set(anchors) != set(presets) or folders != set(presets):
        raise ValueError("Source folders and pivots must cover exactly the roster's animation presets")
    target.mkdir(parents=True, exist_ok=True)
    textures = [pack_clip(source, key, anchors[key], target) for key in presets]
    index = json.dumps({"textures": textures}, separators=(",", ":")) + "\n"
    (target / "atlas.json").write_text(index, encoding="utf-8")
    print(f"{len(textures)} actions, {sum(len(t['frames']) for t in textures)} frames")


if __name__ == "__main__":
    main()
