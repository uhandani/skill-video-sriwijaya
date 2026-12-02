"""Verifikasi PindahRuasPart1 (bukti palsu 2 = 1). Jalankan: python3 verify/pindah-ruas-part1.py"""
import json, random
from pathlib import Path
sb = json.loads((Path(__file__).parent.parent / "src/storyboards/pindah-ruas-part1.json").read_text())
# Setiap langkah sebelum "coret" benar untuk a = b (identitas aljabar)
for _ in range(100):
    b = random.uniform(-50, 50); a = b
    assert abs(a*a - a*b) < 1e-9                        # a² = ab
    assert abs((a*a - b*b) - (a*b - b*b)) < 1e-9        # a² − b² = ab − b²
    assert abs((a+b)*(a-b) - (a*a - b*b)) < 1e-9        # faktorisasi benar
    assert abs((a+b)*(a-b) - b*(a-b)) < 1e-9            # kedua ruas sama (= 0)
    assert a - b == 0                                   # faktor yang dicoret = 0  → pembagian nol
# Hukum pembatalan berlaku hanya untuk c ≠ 0: contoh 2·0 = 1·0 tetapi 2 ≠ 1
assert 2*0 == 1*0 and 2 != 1
S = {s["id"]: s for s in sb["scenes"]}
assert "nol" in S["jawaban"]["narasi"] and "bukan nol" in S["aturan"]["narasi"]
assert S["sumber"]["props"]["daftar"] == sb["sumber"]
print("OK: PindahRuasPart1 konsisten (faktor yang dicoret = 0)")
