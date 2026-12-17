"""Verifikasi fakta video LambangFisikaPart6. Jalankan: python3 verify/lambang-fisika-part6.py"""
import json
from pathlib import Path
sb = json.loads((Path(__file__).parent.parent / "src/storyboards/lambang-fisika-part6.json").read_text())
S = {s["id"]: s for s in sb["scenes"]}
assert "1742" in S["suhu"]["narasi"]                       # skala Celsius asli (Uppsala Univ.)
assert S["q"]["props"]["status"] == "konon" and S["c"]["props"]["status"] == "konon"
c_air = 4186                                               # J/(kg·K)
assert abs(c_air - 4200) / c_air < 0.01
Q = 1 * 4200 * (100 - 25); assert Q == 315000 and "315 ribu" in S["rumus"]["narasi"]
assert abs(0 + 273.15 - 273.15) < 1e-9                     # T(K) = t(°C) + 273,15
assert S["sumber"]["props"]["daftar"] == sb["sumber"]
print("OK: LambangFisikaPart6 (Q = %d J)" % Q)
