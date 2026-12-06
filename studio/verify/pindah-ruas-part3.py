"""Verifikasi PindahRuasPart3 (Level 1–5 + bonus). Jalankan: python3 verify/pindah-ruas-part3.py"""
import json
from pathlib import Path
sb = json.loads((Path(__file__).parent.parent / "src/storyboards/pindah-ruas-part3.json").read_text())
# penyelesaian: periksa dengan substitusi
assert 7 + 8 == 15                      # L1 x + 8 = 15 -> x = 7
assert 4 * 7 == 28                      # L2 4x = 28 -> x = 7
assert 15 / 3 == 5                      # L3 x/3 = 5 -> x = 15
assert 2 * 4 + 3 == 11                  # L4 2x + 3 = 11 -> x = 4
assert 5 * 8 - 7 == 3 * 8 + 9           # L5 5x - 7 = 3x + 9 -> x = 8 (33 = 33)
assert 2 * 8 - 7 == 9 and 2 * 8 == 16   # langkah 2x - 7 = 9 -> 2x = 16
assert 3 * (8 - 2) == 2 * (8 + 1)       # Bonus 3(x-2) = 2(x+1) -> x = 8 (18 = 18)
S = {s["id"]: s for s in sb["scenes"]}
for sid in ("level-1", "level-2", "level-3", "level-4", "level-5", "bonus"):
    assert len(S[sid]["props"]["langkah"]) >= 2
assert S["level-5"]["props"]["langkah"][1]["tex"] == "2x - 7 = 9"
assert S["sumber"]["props"]["daftar"] == sb["sumber"]
print("OK: PindahRuasPart3 konsisten (x = 7, 7, 15, 4, 8, bonus 8)")
