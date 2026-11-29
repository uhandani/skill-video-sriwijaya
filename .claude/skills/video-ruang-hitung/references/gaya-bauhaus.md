# Gaya Bauhaus (teaser & konten "di balik layar")

Gaya kedua UDcation, mengikuti video teaser *Ruang Semesta Part 1*. Dipakai untuk teaser, tutorial,
dan konten di balik layar. Konten materi MTK, fisika, dan Nusantara tetap memakai gaya Nusantara Emas.

| Elemen | Ketentuan |
|---|---|
| Latar | kertas krem `#F7F5F1` dengan garis tegak tipis |
| Bentuk | blok biru `#2237C9`, lingkaran hijau `#0C9D78`, kotak kuning `#F3DF4B`, segitiga tinta `#1B1F3B`; meluncur masuk tiap adegan |
| Kartu | putih, bingkai tinta 4 px, bayangan tegas 10–16 px, sedikit miring (±1°) |
| Huruf | Plus Jakarta Sans (OFL, `public/fonts/`); kata dalam `*bintang*` jadi biru |
| Chip bab | atas-tengah: kotak nomor kuning (`00`, `01`, …) + judul bagian |
| Subtitle | kotak putih, garis kiri hijau; kata yang sudah diucapkan berwarna tinta, kata yang sedang diucapkan biru, kata berikutnya abu-abu |
| Maskot | robot pixel hijau berantena kuning (`Maskot`, opsi `senang`, `balok`) |
| Transisi | mosaik pixel biru/kuning/hijau/tinta/putih di setiap pergantian adegan |
| Handle | chip `@uhan.dani` di kanan bawah |

## Mesin

- Kode: `studio/src/bauhaus/` (`BauhausVideo.tsx`, `komponen.tsx`, `adegan.tsx`, `ThumbnailBauhaus.tsx`).
- Storyboard: `studio/src/bauhaus/storyboards/<nama>.json`, didaftarkan di `index.ts` folder itu.
  `"gaya": "bauhaus"`, setiap adegan `"transisi": "none"` (pergantian ditutup mosaik).
- VO & sinkron sama dengan gaya utama: `public/audio/<nama>/<n>-<id>.mp3`, lalu
  `npm run sinkron -- src/bauhaus/storyboards/<nama>.json`.
- Komposisi: `<Id>`, `<Id>-thumb`, `<Id>-thumb-yt`, dan per adegan `<Id>-<adegan>`.

## Tipe adegan

| `type` | Isi `props` |
|---|---|
| `layar` | jendela peramban (`judulJendela`) berisi `klip` (rekaman MP4 + `zoom` + `fokus` + `catatan`), atau `ketik` (prompt diketik + `balasan`), atau `daftar` (kartu langkah ala pilihan kuis; `jenis: "peringatan"` = merah). Tambahan: `sorot` (kartu judul besar), `chip` (tag fitur). |
| `alur` | `kartu` bertumpuk dengan panah (alur kerja) + `tag` |
| `penutup` | `profil` (avatar logo Δ, statistik, tombol Ikuti → Diikuti saat `momen: ikuti`) + `pengingat` |
| `sumber` | `daftarSumber` + `catatan` |

Field per adegan: `bab {no, teks}`, `bentuk [{jenis, x, y, w, h, dari}]`, `maskot {x, y, skala, senang, balok}`.
Semua elemen boleh diberi isyarat `"kata"` (diisi `npm run sinkron`).

## Rekaman layar

Rekaman aplikasi (mis. wallpaper) dibuat frame demi frame dengan Playwright (jam dikendalikan),
lalu disimpan di `public/video/<nama>/`. Contoh: `node scripts/rekam-wallpaper.js` (dari `studio/`) —
menambahkan kursor tiruan dan **taskbar generik bernuansa navy** (ikon umum, bukan logo OS) agar terlihat
seperti desktop laptop sungguhan. `fokus` = titik rekaman (0..1) yang dijadikan pusat saat di-zoom.
Bila data di rekaman disimulasikan (mis. cuaca), beri `catatan` "contoh: …" dan sebutkan di adegan sumber.

Contoh lengkap: `studio/src/bauhaus/storyboards/live-wallpaper-udcation.json`.
