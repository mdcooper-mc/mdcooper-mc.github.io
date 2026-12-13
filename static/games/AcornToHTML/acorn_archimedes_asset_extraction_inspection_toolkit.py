#!/usr/bin/env python3
"""
archimedes_asset_toolkit.py
Companion utility to reconstruct_and_triage.py providing:
  1. BBC BASIC V (&FFB) detokeniser
  2. RISC OS Sprite (&FF9) to PNG extractor (4bpp/8bpp + masks + embedded/default palettes)
  3. Raw binary (&FFD) stride/BPP visualiser for cracking unknown graphic blobs

Requires Pillow for PNG export: pip install pillow
"""

import argparse
import struct
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    Image = None

# Default 16-colour RISC OS desktop palette (RGB tuples)
DEFAULT_PAL16 = [
    (255, 255, 255), (221, 221, 221), (187, 187, 187), (153, 153, 153),
    (119, 119, 119), (85, 85, 85), (51, 51, 51), (0, 0, 0),
    (0, 68, 153), (238, 238, 0), (0, 204, 0), (221, 0, 0),
    (238, 238, 187), (85, 136, 0), (255, 187, 0), (0, 187, 255),
]

DEFAULT_MODE13_VIDC16 = [
    0x000, 0x111, 0x222, 0x333, 0x004, 0x115, 0x226, 0x337,
    0x400, 0x511, 0x622, 0x733, 0x404, 0x515, 0x626, 0x737,
]

# Core BBC BASIC V single-byte tokens (&7F..&FF)
BASIC_TOKENS = {
    0x7F: "OTHERWISE", 0x80: "AND", 0x81: "DIV", 0x82: "EOR", 0x83: "MOD",
    0x84: "OR", 0x85: "ERROR", 0x86: "LINE", 0x87: "OFF", 0x88: "STEP",
    0x89: "SPC", 0x8A: "TAB(", 0x8B: "ELSE", 0x8C: "THEN", 0x8E: "OPENIN",
    0x8F: "PTR", 0x90: "PAGE", 0x91: "TIME", 0x92: "LOMEM", 0x93: "HIMEM",
    0x94: "ABS", 0x95: "ACS", 0x96: "ADVAL", 0x97: "ASC", 0x98: "ASN",
    0x99: "ATN", 0x9A: "BGET", 0x9B: "COS", 0x9C: "COUNT", 0x9D: "DEG",
    0x9E: "ERL", 0x9F: "ERR", 0xA0: "EVAL", 0xA1: "EXP", 0xA2: "EXT",
    0xA3: "FALSE", 0xA4: "FN", 0xA5: "GET", 0xA6: "INKEY", 0xA7: "INSTR(",
    0xA8: "INT", 0xA9: "LEN", 0xAA: "LN", 0xAB: "LOG", 0xAC: "NOT",
    0xAD: "OPENUP", 0xAE: "OPENOUT", 0xAF: "PI", 0xB0: "POINT(", 0xB1: "POS",
    0xB2: "RAD", 0xB3: "RND", 0xB4: "SGN", 0xB5: "SIN", 0xB6: "SQR",
    0xB7: "TAN", 0xB8: "TO", 0xB9: "TRUE", 0xBA: "USR", 0xBB: "VAL",
    0xBC: "VPOS", 0xBD: "CHR$", 0xBE: "GET$", 0xBF: "INKEY$", 0xC0: "LEFT$(",
    0xC1: "MID$(", 0xC2: "RIGHT$(", 0xC3: "STR$", 0xC4: "STRING$(", 0xC5: "EOF",
    0xC9: "WHEN", 0xCA: "OF", 0xCB: "ENDCASE", 0xCC: "ELSE", 0xCD: "ENDIF",
    0xCE: "ENDWHILE", 0xCF: "PTR", 0xD0: "PAGE", 0xD1: "TIME", 0xD2: "LOMEM",
    0xD3: "HIMEM", 0xD4: "SOUND", 0xD5: "BPUT", 0xD6: "CALL", 0xD7: "CHAIN",
    0xD8: "CLEAR", 0xD9: "CLOSE", 0xDA: "CLG", 0xDB: "CLS", 0xDC: "DATA",
    0xDD: "DEF", 0xDE: "DIM", 0xDF: "DRAW", 0xE0: "END", 0xE1: "ENDPROC",
    0xE2: "ENVELOPE", 0xE3: "FOR", 0xE4: "GOSUB", 0xE5: "GOTO", 0xE6: "GCOL",
    0xE7: "IF", 0xE8: "INPUT", 0xE9: "LET", 0xEA: "LOCAL", 0xEB: "MODE",
    0xEC: "MOVE", 0xED: "NEXT", 0xEE: "ON", 0xEF: "VDU", 0xF0: "PLOT",
    0xF1: "PRINT", 0xF2: "PROC", 0xF3: "READ", 0xF4: "REM", 0xF5: "REPEAT",
    0xF6: "REPORT", 0xF7: "RESTORE", 0xF8: "RETURN", 0xF9: "RUN", 0xFA: "STOP",
    0xFB: "COLOUR", 0xFC: "TRACE", 0xFD: "UNTIL", 0xFE: "WIDTH", 0xFF: "OSCLI",
}
EXT_C6 = {0x8E: "SUM", 0x8F: "BEAT"}
EXT_C7 = {
    0x8E: "APPEND", 0x8F: "AUTO", 0x90: "CRUNCH", 0x91: "DELETE", 0x92: "EDIT",
    0x93: "HELP", 0x94: "LIST", 0x95: "LOAD", 0x96: "LVAR", 0x97: "NEW",
    0x98: "OLD", 0x99: "RENUMBER", 0x9A: "SAVE", 0x9B: "TEXTLOAD",
    0x9C: "TEXTSAVE", 0x9D: "TWIN", 0x9E: "TWINO", 0x9F: "INSTALL",
}
EXT_C8 = {
    0x8E: "CASE", 0x8F: "CIRCLE", 0x90: "FILL", 0x91: "ORIGIN", 0x92: "PSET",
    0x93: "RECTANGLE", 0x94: "SWAP", 0x95: "WHILE", 0x96: "WAIT", 0x97: "MOUSE",
    0x98: "QUIT", 0x99: "SYS", 0x9A: "INSTALL", 0x9B: "LIBRARY", 0x9C: "TINT",
    0x9D: "ELLIPSE", 0x9E: "BEATS", 0x9F: "TEMPO", 0xA0: "VOICES", 0xA1: "VOICE",
    0xA2: "STEREO", 0xA3: "OVERLAY",
}


def build_mode13_palette() -> list[tuple[int, int, int]]:
    pal = []
    for px in range(256):
        base = DEFAULT_MODE13_VIDC16[px & 0x0F]
        r4 = ((base & 0x0F) & 0x07) | ((px & 0x10) >> 1)
        g4 = (((base >> 4) & 0x0F) & 0x03) | ((px & 0x60) >> 3)
        b4 = (((base >> 8) & 0x0F) & 0x07) | ((px & 0x80) >> 4)
        pal.append((r4 * 17, g4 * 17, b4 * 17))
    return pal


def detokenise_bbc_basic(in_path: Path, out_path: Path) -> None:
    data = in_path.read_bytes()
    pos, lines = 0, []
    while pos < len(data) and data[pos] == 0x0D:
        if pos + 1 >= len(data) or data[pos + 1] == 0xFF:
            break
        line_no = (data[pos + 1] << 8) | data[pos + 2]
        line_len = data[pos + 3]
        body = data[pos + 4 : pos + line_len]
        pos += line_len

        out, i, in_quote, in_rem = [], 0, False, False
        while i < len(body):
            b = body[i]
            if in_rem:
                out.append(chr(b))
            elif b == 0x22:
                in_quote = not in_quote
                out.append('"')
            elif in_quote:
                out.append(chr(b))
            elif b == 0x8D and i + 3 < len(body):
                # 3-byte encoded line number
                b1, b2, b3 = body[i + 1], body[i + 2], body[i + 3]
                target = ((b2 ^ ((b1 << 2) & 0xC0)) | ((b3 ^ ((b1 << 4) & 0xC0)) << 8))
                out.append(str(target))
                i += 3
            elif b in (0xC6, 0xC7, 0xC8) and i + 1 < len(body):
                ext_map = {0xC6: EXT_C6, 0xC7: EXT_C7, 0xC8: EXT_C8}[b]
                out.append(ext_map.get(body[i + 1], f"[{b:02X}{body[i+1]:02X}]"))
                i += 1
            elif b in BASIC_TOKENS:
                tok = BASIC_TOKENS[b]
                out.append(tok)
                if b == 0xF4:
                    in_rem = True
            else:
                out.append(chr(b) if 32 <= b < 127 else f"\\x{b:02x}")
            i += 1
        lines.append(f"{line_no:5d} {''.join(out)}")

    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"[OK] Detokenised {len(lines)} BASIC V line(s) -> {out_path}")


def extract_sprites(in_path: Path, out_dir: Path) -> None:
    if Image is None:
        raise RuntimeError("Pillow is required for sprite export: pip install pillow")
    data = in_path.read_bytes()
    num_sprites, first_off, _ = struct.unpack("<3I", data[:12])
    out_dir.mkdir(parents=True, exist_ok=True)
    pal256 = build_mode13_palette()

    offset = first_off - 4  # File omits the 4-byte area-size word
    for idx in range(num_sprites):
        hdr = struct.unpack("<I12s7I", data[offset : offset + 44])
        next_off, raw_name, w_m1, h_m1, first_bit, last_bit, img_off, mask_off, mode = hdr
        name = raw_name.split(b"\x00", 1)[0].decode("ascii", errors="replace") or f"sprite_{idx}"
        bpp = 8 if mode in (13, 15, 21, 28) else 4
        stride = (w_m1 + 1) * 4
        height = h_m1 + 1
        width = ((w_m1 * 32) + last_bit + 1 - first_bit) // bpp

        # Read embedded palette if present
        pal = list(pal256 if bpp == 8 else DEFAULT_PAL16)
        if img_off > 44:
            pal_bytes = data[offset + 44 : offset + img_off]
            entries = len(pal_bytes) // 8
            for c in range(min(entries, len(pal))):
                word = struct.unpack("<I", pal_bytes[c * 8 : c * 8 + 4])[0]
                pal[c] = ((word >> 8) & 0xFF, (word >> 16) & 0xFF, (word >> 24) & 0xFF)

        has_mask = mask_off != img_off
        img_data = data[offset + img_off : offset + img_off + stride * height]
        mask_data = data[offset + mask_off : offset + mask_off + stride * height] if has_mask else None

        im = Image.new("RGBA", (max(1, width), max(1, height)))
        px = im.load()
        for y in range(height):
            row = img_data[y * stride : (y + 1) * stride]
            mrow = mask_data[y * stride : (y + 1) * stride] if has_mask else None
            for x in range(width):
                if bpp == 8:
                    col = row[x]
                    alpha = 255 if (not has_mask or mrow[x] != 0) else 0
                else:
                    byte = row[x // 2]
                    col = (byte >> 4) if (x & 1) else (byte & 0x0F)
                    mval = ((mrow[x // 2] >> 4) if (x & 1) else (mrow[x // 2] & 0x0F)) if has_mask else 1
                    alpha = 255 if mval != 0 else 0
                r, g, b = pal[col % len(pal)]
                px[x, y] = (r, g, b, alpha)

        dest = out_dir / f"{idx:03d}_{name}.png"
        im.save(dest)
        offset += next_off
    print(f"[OK] Extracted {num_sprites} sprite(s) -> {out_dir}")


def visualise_raw(in_path: Path, out_path: Path, width: int, bpp: int) -> None:
    if Image is None:
        raise RuntimeError("Pillow is required for raw visualiser: pip install pillow")
    data = in_path.read_bytes()
    pal = build_mode13_palette() if bpp == 8 else DEFAULT_PAL16
    pixels_per_byte = 8 // bpp
    stride = max(1, width // pixels_per_byte)
    height = max(1, len(data) // stride)

    im = Image.new("RGB", (width, height))
    px = im.load()
    for y in range(height):
        row = data[y * stride : (y + 1) * stride]
        for x in range(width):
            byte = row[x // pixels_per_byte]
            if bpp == 8:
                col = byte
            elif bpp == 4:
                col = (byte >> 4) if (x & 1) else (byte & 0x0F)
            else:  # 1bpp
                col = 0 if ((byte >> (x & 7)) & 1) else 7
            px[x, y] = pal[col % len(pal)]

    im.save(out_path)
    print(f"[OK] Visualised {in_path.name} ({width}x{height} @ {bpp}bpp) -> {out_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Acorn Archimedes Asset Extraction Toolkit")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_bas = sub.add_parser("detok", help="Detokenise BBC BASIC V (&FFB) to text")
    p_bas.add_argument("input", type=Path)
    p_bas.add_argument("output", type=Path)

    p_spr = sub.add_parser("sprites", help="Extract RISC OS Sprite (&FF9) file to PNGs")
    p_spr.add_argument("input", type=Path)
    p_spr.add_argument("output_dir", type=Path)

    p_vis = sub.add_parser("vis", help="Visualise raw binary (&FFD) as 1bpp/4bpp/8bpp PNG")
    p_vis.add_argument("input", type=Path)
    p_vis.add_argument("output", type=Path)
    p_vis.add_argument("--width", type=int, default=320)
    p_vis.add_argument("--bpp", type=int, choices=[1, 4, 8], default=8)

    args = parser.parse_args()
    if args.cmd == "detok":
        detokenise_bbc_basic(args.input, args.output)
    elif args.cmd == "sprites":
        extract_sprites(args.input, args.output_dir)
    elif args.cmd == "vis":
        visualise_raw(args.input, args.output, args.width, args.bpp)