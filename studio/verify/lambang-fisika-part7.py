"""Verifikasi fakta video LambangFisikaPart7. Jalankan: python3 verify/lambang-fisika-part7.py"""
import json
from pathlib import Path
sb = json.loads((Path(__file__).parent.parent / "src/storyboards/lambang-fisika-part7.json").read_text())
S = {s["id"]: s for s in sb["scenes"]}
c = 299_792_458; assert abs(c / 1000 - 300_000) / 300_000 < 0.001   # "sekitar 300 ribu km/s"
h = 6.62607015e-34; e = 1.602176634e-19                              # nilai pasti SI 2019
assert "6{,}626" in S["h"]["props"]["tex"] and "1{,}602" in S["e"]["props"]["tex"]
assert S["c"]["props"]["status"] == "konon" and S["h"]["props"]["status"] == "konon"
assert "1907" in S["c"]["narasi"] and "1900" in S["h"]["narasi"] and "1891" in S["e"]["narasi"]
assert S["sumber"]["props"]["daftar"] == sb["sumber"]
print("OK: LambangFisikaPart7")
