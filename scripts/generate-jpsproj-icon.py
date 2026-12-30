"""Gera o icone exclusivo de documento para arquivos de projeto `.jpsproj`.

Saida:
  src-tauri/icons/jpsproj.ico      (16, 20, 24, 32, 40, 48, 64, 128, 256)
  src-tauri/icons/jpsproj-256.png  (pre-visualizacao)
  public/jpsproj-file.png          (usado em dialogos do app)

Requer Pillow e numpy:
  python scripts/generate-jpsproj-icon.py
"""

from __future__ import annotations

import io
import math
import struct
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ICON_SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256]

MASTER = 2048
UNIT = MASTER / 1024.0

# Paleta (azuis do JPS EARTH 3D sobre papel branco).
OUTLINE = (29, 78, 216, 255)       # #1D4ED8
PAPER_TOP = (255, 255, 255, 255)   # #FFFFFF
PAPER_BOTTOM = (226, 235, 248, 255)  # #E2EBF8
FOLD_TOP = (219, 234, 254, 255)    # #DBEAFE
FOLD_BOTTOM = (147, 197, 253, 255)  # #93C5FD
GLOBE_TOP = (56, 130, 246, 255)    # #3882F6
GLOBE_BOTTOM = (29, 78, 216, 255)  # #1D4ED8
GRID = (219, 234, 254, 235)        # #DBEAFE
BAR_1 = (96, 165, 250, 255)        # #60A5FA
BAR_2 = (147, 197, 253, 255)       # #93C5FD


def sc(value: float) -> float:
    return value * UNIT


def doc_path(
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    radius: float,
    fold: float,
    stroke: float = 0.0,
    steps: int = 24,
) -> list[tuple[float, float]]:
    """Contorno do documento com canto superior direito cortado (dobra).

    Com `stroke > 0`, retorna o contorno interno deslocado de `stroke` para
    dentro (usado para preencher o papel deixando a borda azul visivel).
    """
    if stroke <= 0:
        r = radius
        cut_top_x = x1 - fold
        cut_right_y = y0 + fold
        x0i, y0i, x1i, y1i = x0, y0, x1, y1
    else:
        r = max(radius - stroke * 0.92, 6.0)
        diag_shift = stroke * (math.sqrt(2.0) - 1.0)
        x0i, y0i, x1i, y1i = x0 + stroke, y0 + stroke, x1 - stroke, y1 - stroke
        cut_top_x = (x1 - fold) - diag_shift
        cut_right_y = (y0 + fold) + diag_shift

    pts: list[tuple[float, float]] = []
    pts.append((x0i + r, y0i))
    pts.append((cut_top_x, y0i))
    pts.append((x1i, cut_right_y))
    pts.append((x1i, y1i - r))
    # Canto inferior direito: 0 -> 90 graus
    for i in range(1, steps + 1):
        a = math.radians(90.0 * i / steps)
        pts.append((x1i - r + r * math.cos(a), y1i - r + r * math.sin(a)))
    pts.append((x0i + r, y1i))
    # Canto inferior esquerdo: 90 -> 180 graus
    for i in range(1, steps + 1):
        a = math.radians(90.0 + 90.0 * i / steps)
        pts.append((x0i + r + r * math.cos(a), y1i - r + r * math.sin(a)))
    pts.append((x0i, y0i + r))
    # Canto superior esquerdo: 180 -> 270 graus
    for i in range(1, steps + 1):
        a = math.radians(180.0 + 90.0 * i / steps)
        pts.append((x0i + r + r * math.cos(a), y0i + r + r * math.sin(a)))
    return pts


def vertical_gradient(size: int, top: tuple[int, int, int, int], bottom: tuple[int, int, int, int]) -> Image.Image:
    """Gradiente vertical RGBA do topo (`top`) para a base (`bottom`)."""
    grad = Image.linear_gradient("L").resize((size, size))
    top_img = Image.new("RGBA", (size, size), top)
    bottom_img = Image.new("RGBA", (size, size), bottom)
    # linear_gradient: 0 no topo, 255 na base -> mistura top/bottom.
    result = Image.composite(top_img, bottom_img, grad)
    result.putalpha(255)
    return result


def build_master() -> Image.Image:
    canvas = Image.new("RGBA", (MASTER, MASTER), (0, 0, 0, 0))

    # Coordenadas-base (1024) -> master (2048).
    x0, y0, x1, y1 = sc(206), sc(72), sc(818), sc(906)
    radius = sc(84)
    fold = sc(244)
    stroke = sc(42)

    # 1) Silhueta externa azul (borda do documento).
    outer = doc_path(x0, y0, x1, y1, radius, fold)
    ImageDraw.Draw(canvas).polygon(outer, fill=OUTLINE)

    # 2) Miolo do papel com gradiente claro, deixando a borda visivel.
    inner = doc_path(x0, y0, x1, y1, radius, fold, stroke=stroke)
    inner_mask = Image.new("L", (MASTER, MASTER), 0)
    ImageDraw.Draw(inner_mask).polygon(inner, fill=255)
    paper = vertical_gradient(MASTER, PAPER_TOP, PAPER_BOTTOM)
    canvas.paste(paper, (0, 0), inner_mask)

    # 3) Dobra do canto superior direito (aba triangular apoiada na borda interna).
    inset = stroke * (math.sqrt(2.0) - 1.0)
    a = (x1 - fold - inset, y0 + stroke)
    b = (x1 - stroke, y0 + fold + inset)
    c = (a[0], b[1])
    fold_mask = Image.new("L", (MASTER, MASTER), 0)
    ImageDraw.Draw(fold_mask).polygon([a, b, c], fill=255)
    fold_grad = vertical_gradient(MASTER, FOLD_TOP, FOLD_BOTTOM)
    canvas.paste(fold_grad, (0, 0), fold_mask)
    fold_outline = ImageDraw.Draw(canvas)
    fold_outline.line([a, b, c, a], fill=OUTLINE, width=int(stroke * 0.58), joint="curve")
    # Reforca a aresta da dobra (A-B) junto a borda principal.
    fold_outline.line([a, b], fill=OUTLINE, width=int(stroke * 0.72), joint="curve")

    # 4) Globo/mapamundi simplificado dentro do documento.
    cx, cy, r = sc(512), sc(496), sc(176)
    globe_mask = Image.new("L", (MASTER, MASTER), 0)
    ImageDraw.Draw(globe_mask).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    globe = vertical_gradient(MASTER, GLOBE_TOP, GLOBE_BOTTOM)
    canvas.paste(globe, (0, 0), globe_mask)

    grid_w = int(sc(13))
    grid = Image.new("RGBA", (MASTER, MASTER), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(grid)
    # Equador.
    gdraw.line([(cx - r, cy), (cx + r, cy)], fill=GRID, width=grid_w)
    # Meridiano central (elipse vertical).
    gdraw.ellipse(
        (cx - r * 0.44, cy - r, cx + r * 0.44, cy + r),
        outline=GRID,
        width=grid_w,
    )
    # Paralelos (elipses horizontais).
    gdraw.ellipse(
        (cx - r, cy - r * 0.46, cx + r, cy + r * 0.46),
        outline=GRID,
        width=grid_w,
    )
    # Borda interna iluminada.
    gdraw.ellipse(
        (cx - r + grid_w * 0.5, cy - r + grid_w * 0.5, cx + r - grid_w * 0.5, cy + r - grid_w * 0.5),
        outline=(191, 219, 254, 220),
        width=max(int(grid_w * 0.9), 1),
    )
    grid.putalpha(Image.composite(grid.getchannel("A"), Image.new("L", (MASTER, MASTER), 0), globe_mask))
    canvas.alpha_composite(grid)

    # 5) Linhas de conteudo do documento.
    draw = ImageDraw.Draw(canvas)
    bar_h = sc(28)
    # Linha 1 (mais longa).
    draw.rounded_rectangle(
        (sc(324), sc(736), sc(700), sc(736) + bar_h),
        radius=bar_h / 2,
        fill=BAR_1,
    )
    # Linha 2 (mais curta).
    draw.rounded_rectangle(
        (sc(324), sc(792), sc(588), sc(792) + bar_h),
        radius=bar_h / 2,
        fill=BAR_2,
    )

    return canvas


def render_frame(master: Image.Image, size: int) -> Image.Image:
    """Reduz o master para `size`, com leve realce de contraste em tamanhos pequenos."""
    frame = master.resize((size, size), Image.Resampling.LANCZOS)
    if size <= 24:
        # Em tamanhos minusculos, um pouco mais de contraste na borda ajuda a leitura.
        r, g, b, a = frame.split()
        a = a.point(lambda v: 0 if v < 40 else (255 if v > 190 else int(v * 1.25)))
        frame = Image.merge("RGBA", (r, g, b, a))
    return frame


def encode_dib(frame: Image.Image) -> bytes:
    """Codifica um quadro 32bpp como BMP/DIB (XOR + mascara AND), compativel com GDI classico."""
    img = frame.convert("RGBA")
    w, h = img.size
    px = img.load()
    header = struct.pack(
        "<IiiHHIIiiII",
        40,        # biSize
        w,         # biWidth
        h * 2,     # biHeight (XOR + AND)
        1,         # biPlanes
        32,        # biBitCount
        0,         # biCompression (BI_RGB)
        w * h * 4, # biSizeImage
        0, 0, 0, 0,
    )
    xor = bytearray()
    mask_row_bytes = ((w + 31) // 32) * 4
    mask = bytearray()
    for y in range(h - 1, -1, -1):  # de baixo para cima
        row_mask = bytearray(mask_row_bytes)
        for x in range(w):
            r, g, b, a = px[x, y]
            xor += bytes((b, g, r, a))
            if a == 0:
                row_mask[x // 8] |= 0x80 >> (x % 8)
        mask += row_mask
    return header + bytes(xor) + bytes(mask)


def write_ico(frames: list[tuple[int, Image.Image]], dest: Path) -> None:
    """Monta um .ico com DIB 32bpp ate 128px e PNG em 256px (layout padrao do Windows)."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    entries = []
    blobs: list[bytes] = []
    for size, frame in frames:
        if size >= 256:
            buf = io.BytesIO()
            frame.save(buf, format="PNG", optimize=True)
            data = buf.getvalue()
            w = h = 0
        else:
            data = encode_dib(frame)
            w = h = size
        entries.append((w, h, len(data)))
        blobs.append(data)

    header = struct.pack("<HHH", 0, 1, len(frames))
    offset = 6 + 16 * len(frames)
    dir_entries = bytearray()
    for (w, h, length) in entries:
        dir_entries += struct.pack("<BBBBHHII", w, h, 0, 0, 1, 32, length, offset)
        offset += length
    dest.write_bytes(header + bytes(dir_entries) + b"".join(blobs))


def main() -> None:
    master = build_master()

    frames: list[tuple[int, Image.Image]] = [
        (size, render_frame(master, size)) for size in ICON_SIZES
    ]

    ico_path = ROOT / "src-tauri" / "icons" / "jpsproj.ico"
    write_ico(frames, ico_path)

    preview_256 = frames[-1][1]
    preview_256.save(ROOT / "src-tauri" / "icons" / "jpsproj-256.png", optimize=True)
    preview_256.save(ROOT / "public" / "jpsproj-file.png", optimize=True)

    print(f"Icone gerado: {ico_path} ({ico_path.stat().st_size} bytes, {len(frames)} tamanhos)")


if __name__ == "__main__":
    main()
