# Meja Belajar UDcation — live wallpaper

![preview](preview.png)

Wallpaper desktop interaktif bertema UDcation (navy–emas, logo Δ Kawung Cetak Biru, motif kawung).
Isinya satu halaman web (`index.html`) tanpa framework, jadi bisa jalan offline.

**Fitur**
- Ruang belajar pixel art yang ikut **jam dan cuaca Tangerang**: siang, senja, malam, berawan, hujan, petir, kabut. Ada pesawat yang turun ke arah Soekarno-Hatta.
- Papan tulis dan kartu **Rumus hari ini**. Rumusnya berganti tiap hari, bergiliran Ruang Hitung, Ruang Semesta, dan Ruang Nusantara.
- **Kalender + pasaran Jawa** (Legi–Kliwon), neptu weton hari ini.
- **Agenda & tugas**. Awali dengan jam, misalnya `19:00 Rekam VO`, supaya jadi agenda terurut. Tanggal yang masih punya tugas diberi titik di kalender.
- **Pomodoro** 25/5/15 dengan bunyi bip; jumlah sesi per hari tercatat.
- **Countdown posting berikutnya**: judul dan jadwalnya bisa diubah.
- **Jurnal harian**, tersimpan per tanggal.
- **Sticky notes** yang bisa digeser, diganti warnanya, dan dihapus (tombol `+ catatan`).
- **Garuda** kecil bergaya relief/wayang (bukan lambang negara Garuda Pancasila). Dia terbang dan hinggap di rak buku, bingkai logo, jam dinding, monitor, lampu, ambang jendela, papan tulis, dan karpet, lalu tidur di tempat bertengger kalau sudah malam. Klik dia: dia mengepakkan sayap dan memberi pesan.

Semua data tersimpan di `localStorage`, jadi tidak hilang saat laptop dinyalakan ulang.

## Cara pasang

### Windows — Lively Wallpaper (gratis)
1. Pasang **Lively Wallpaper** dari Microsoft Store.
2. Ekstrak `wallpaper-udcation.zip` ke folder tetap, misalnya `Documents\wallpaper-udcation`. Jangan dihapus setelah dipasang.
3. Di Lively klik **+ (Add Wallpaper)**, pilih `index.html`, lalu klik OK.
4. Supaya tombol, ketikan, dan klik ke Garuda berfungsi: buka **Settings → Wallpaper → Wallpaper Input**, pilih **Keyboard** atau **Mouse**.

   Catatan: input hanya berjalan saat desktop terlihat (semua jendela diminimalkan, `Win + D`).

### macOS — Plash (gratis, App Store)
1. Pasang **Plash**.
2. Pilih **Add Website**, lalu pilih file `index.html` (atau seret foldernya).
3. Aktifkan **Browsing Mode** di menu Plash supaya wallpaper bisa diklik dan diketik.

### Linux (KDE Plasma)
Pasang plugin wallpaper **"HTML Wallpaper"** atau **"Web Wallpaper"**, lalu arahkan ke `index.html`.

## Mengubah pengaturan
Buka `index.html`, cari blok `CONFIG` di awal `<script>`:

```js
const CONFIG = {
  nama: "Uhan",
  kota: "Tangerang",
  lat: -6.1783, lon: 106.6319,
  zonaWaktu: "Asia/Jakarta",
  fps: 12          // kecilkan (mis. 6) agar lebih hemat baterai
};
```

Untuk ganti kota, isi koordinat dari Google Maps. Daftar rumus harian ada di array `RUMUS`.

**Sumber dan lisensi**
- Data cuaca: [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0), tanpa API key.
- Font: IBM Plex Mono dan Architects Daughter (SIL OFL, lihat `fonts/`).
