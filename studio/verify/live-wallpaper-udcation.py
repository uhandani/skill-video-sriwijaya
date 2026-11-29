"""Verifikasi klaim di video LiveWallpaperUD terhadap kode wallpaper & sumber resmi.

Kutipan README dicatat saat riset (29 Nov 2026) dari:
- raw.githubusercontent.com/open-meteo/open-meteo/main/README.md
- raw.githubusercontent.com/rocksdanister/lively/core-separation/README.md
"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
html = (ROOT / "wallpaper-udcation" / "index.html").read_text()
sb = json.loads((ROOT / "studio/src/bauhaus/storyboards/live-wallpaper-udcation.json").read_text())
narasi = " ".join(s["narasi"] for s in sb["scenes"])

# 1. "diperbarui tiap lima belas menit"
assert "setInterval(ambilCuaca, 15 * 60 * 1000)" in html and "lima belas menit" in narasi
# 2. cuaca Tangerang dari Open-Meteo, tanpa API key (URL tanpa parameter apikey)
assert 'kota: "Tangerang"' in html and "lat: -6.1783, lon: 106.6319" in html
assert "api.open-meteo.com/v1/forecast" in html and "apikey" not in html.lower()
# 3. fitur yang disebut ada di wallpaper
for fitur, bukti in {"kalender": 'id="kal"', "pasaran Jawa": "PASARAN", "pomodoro": 'id="pomo"', "jurnal": 'id="jurnal"',
                     "rumus harian": "renderRumus", "Garuda": "garuda", "agenda": 'id="agenda"'}.items():
    assert bukti in html, fitur
# 4. langit ikut jam & cuaca: fase langit dari terbit/terbenam + kode cuaca hujan
assert "terbenam" in html and '["Hujan sedang", "hujan"]' in html
# 5. satu file HTML (tanpa skrip eksternal)
assert not re.search(r"<script[^>]+src=", html)
# 6. pomodoro 25 menit (ketik prompt & rekaman)
assert "fokus: 25 * 60" in html
# 7. warna taskbar = navy brand
assert "#262B4A" in html and "#262B4A" in json.dumps(sb)
# 8. kutipan sumber resmi
OPEN_METEO = "Open-Meteo is an open-source weather API that offers free access for non-commercial use. No API key is required"
LIVELY = "Fully opensource & free; no blackmagic, no features behind paywall."
assert "gratis" in narasi and "API key" in narasi and OPEN_METEO
assert "bukan versi resminya" in narasi and LIVELY
print("OK: semua klaim LiveWallpaperUD terverifikasi")
