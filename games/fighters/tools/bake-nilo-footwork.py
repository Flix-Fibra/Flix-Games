"""Bake Nilo's advance and guarded retreat from his approved stance artwork.

Run with Python, NumPy and Pillow. The game ships only the finished WebP.
Optionally pass --preview FILE to save a contact sheet for visual review.
"""
import argparse
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


ART = Path(__file__).resolve().parents[1] / "public/art/nilo"
CELL_WIDTH, CELL_HEIGHT = 304, 272
SOURCE_WIDTH, SOURCE_HEIGHT = 378, 315
CROP_TOP = 34
GAIT_FRAMES = 24
ART_SCALE = 0.83
MESH_X = [0, 27, 45, 60, 80, 103, 127, 136, 145, 154, 165, 180, 200, 220, 241, 260, 280, 305]
MESH_Y = [35, 51, 71, 94, 113, 135, 156, 175, 185, 198, 210, 222, 237, 252, 269, 280, 287, 296, 303, 307]
SOURCE_X, SOURCE_Y = np.meshgrid(MESH_X, MESH_Y)
# Coordinates on stance.webp, rear then lead leg, from hip through knee to ankle.
LEGS = {
    "advance": [((123, 178), (101, 235), (67, 278)), ((148, 177), (204, 216), (209, 275))],
    "retreat": [((118, 176), (94, 230), (66, 277)), ((148, 179), (208, 215), (212, 275))],
}

# Rear and lead foot offsets, hip transfer, shoulder lean. Held contact at each end
# makes the two short dash animations read as distinct pushes and catches.
DASH_POSES = {
    "advance": [
        ((0, 0), (0, 0), (-2, 5), -3), ((-4, 0), (-5, -8), (-5, 15), -5),
        ((-13, 0), (5, -14), (3, 14), 13), ((-23, -5), (16, -13), (12, 8), 25),
        ((-25, -12), (22, -7), (14, 6), 25), ((-15, -10), (15, 0), (8, 12), 9),
        ((0, -3), (9, 0), (3, 13), -4), ((0, 0), (2, 0), (0, 4), -1),
    ],
    "retreat": [
        ((0, 0), (0, 0), (1, 4), 2), ((-3, -6), (3, 0), (5, 12), 6),
        ((-9, -13), (11, 0), (-4, 11), -12), ((-21, -8), (18, -2), (-10, 5), -20),
        ((-23, -3), (19, -11), (-14, 4), -22), ((-14, 0), (10, -10), (-9, 12), -10),
        ((-5, 0), (4, -5), (-3, 12), 4), ((-2, 0), (0, 0), (-1, 3), 2),
    ],
}


def smooth(value):
    value = np.clip(value, 0, 1)
    return value * value * (3 - 2 * value)


def foot_path(phase, stride, lift):
    phase %= 1
    if phase < 0.5:
        # Ground contact cancels the root's travel exactly.
        return np.array([stride * (0.25 - phase), 0])
    swing = 2 * phase - 1
    horizontal = -0.25 + 0.5 * swing - math.sin(math.tau * swing) / math.tau
    return np.array([stride * horizontal, -lift * math.sin(math.pi * swing) ** 2])


def knee_offset(leg, hip_offset, ankle_offset):
    hip, knee, ankle = map(np.array, leg)
    thigh, shin = np.linalg.norm(knee - hip), np.linalg.norm(knee - ankle)
    pelvis = hip + hip_offset
    reach = ankle + ankle_offset - pelvis
    distance = np.linalg.norm(reach)
    unit = reach / distance
    length_adjust = max(1, distance / (thigh + shin - 0.2))
    thigh *= length_adjust
    shin *= length_adjust
    along = (thigh**2 - shin**2 + distance**2) / (2 * distance)
    perpendicular = np.array([-unit[1], unit[0]])
    bend_direction = np.sign(np.dot(knee - hip, [hip[1] - ankle[1], ankle[0] - hip[0]]))
    bend = bend_direction * math.sqrt(max(0, thigh**2 - along**2))
    return pelvis + unit * along + perpendicular * bend - knee


def triangle_map(triangle, destination_x, destination_y, map_x, map_y):
    a, b, c = triangle
    ax, bx, cx = [destination_x[index] for index in triangle]
    ay, by, cy = [destination_y[index] for index in triangle]
    left = max(0, math.floor(min(ax, bx, cx)))
    right = min(CELL_WIDTH, math.ceil(max(ax, bx, cx)) + 1)
    top = max(0, math.floor(min(ay, by, cy)))
    bottom = min(CELL_HEIGHT, math.ceil(max(ay, by, cy)) + 1)
    determinant = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if left >= right or top >= bottom or abs(determinant) < 0.0001:
        return
    y, x = np.mgrid[top:bottom, left:right]
    px, py = x - ax, y - ay
    wb = (px * (cy - ay) - py * (cx - ax)) / determinant
    wc = ((bx - ax) * py - (by - ay) * px) / determinant
    inside = (wb >= -1e-6) & (wc >= -1e-6) & (wb + wc <= 1 + 1e-6)
    for output, source in ((map_x, SOURCE_X), (map_y, SOURCE_Y)):
        interpolated = source[a] + wb * (source[b] - source[a]) + wc * (source[c] - source[a])
        output[top:bottom, left:right][inside] = interpolated[inside]


def warp(source, horizontal, vertical):
    dest_x, dest_y = SOURCE_X + horizontal, SOURCE_Y + vertical - CROP_TOP
    map_x = np.zeros((CELL_HEIGHT, CELL_WIDTH), np.float32)
    map_y = np.zeros_like(map_x)
    for row in range(len(MESH_Y) - 1):
        for col in range(len(MESH_X) - 1):
            top_left, top_right = (row, col), (row, col + 1)
            bottom_left, bottom_right = (row + 1, col), (row + 1, col + 1)
            triangle_map((top_left, top_right, bottom_right), dest_x, dest_y, map_x, map_y)
            triangle_map((top_left, bottom_right, bottom_left), dest_x, dest_y, map_x, map_y)
    x0 = np.floor(map_x).astype(int)
    y0 = np.floor(map_y).astype(int)
    fx, fy = (map_x - x0)[:, :, None], (map_y - y0)[:, :, None]
    upper = source[y0, x0] * (1 - fx) + source[y0, x0 + 1] * fx
    lower = source[y0 + 1, x0] * (1 - fx) + source[y0 + 1, x0 + 1] * fx
    data = upper * (1 - fy) + lower * fy
    alpha = data[:, :, 3:4]
    rgb = data[:, :, :3] * 255 / np.maximum(1, alpha)
    return Image.fromarray(np.concatenate((rgb, alpha), axis=2).round().clip(0, 255).astype("uint8"))


def draw_pose(sources, phase, gait, amount=1, dash_pose=None):
    guarded = gait == "retreat"
    stride = (84 if guarded else 114) / ART_SCALE
    angle = math.tau * phase
    hip_x = 2.8 * math.sin(angle)
    hip_y = 2.5 - 2.8 * math.cos(2 * angle)
    offsets = (
        foot_path(phase + 0.5, stride, 15 if guarded else 23),
        foot_path(phase, stride, 18 if guarded else 25),
    )
    tilt = 3.4 * math.cos(angle) + (0 if guarded else 1.8)
    if dash_pose is not None:
        rear, front, (hip_x, hip_y), tilt = dash_pose
        offsets = (np.array(rear), np.array(front))
    limbs = []
    for foot, leg in zip(offsets, LEGS[gait]):
        hip, knee, ankle = leg
        bend_x, bend_y = knee_offset(leg, [hip_x, hip_y], foot)
        rows = [35, 65, 103, 145, hip[1], knee[1], ankle[1], 306]
        horizontal = [hip_x + tilt, hip_x + tilt, hip_x + tilt * .7, hip_x + tilt * .25,
                      hip_x, bend_x, foot[0], foot[0]]
        vertical = [hip_y * .55, hip_y * .55, hip_y * .75, hip_y, hip_y, bend_y, foot[1], foot[1]]
        limbs.append((np.interp(SOURCE_Y, rows, horizontal), np.interp(SOURCE_Y, rows, vertical)))

    mix = smooth((SOURCE_X - (132 + .06 * (SOURCE_Y - 198))) / 25)
    upper_x = limbs[0][0] * (1 - mix) + limbs[1][0] * mix
    upper_y = limbs[0][1] * (1 - mix) + limbs[1][1] * mix
    glove = smooth((SOURCE_X - 155) / 34) * (1 - smooth(np.abs(SOURCE_Y - (114 if guarded else 145)) / 52))
    glove_x, glove_y = glove * math.sin(angle) * 3.8, glove * math.cos(angle) * 2.8
    # Legs can overlap while passing. Above the crotch both pieces share the same mesh.
    separate_legs = smooth((SOURCE_Y - 195) / 28)
    pieces = []
    for source, (leg_x, leg_y) in zip(sources, limbs):
        dx = upper_x * (1 - separate_legs) + leg_x * separate_legs + glove_x
        dy = upper_y * (1 - separate_legs) + leg_y * separate_legs + glove_y
        pieces.append(warp(source, dx * amount, dy * amount))
    return Image.alpha_composite(*pieces)


def read_stance(sheet, frame):
    columns = sheet.width // SOURCE_WIDTH
    x, y = (frame % columns) * SOURCE_WIDTH, (frame // columns) * SOURCE_HEIGHT
    source = np.asarray(sheet.crop((x, y, x + SOURCE_WIDTH, y + SOURCE_HEIGHT))).astype("float32")
    source[:, :, :3] *= source[:, :, 3:4] / 255
    y, x = np.mgrid[:SOURCE_HEIGHT, :SOURCE_WIDTH]
    rear_layer = (y < 195) | (x < 144 + .04 * (y - 198))
    return source * rear_layer[:, :, None], source * (~rear_layer)[:, :, None]


def save_preview(frames, path):
    preview = Image.new("RGB", (8 * 173, 6 * 182), "#999f93")
    draw = ImageDraw.Draw(preview)
    samples = [list(range(start, start + 12, 2)) for start in (0, 12, 32, 44)]
    samples.extend([range(64, 72), range(72, 80)])
    for row, indices in enumerate(samples):
        for col, index in enumerate(indices):
            frame = frames[index].copy()
            frame.thumbnail((169, 162))
            preview.paste(frame, (173 * col, row * 182), frame)
            draw.text((173 * col + 8, 182 * row + 163), str(index), fill="white")
    preview.save(path, quality=90)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--preview", type=Path)
    args = parser.parse_args()
    sheet = Image.open(ART / "stance.webp").convert("RGBA")
    frames = []
    for gait, source_index in (("advance", 0), ("retreat", 5)):
        sources = read_stance(sheet, source_index)
        frames.extend(draw_pose(sources, i / GAIT_FRAMES, gait) for i in range(GAIT_FRAMES))
        # At these quarter phases the feet are over their original horizontal positions.
        for phase in (.25, .75):
            frames.extend(draw_pose(sources, phase, gait, amount) for amount in (.75, .5, .25, 0))
    for gait, source_index in (("advance", 0), ("retreat", 5)):
        sources = read_stance(sheet, source_index)
        frames.extend(draw_pose(sources, i / 8, gait, dash_pose=pose)
                      for i, pose in enumerate(DASH_POSES[gait]))
    atlas = Image.new("RGBA", (8 * CELL_WIDTH, 10 * CELL_HEIGHT))
    for index, cell in enumerate(frames):
        atlas.paste(cell, ((index % 8) * CELL_WIDTH, (index // 8) * CELL_HEIGHT))
    atlas.save(ART / "footwork.webp", quality=88, method=6)
    if args.preview:
        save_preview(frames, args.preview)


if __name__ == "__main__":
    main()
