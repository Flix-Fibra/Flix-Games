"""Rebuild Brasa's atlas from the 30 approved, whole-character PNG drawings.

Run: python games/fighters/tools/bake-brasa-footwork.py [--output DIRECTORY]
The shipped WebP was encoded with Pillow 13.0.0 and libwebp 1.6.0.
All registration coordinates are in the original PNG unless noted.
"""
import argparse
import json
from dataclasses import dataclass
from pathlib import Path

from PIL import Image


GAME_DIR = Path(__file__).resolve().parents[1]
ORIGINALS = GAME_DIR / "art-source" / "brasa"
PUBLIC_ART = GAME_DIR / "public" / "art" / "brasa"
CEL_WIDTH, CEL_HEIGHT = 420, 336
HIP_X, FLOOR_Y = 207, 305
WORLD_SCALE = 0.8
ATLAS_WIDTH = 1024
PADDING = 3


@dataclass
class Cel:
    name: str
    pixels: Image.Image
    x: int
    y: int


def register(name: str, scale: float, anchor_x: float, world_offset: float = 0) -> Cel:
    """Register the original drawing at the hip axis and at its lowest contact pixel."""
    with Image.open(ORIGINALS / f"{name}.png") as source:
        if source.mode != "RGBA":
            raise ValueError(f"{name} must be an RGBA drawing with transparency")
        size = (round(source.width * scale), round(source.height * scale))
        pixels = source.resize(size, Image.Resampling.LANCZOS)

    opaque = pixels.getchannel("A").point(lambda alpha: 255 if alpha > 68 else 0)
    bounds = opaque.getbbox()
    if bounds is None:
        raise ValueError(f"{name} has no visible pixels")

    sole = bounds[3] - 1
    x = round(HIP_X - anchor_x * scale + world_offset / WORLD_SCALE)
    y = FLOOR_Y - sole
    if x < 0 or y < 0 or x + pixels.width > CEL_WIDTH or y + pixels.height > CEL_HEIGHT:
        raise ValueError(f"{name} exceeds its {CEL_WIDTH} × {CEL_HEIGHT} cel at ({x}, {y})")
    return Cel(name, pixels, x, y)


def register_drawings() -> list[Cel]:
    drawings = []
    # The planted foot stays at its world X as the fighter traverses this
    # 80-pixel forward stride. The other sole takes over at the fourth drawing.
    for index, sole_x in enumerate([226, 190, 148, 57, 48.5, 37, 33.5, 29]):
        planted_at = 64 if index <= 2 else 15
        world_offset = planted_at - 80 * index / 8
        drawings.append(register(f"walk-{index}", 0.78, sole_x, world_offset))

    # Guarded steps traverse 42 pixels in the opposite direction.
    for index, sole_x in enumerate([157, 155, 175, 22, 28, 26]):
        planted_at = 28 if index < 3 else -70
        world_offset = planted_at + 42 * index / 6
        drawings.append(register(f"back-{index}", 0.716, sole_x, world_offset))

    for action, hip_positions in [
        ("dash", [150, 149, 185, 140]),
        ("retreat", [114, 142, 163, 125]),
        ("fall", [134, 158, 178, 187]),
    ]:
        for index, hip_x in enumerate(hip_positions):
            drawings.append(register(f"{action}-{index}", 0.70, hip_x))

    for action, hip_x in [("lost", 87), ("kneel", 100), ("salute", 111), ("win", 117)]:
        drawings.append(register(action, 0.675, hip_x))
    return drawings


def bake(destination: Path) -> None:
    drawings = register_drawings()
    frames = {}
    x = y = PADDING
    row_height = 0

    # Stable height ordering preserves the authored order for equally tall cels.
    for cel in sorted(drawings, key=lambda cel: -cel.pixels.height):
        width, height = cel.pixels.size
        if x + width + PADDING > ATLAS_WIDTH:
            x = PADDING
            y += row_height + PADDING
            row_height = 0
        frames[cel.name] = {
            "frame": {"x": x, "y": y, "w": width, "h": height},
            "rotated": False,
            "trimmed": True,
            "spriteSourceSize": {"x": cel.x, "y": cel.y, "w": width, "h": height},
            "sourceSize": {"w": CEL_WIDTH, "h": CEL_HEIGHT},
        }
        x += width + PADDING
        row_height = max(row_height, height)

    atlas_height = y + row_height + PADDING
    atlas = Image.new("RGBA", (ATLAS_WIDTH, atlas_height))
    for cel in drawings:
        rectangle = frames[cel.name]["frame"]
        atlas.paste(cel.pixels, (rectangle["x"], rectangle["y"]))

    destination.mkdir(parents=True, exist_ok=True)
    atlas.save(destination / "footwork.webp", "WEBP", quality=91, method=6, exact=True)
    metadata = {
        "image": "footwork.webp",
        "size": {"w": ATLAS_WIDTH, "h": atlas_height},
        "scale": "1",
    }
    descriptor = json.dumps({"frames": frames, "meta": metadata}, separators=(",", ":"))
    (destination / "footwork.json").write_text(descriptor + "\n", encoding="utf-8")
    print(f"{len(drawings)} drawings packed into {ATLAS_WIDTH} × {atlas_height} at {destination}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=PUBLIC_ART, help="directory for WebP and JSON")
    bake(parser.parse_args().output)
