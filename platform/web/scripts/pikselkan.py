"""Ubah gambar 3D berlatar transparan menjadi sprite pixel asli (satu ukuran piksel, palet terbatas, garis luar 1 piksel).

Pakai: python3 scripts/pikselkan.py sumber.png src/aset/piksel/gajah-mada.png --tinggi 176 [--warna 56] [--rim 0.55]
"""
import argparse
from PIL import Image, ImageChops, ImageEnhance, ImageFilter

GARIS, EMAS = (0x12, 0x0C, 0x20), (0xF2, 0xB9, 0x3B)


def titik(i: Image.Image):
    return i.get_flattened_data() if hasattr(i, "get_flattened_data") else i.getdata()


def geser(a: Image.Image, dx: int, dy: int) -> Image.Image:
    h = Image.new("L", a.size, 0)
    h.paste(a, (dx, dy))
    return h


def pikselkan(img: Image.Image, tinggi: int, warna: int = 56, rim: float = 0.55) -> Image.Image:
    img = img.convert("RGBA")
    alfa = img.getchannel("A").point(lambda v: 255 if v > 40 else 0)
    img = img.crop(alfa.getbbox())
    # Premultiply dulu supaya tepi tidak tercampur warna latar yang tersembunyi di piksel transparan.
    r, g, b, a = img.split()
    r, g, b = (ImageChops.multiply(c, a) for c in (r, g, b))
    dalam = tinggi - 2  # sisakan garis luar 1 piksel
    ukuran = (max(1, round(img.width * dalam / img.height)), dalam)
    r, g, b, a = (c.resize(ukuran, Image.Resampling.BOX) for c in (r, g, b, a))
    rgb = Image.new("RGB", ukuran)
    rgb.putdata([tuple(min(255, round(v * 255 / p[3])) if p[3] else 0 for v in p[:3]) for p in zip(titik(r), titik(g), titik(b), titik(a))])
    rgb = ImageEnhance.Color(ImageEnhance.Contrast(rgb).enhance(1.08)).enhance(1.12).filter(ImageFilter.UnsharpMask(radius=1, percent=70, threshold=2))
    isi = a.point(lambda v: 255 if v >= 118 else 0)

    besar = (ukuran[0] + 2, tinggi)
    kanvas, topeng = Image.new("RGB", besar), Image.new("L", besar, 0)
    kanvas.paste(rgb, (1, 1)); topeng.paste(isi, (1, 1))
    if rim:  # cahaya tepi emas: piksel paling kanan/atas dari siluet
        kosong = ImageChops.invert(ImageChops.darker(geser(topeng, -1, 0), geser(topeng, -1, 1)))
        tepi = ImageChops.darker(topeng, kosong).point(lambda v: round(v * rim))
        kanvas = Image.composite(Image.new("RGB", besar, EMAS), kanvas, tepi)

    # Palet hanya dihitung dari piksel tokoh, bukan dari latar.
    px = [p for p, m in zip(titik(kanvas), titik(topeng)) if m]
    contoh = Image.new("RGB", (len(px), 1)); contoh.putdata(px)
    palet = contoh.quantize(warna, method=Image.Quantize.MEDIANCUT, kmeans=3)
    kanvas = kanvas.quantize(palette=palet, dither=Image.Dither.NONE).convert("RGB")

    luar = topeng
    for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        luar = ImageChops.lighter(luar, geser(topeng, *d))
    hasil = Image.new("RGBA", besar, (0, 0, 0, 0))
    hasil.paste(Image.new("RGBA", besar, (*GARIS, 255)), (0, 0), luar)
    hasil.paste(kanvas.convert("RGBA"), (0, 0), topeng)
    return hasil


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("sumber"); p.add_argument("hasil")
    p.add_argument("--tinggi", type=int, default=176); p.add_argument("--warna", type=int, default=56); p.add_argument("--rim", type=float, default=0.55)
    a = p.parse_args()
    h = pikselkan(Image.open(a.sumber), a.tinggi, a.warna, a.rim)
    h.save(a.hasil, optimize=True)
    print(a.hasil, h.size, len(h.getcolors(1 << 20)), "warna")
