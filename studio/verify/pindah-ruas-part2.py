"""Verifikasi PindahRuasPart2. Jalankan: python3 verify/pindah-ruas-part2.py"""
import json
from pathlib import Path
sb = json.loads((Path(__file__).parent.parent / "src/storyboards/pindah-ruas-part2.json").read_text())
# penyelesaian tiap persamaan yang ditampilkan
assert 7 + 5 == 12 and 5 * 0 + 12 - 5 == 7          # x + 5 = 12  -> x = 7
assert 3 * 7 == 21                                  # 3x = 21     -> x = 7
assert 2 * 3 == 6 and 6 - 2 != 3                    # 2x = 6 -> x = 3; "x = 6 - 2" (= 4) SALAH
assert 2 * 4 != 6                                   # cek penyebut kuis: x = 4 tidak memenuhi
# hukum: tambah 5 dan kurang 5 saling membatalkan; kali 3 lalu bagi 3
assert 7 + 5 - 5 == 7 and (3 * 7) / 3 == 7
S = {s["id"]: s for s in sb["scenes"]}
assert S["kuis"]["props"]["langkah"][1]["tex"].startswith("x = 6 - 2")
assert S["ilusi"]["props"]["langkah"][1]["tex"] == "x = 12 - 5"
assert S["sumber"]["props"]["daftar"] == sb["sumber"]
print("OK: PindahRuasPart2 konsisten (x = 7, x = 7, kuis salah)")
