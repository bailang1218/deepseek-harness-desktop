"""Generate the text-free DeepSeek Harness artwork used by the WiX installer."""

from __future__ import annotations

from pathlib import Path
from struct import unpack_from

from PIL import Image, ImageDraw, ImageFilter


ROOT = Path(__file__).resolve().parent
SCALE = 4

PRIMARY = (40, 103, 240)  # #2867F0
ELECTRIC = (59, 130, 246)  # #3B82F6
BLUE_INDIGO = (89, 101, 242)  # #5965F2
DEEP_INDIGO = (57, 73, 198)  # #3949C6
ICE = (244, 247, 255)  # #F4F7FF
WHITE = (255, 255, 255)


def blend(left: tuple[int, int, int], right: tuple[int, int, int], amount: float):
    return tuple(round(a + (b - a) * amount) for a, b in zip(left, right))


def vertical_gradient(size: tuple[int, int], top, bottom) -> Image.Image:
    width, height = size
    image = Image.new("RGB", size)
    pixels = image.load()
    for y in range(height):
        color = blend(top, bottom, y / max(height - 1, 1))
        for x in range(width):
            pixels[x, y] = color
    return image


def radial_glow(
    canvas: Image.Image,
    center: tuple[int, int],
    radius: int,
    color: tuple[int, int, int],
    opacity: int,
) -> None:
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    cx, cy = center
    draw.ellipse(
        (cx - radius // 3, cy - radius // 3, cx + radius // 3, cy + radius // 3),
        fill=(*color, opacity),
    )
    layer = layer.filter(ImageFilter.GaussianBlur(radius // 2))
    canvas.alpha_composite(layer)


def build_banner() -> Image.Image:
    width, height = 493 * SCALE, 58 * SCALE
    base = Image.new("RGBA", (width, height), (*WHITE, 255))

    # Keep the native WiX heading area quiet and place the brand motion at the right.
    overlay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw.polygon(
        [(350 * SCALE, 0), (493 * SCALE, 0), (493 * SCALE, height), (324 * SCALE, height)],
        fill=(*ICE, 255),
    )
    base.alpha_composite(overlay)
    radial_glow(base, (431 * SCALE, 14 * SCALE), 54 * SCALE, ELECTRIC, 180)
    radial_glow(base, (468 * SCALE, 48 * SCALE), 58 * SCALE, BLUE_INDIGO, 155)

    marks = Image.new("RGBA", base.size, (0, 0, 0, 0))
    mark_draw = ImageDraw.Draw(marks)
    mark_draw.rounded_rectangle(
        (420 * SCALE, 10 * SCALE, 462 * SCALE, 52 * SCALE),
        radius=13 * SCALE,
        outline=(*PRIMARY, 230),
        width=2 * SCALE,
    )
    mark_draw.arc(
        (429 * SCALE, 18 * SCALE, 453 * SCALE, 43 * SCALE),
        205,
        520,
        fill=(*DEEP_INDIGO, 235),
        width=3 * SCALE,
    )
    base.alpha_composite(marks)
    return base.convert("RGB").resize((493, 58), Image.Resampling.LANCZOS)


def build_dialog() -> Image.Image:
    width, height = 493 * SCALE, 312 * SCALE
    base = Image.new("RGBA", (width, height), (*WHITE, 255))

    # WiX draws welcome/completion copy on the right; all high-contrast artwork stays left.
    panel = vertical_gradient((154 * SCALE, height), PRIMARY, DEEP_INDIGO).convert("RGBA")
    base.alpha_composite(panel, (0, 0))

    fade = Image.new("RGBA", base.size, (0, 0, 0, 0))
    fade_draw = ImageDraw.Draw(fade)
    for x in range(154 * SCALE, 220 * SCALE):
        amount = (x - 154 * SCALE) / (66 * SCALE)
        color = blend(ICE, WHITE, amount)
        fade_draw.line((x, 0, x, height), fill=(*color, 255))
    fade_draw.rectangle((220 * SCALE, 0, width, height), fill=(*WHITE, 255))
    base.alpha_composite(fade)

    radial_glow(base, (57 * SCALE, 64 * SCALE), 88 * SCALE, ELECTRIC, 230)
    radial_glow(base, (123 * SCALE, 246 * SCALE), 115 * SCALE, BLUE_INDIGO, 205)

    # Text-free, scalable brand motif: orbit, core and a forward-moving light trail.
    motif = Image.new("RGBA", base.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(motif)
    draw.rounded_rectangle(
        (38 * SCALE, 105 * SCALE, 116 * SCALE, 183 * SCALE),
        radius=25 * SCALE,
        fill=(255, 255, 255, 28),
        outline=(255, 255, 255, 210),
        width=2 * SCALE,
    )
    draw.ellipse(
        (56 * SCALE, 123 * SCALE, 98 * SCALE, 165 * SCALE),
        outline=(255, 255, 255, 235),
        width=4 * SCALE,
    )
    draw.arc(
        (64 * SCALE, 131 * SCALE, 90 * SCALE, 157 * SCALE),
        205,
        520,
        fill=(255, 255, 255, 245),
        width=4 * SCALE,
    )
    draw.line(
        (26 * SCALE, 211 * SCALE, 119 * SCALE, 211 * SCALE),
        fill=(255, 255, 255, 150),
        width=2 * SCALE,
    )
    draw.line(
        (48 * SCALE, 222 * SCALE, 132 * SCALE, 222 * SCALE),
        fill=(255, 255, 255, 90),
        width=2 * SCALE,
    )
    base.alpha_composite(motif)
    return base.convert("RGB").resize((493, 312), Image.Resampling.LANCZOS)


def save_and_validate(image: Image.Image, path: Path, expected_size: tuple[int, int]) -> None:
    image.save(path, format="BMP")
    with path.open("rb") as stream:
        header = stream.read(54)
    if header[:2] != b"BM":
        raise ValueError(f"{path.name} is not a BMP")
    width, height = unpack_from("<ii", header, 18)
    bits_per_pixel = unpack_from("<H", header, 28)[0]
    if (width, abs(height)) != expected_size or bits_per_pixel != 24:
        raise ValueError(
            f"{path.name}: expected {expected_size} at 24-bit, got "
            f"{(width, abs(height))} at {bits_per_pixel}-bit"
        )


if __name__ == "__main__":
    save_and_validate(build_banner(), ROOT / "banner.bmp", (493, 58))
    save_and_validate(build_dialog(), ROOT / "dialog.bmp", (493, 312))
    print("Generated 24-bit WiX artwork: banner.bmp (493x58), dialog.bmp (493x312)")
