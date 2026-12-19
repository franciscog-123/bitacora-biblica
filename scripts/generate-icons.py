#!/usr/bin/env python3
"""Genera iconos adaptativos vectoriales y PNGs para Android sin dependencias externas."""
import os, struct, zlib

ANDROID_RES = os.path.join("android", "app", "src", "main", "res")

def write_png(path, width, height, pixel_fn):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    raw = bytearray()
    for y in range(height):
        raw.append(0)
        for x in range(width):
            raw.extend(pixel_fn(x, y, width, height))
    def chunk(ctype, data):
        c = ctype + data
        return struct.pack(">I", len(data)) + c + struct.pack(">I", zlib.crc32(c) & 0xffffffff)
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), 9)
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(chunk(b"IHDR", ihdr))
        f.write(chunk(b"IDAT", idat))
        f.write(chunk(b"IEND", b""))

def bible_pixel(x, y, w, h, round_mask=False):
    nx, ny = (x + 0.5) / w, (y + 0.5) / h
    if round_mask and ((nx - 0.5) ** 2 + (ny - 0.5) ** 2) > 0.245:
        return (0, 0, 0, 0)
    if not round_mask:
        r = 0.19
        cx = max(r, min(1.0 - r, nx))
        cy = max(r, min(1.0 - r, ny))
        if (nx - cx) ** 2 + (ny - cy) ** 2 > r ** 2:
            return (0, 0, 0, 0)
    in_cover = (0.25 <= nx <= 0.76) and (0.18 <= ny <= 0.82)
    in_pages = (0.29 <= nx <= 0.72) and (0.22 <= ny <= 0.78)
    in_spine = (0.25 <= nx <= 0.33) and (0.18 <= ny <= 0.82)
    in_ribbon = (0.59 <= nx <= 0.66) and (0.18 <= ny <= 0.88) and (ny <= 0.83 or abs(nx - 0.625) > (ny - 0.83) * 0.7)
    in_cross = ((0.49 <= nx <= 0.54) and (0.34 <= ny <= 0.60)) or ((0.42 <= nx <= 0.61) and (0.42 <= ny <= 0.47))
    if in_ribbon or in_cross: return (245, 158, 11, 255)
    if in_spine: return (180, 83, 9, 255)
    if in_pages: return (30, 41, 59, 255)
    if in_cover: return (245, 158, 11, 255)
    return (11, 17, 32, 255)

BG_XML = """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#0b1120" android:pathData="M0,0h108v108h-108z"/>
</vector>"""

FG_XML = """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#f59e0b" android:pathData="M31,26h44a5,5 0,0 1,5 5v46a5,5 0,0 1,-5 5H31a5,5 0,0 1,-5 -5V31a5,5 0,0 1,5 -5z"/>
    <path android:fillColor="#1e293b" android:pathData="M35,30h37a2,2 0,0 1,2 2v44a2,2 0,0 1,-2 2H35z"/>
    <path android:fillColor="#b45309" android:pathData="M26,31a5,5 0,0 1,5 -5h5v56h-5a5,5 0,0 1,-5 -5z"/>
    <path android:fillColor="#f59e0b" android:pathData="M52,39h5v26h-5zM44,47h21v5h-21z"/>
    <path android:fillColor="#fbbf24" android:pathData="M65,26h7v59l-3.5,-4l-3.5,4z"/>
</vector>"""

STAT_XML = """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFF" android:pathData="M6,2h12a2,2 0,0 1,2 2v16a2,2 0,0 1,-2 2H6a2,2 0,0 1,-2 -2V4a2,2 0,0 1,2 -2zM11,6v4H8v2h3v6h2v-6h3v-2h-3V6h-2z"/>
</vector>"""

ADAPT_XML = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background"/>
    <foreground android:drawable="@drawable/ic_launcher_foreground"/>
</adaptive-icon>"""

def main():
    if not os.path.isdir(ANDROID_RES):
        print("[generate-icons] android/res no existe aún.")
        return
    os.makedirs(os.path.join(ANDROID_RES, "drawable"), exist_ok=True)
    os.makedirs(os.path.join(ANDROID_RES, "mipmap-anydpi-v26"), exist_ok=True)
    for fn, txt in [("ic_launcher_background.xml", BG_XML), ("ic_launcher_foreground.xml", FG_XML), ("ic_stat_bible.xml", STAT_XML)]:
        with open(os.path.join(ANDROID_RES, "drawable", fn), "w", encoding="utf-8") as f: f.write(txt + "\n")
    for fn in ("ic_launcher.xml", "ic_launcher_round.xml"):
        with open(os.path.join(ANDROID_RES, "mipmap-anydpi-v26", fn), "w", encoding="utf-8") as f: f.write(ADAPT_XML + "\n")
    for name, sz in [("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)]:
        dp = os.path.join(ANDROID_RES, f"mipmap-{name}")
        write_png(os.path.join(dp, "ic_launcher.png"), sz, sz, lambda x, y, w, h: bible_pixel(x, y, w, h, False))
        write_png(os.path.join(dp, "ic_launcher_round.png"), sz, sz, lambda x, y, w, h: bible_pixel(x, y, w, h, True))
    print("[generate-icons] Iconos adaptativos y PNG generados.")

if __name__ == "__main__":
    main()
