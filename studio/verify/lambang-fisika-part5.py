"""Verifikasi fakta video LambangFisikaPart5. Jalankan: python3 verify/lambang-fisika-part5.py"""
import json
from pathlib import Path
sb = json.loads((Path(__file__).parent.parent / "src/storyboards/lambang-fisika-part5.json").read_text())
S = {s["id"]: s for s in sb["scenes"]}
assert S["lambda"]["props"]["status"] == "konon" and "Konon" in S["lambda"]["narasi"]  # alasan λ tak tercatat pasti
assert S["t"]["props"]["status"] == "konon" and "konon" in S["t"]["narasi"]
assert S["f"]["props"]["satuan"].startswith("hertz")
lam, T = 2.0, 0.5; f = 1 / T; v = lam * f          # gelombang tali
assert f == 2 and v == 4 and "4 meter per sekon" in S["rumus"]["narasi"]
assert S["sumber"]["props"]["daftar"] == sb["sumber"]
print("OK: LambangFisikaPart5 (f = %.0f Hz, v = %.0f m/s)" % (f, v))
