"""Ubah gambar 3D berlatar transparan di aset-sumber/ menjadi sprite pixel asli di src/aset/piksel/
(satu ukuran piksel, palet terbatas, garis luar 1 piksel).

Pakai (dari platform/web, butuh Pillow): python3 scripts/pikselkan.py [nama …]
"""
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageEnhance, ImageFilter

GARIS, EMAS = (0x12, 0x0C, 0x20), (0xF2, 0xB9, 0x3B)


def titik(i: Image.Image):
    return i.get_flattened_data() if hasattr(i, "get_flattened_data") else i.getdata()


def geser(a: Image.Image, dx: int, dy: int) -> Image.Image:
    h = Image.new("L", a.size, 0)
    h.paste(a, (dx, dy))
    return h


def pikselkan(img: Image.Image, tinggi: int, warna: int = 40, rim: float = 0.2) -> Image.Image:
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
    rgb = ImageEnhance.Contrast(rgb).enhance(1.06).filter(ImageFilter.UnsharpMask(radius=1, percent=70, threshold=2))
    isi = a.point(lambda v: 255 if v >= 92 else 0)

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


def potong(lembar: Image.Image) -> list[Image.Image]:
    """Pisahkan benda di satu lembar menurut baris & kolom kosong di antaranya (kiri→kanan, atas→bawah)."""
    alfa = lembar.convert("RGBA").getchannel("A").point(lambda v: 255 if v > 40 else 0)

    def ruas(a: Image.Image, tegak: bool) -> list[tuple[int, int]]:
        garis = titik(a.resize((1, a.height) if tegak else (a.width, 1), Image.Resampling.BOX))
        hasil, mulai = [], None
        for i, v in enumerate([*garis, 0]):
            if v and mulai is None:
                mulai = i
            elif not v and mulai is not None:
                if i - mulai > 20:  # lewati bintik
                    hasil.append((mulai, i))
                mulai = None
        return hasil

    return [lembar.crop((x0, y0, x1, y1)) for y0, y1 in ruas(alfa, True) for x0, x1 in ruas(alfa.crop((0, y0, alfa.width, y1)), False)]


def ikon(img: Image.Image, lebar: int = 96, tinggi: int = 66) -> Image.Image:
    """Ikon museum: kanvas sama besar, benda berdiri di garis bawah."""
    k = img.convert("RGBA").getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
    t = min(tinggi, int((lebar - 2) * (k[3] - k[1]) / (k[2] - k[0])))
    s = pikselkan(img, t, 32, 0.15)
    kanvas = Image.new("RGBA", (lebar, tinggi), (0, 0, 0, 0))
    kanvas.paste(s, ((lebar - s.width) // 2, tinggi - s.height))
    return kanvas


TOKOH = ["mulawarman", "purnawarman", "balaputradewa", "samaratungga", "kertanagara"]
PAKAIAN = ["baju-ulos", "baju-bodo", "baju-kurung"]
LEMBAR = {
    "museum-prasasti": ["lesong-batu", "prasasti-ciaruteun", "prasasti-tugu", "prasasti-kedukan-bukit", "prasasti-talang-tuo", "arca-prajnaparamita"],
    "museum-candi": ["candi-borobudur", "candi-prambanan", "candi-singasari", "candi-bajang-ratu"],
}

if __name__ == "__main__":
    akar = Path(__file__).resolve().parent.parent
    pilih = sys.argv[1:]

    def simpan(nama: str, s: Image.Image) -> None:
        s.save(akar / "src/aset/piksel" / f"{nama}.png", optimize=True)
        print(nama, s.size, len(s.getcolors(1 << 20)), "warna")

    for nama, tinggi in [*((n, 114) for n in TOKOH), *((n, 98) for n in PAKAIAN)]:
        if not pilih or nama in pilih:
            simpan(nama, pikselkan(Image.open(akar / f"aset-sumber/{nama}.webp"), tinggi))
    for lembar, isi in LEMBAR.items():
        if not pilih or lembar in pilih:
            benda = potong(Image.open(akar / f"aset-sumber/{lembar}.webp"))
            assert len(benda) == len(isi), f"{lembar}: {len(benda)} benda, harusnya {len(isi)}"
            for nama, b in zip(isi, benda):
                simpan(nama, ikon(b))
