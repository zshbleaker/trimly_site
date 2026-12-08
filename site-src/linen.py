#!/usr/bin/env python3
"""Generate the site's linen background tiles.

A direct port of the app's `LinenTile` (Trimly/Views/Shell/EditorStageBackground.swift):
the same seed, the same warp / weft strand noise, slubs and wobble, normalised so
`amplitude` is the weave's RMS spread in 8-bit levels. The app draws the 384 px tile at
scale 2, so the page shows it at 192 CSS px (`background-size: 192px`).

    python3 site-src/linen.py      # writes next/img/linen-{silver,charcoal}.webp

Needs numpy and Pillow.
"""

from pathlib import Path

import numpy as np
from PIL import Image

SIDE = 384
OUT = Path(__file__).resolve().parent.parent / "next" / "img"

# name: (red, green, blue, amplitude) — the app's `silver` and `charcoal` tiles.
TILES = {
    "linen-silver": (226, 228, 231, 3.2),
    "linen-charcoal": (56, 58, 66, 5.2),
}


class Sampler:
    """The Swift LCG: seed = 1664525 * seed + 1013904223, sample = (seed >> 24) / 127.5 - 1."""

    def __init__(self) -> None:
        self.seed = 0x4C494E45

    def __call__(self) -> float:
        self.seed = (1_664_525 * self.seed + 1_013_904_223) & 0xFFFFFFFF
        return (self.seed >> 24) / 127.5 - 1


def noise(cell_w: int, cell_h: int, sample: Sampler) -> np.ndarray:
    """Bilinear value noise on a wrapped grid, evaluated for every pixel of the tile."""
    cols, rows = SIDE // cell_w, SIDE // cell_h
    grid = np.array([sample() for _ in range(cols * rows)], dtype=np.float64).reshape(rows, cols)
    x = np.arange(SIDE)
    y = np.arange(SIDE)
    left = x // cell_w
    right = (left + 1) % cols
    top = y // cell_h
    bottom = (top + 1) % rows
    dx = (x % cell_w) / cell_w
    dy = ((y % cell_h) / cell_h)[:, None]
    upper = grid[top][:, left] * (1 - dx) + grid[top][:, right] * dx
    lower = grid[bottom][:, left] * (1 - dx) + grid[bottom][:, right] * dx
    return upper * (1 - dy) + lower * dy


def tone_map() -> np.ndarray:
    sample = Sampler()
    # Same construction order as the Swift so the LCG hands out the same samples.
    warp = [(noise(1, 48, sample), 1.40), (noise(1, 24, sample), 0.70),
            (noise(1, 6, sample), 0.35), (noise(2, 32, sample), 0.45)]
    weft = [(noise(48, 1, sample), 1.10), (noise(24, 1, sample), 0.60),
            (noise(6, 1, sample), 0.30), (noise(32, 2, sample), 0.40)]
    micro_warp = noise(1, 3, sample)
    micro_weft = noise(3, 1, sample)
    warp_slubs = noise(3, 96, sample)
    weft_slubs = noise(96, 3, sample)
    wobble_x = noise(24, 24, sample)
    wobble_y = noise(24, 24, sample)

    def slub(v: np.ndarray) -> np.ndarray:
        t = 0.45
        return np.where(v > t, (v - t) * 3, np.where(v < -t, (v + t) * 3, 0.0))

    ys, xs = np.mgrid[0:SIDE, 0:SIDE]
    # Swift's `.rounded()` rounds half away from zero.
    def round_away(v: np.ndarray) -> np.ndarray:
        return (np.sign(v) * np.floor(np.abs(v) + 0.5)).astype(int)

    wx = (xs + round_away(1.2 * wobble_x) + SIDE) % SIDE
    wy = (ys + round_away(1.2 * wobble_y) + SIDE) % SIDE

    warp_tone = slub(warp_slubs[ys, wx]) + 0.22 * micro_warp[ys, wx]
    for field, weight in warp:
        warp_tone = warp_tone + weight * field[ys, wx]
    weft_tone = slub(weft_slubs[wy, xs]) + 0.22 * micro_weft[wy, xs]
    for field, weight in weft:
        weft_tone = weft_tone + weight * field[wy, xs]
    return warp_tone + weft_tone + 0.15 * warp_tone * weft_tone


def main() -> None:
    tones = tone_map()
    mean = tones.mean()
    spread = max(tones.std(), 1e-4)
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (r, g, b, amplitude) in TILES.items():
        offset = np.round((tones - mean) * (amplitude / spread))
        rgb = np.stack([np.clip(c + offset, 0, 255) for c in (r, g, b)], axis=-1).astype(np.uint8)
        path = OUT / f"{name}.webp"
        Image.fromarray(rgb).save(path, "WEBP", quality=94, method=6)
        print(f"{path.name}: {path.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
