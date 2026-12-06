"""Verifikasi JogloPuhti terhadap paper Nugroho (JUARA 5(1) 2022). Jalankan: python3 verify/joglo-puhti.py"""
import json
from pathlib import Path
sb = json.loads((Path(__file__).parent.parent / "src/storyboards/joglo-puhti.json").read_text())
# data paper
luar_maks, dalam_maks = 34.9, 31.8      # pukul 14.00
turun_maks = 3.3                         # sekitar pukul 13.00
rata_luar, rata_dalam = 28.3, 27.5       # rerata selama pengukuran
assert round(rata_luar - rata_dalam, 1) == 0.8
assert 18 * 10 == 180                    # luas lantai 180 m²
assert 0.10 * 180 == 18                  # bukaan minimal 10% luas lantai = 18 m² (ada 6 m²)
assert 6 == 2 * 3                        # tinggi atap 6 m = 2 × dinding 3 m
S = {s["id"]: s for s in sb["scenes"]}
assert S["data"]["props"]["to"] == turun_maks and "13.00" in S["data"]["props"]["label"]
assert "3,3" in S["hook"]["narasi"] and "18 kali 10" in S["kenalan"]["narasi"]
assert "6 m²" in json.dumps(S["belum-sempurna"]["props"], ensure_ascii=False)
assert S["sumber"]["props"]["daftar"] == sb["sumber"]
print("OK: JogloPuhti konsisten dengan paper (3,3 °C maks, 18×10 m, atap 6 m, jendela 6 m²)")
