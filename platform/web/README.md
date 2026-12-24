# UDcation Web — prototipe uji coba kelas

Aplikasi web HP-first: siswa masuk Google → gabung kelas (kode) → tes diagnostik J07/J12/J13 → latihan
dengan feedback berlapis. Guru: buat kelas, dasbor (Siswa · Pola salah · Tak dikenal · Waktu), unduh CSV.
Desain: `../../docs/superpowers/specs/2026-11-23-prototipe-web-udcation-design.md`.

## Jalankan

```bash
npm install
npm run dev            # http://localhost:5173/?demo=1  (mode demo: tanpa login & database)
npm test               # unit test
npm run cek            # tsc + bundel fungsi masih sesuai sumber
npm run e2e            # build + uji ujung-ke-ujung (Playwright, viewport HP; tiga berkas berjalan paralel)
npm run build:pratinjau # build demo yang bisa dibuka tanpa server (untuk artefak)
npm run uji-rls        # uji keamanan database di Postgres lokal sementara
```

Mode demo: `/?demo=1` (siswa, kode kelas `KAWUNG7`) dan `/?demo=1&peran=guru`. Data demo hanya di memori.

Produksi: buat `.env.local` berisi `VITE_SUPABASE_URL=…` dan `VITE_SUPABASE_ANON_KEY=…` (kunci publik).
Database (di SQL editor proyek Supabase): **proyek baru** jalankan `supabase/skema.sql` saja (sudah memuat migrasi 02 & 03);
**proyek lama** (sudah punya skema awal) jalankan `supabase/migrasi-02-server.sql` lalu `migrasi-03-game.sql` (lihat "Server game"). Login Google: `PANDUAN-LOGIN-GOOGLE.md`.

## Online

- Web: <https://udcation.vercel.app> (Vercel proyek `udcation`, tim `uhan-dani`; root `platform/web`).
- Database: Supabase proyek `udcation` (`vefbdpocoxyddfwanmlj`, Singapura).
- Vercel membangun otomatis setiap push ke cabang produksi repo (cabang default GitHub).

## Struktur

| Path | Isi |
|---|---|
| `src/konten.ts` | satu-satunya pintu ke konten tanpa kunci: peta, modul, info pola salah |
| `src/penilai.ts` | khusus demo: `contohPolaSoal`/`kunciSoal` (membaca templat & kunci), dimuat lewat `layananDemo` |
| `src/urutan.ts` | penanda urutan permintaan: balasan yang terlambat diabaikan |
| `src/data/tipe.ts` | antarmuka `Data` (kelas, profil, baca data) |
| `src/data/supabase.ts`, `memori.ts` | implementasi `Data` produksi & demo/tes (hanya membaca; tidak menulis jawaban) |
| `src/data/layanan.ts` | antarmuka `Layanan` (`soalBaru`, `jawab`, `diagnostikMulai`, `duelMulai`, `klasemen`, `dompet`, `profil`, `aksi`): pintu ke server game |
| `src/data/layananServer.ts` | `Layanan` produksi: memanggil Edge Function `udcation` |
| `src/data/layananDemo.ts` | `Layanan` demo: logika server yang sama berjalan di browser |
| `src/sinyal.ts`, `src/PenjagaSinyal.tsx` | penjaga sinyal (timeout, ulang otomatis, jalan keluar) dan lapisan "Menunggu sinyal" |
| `src/latihan.ts`, `src/ringkasKelas.ts` | logika murni (dites) |
| `src/siswa/`, `src/guru/` | layar; game: `/peta`, `/kerajaan`, `/avatar`, `/tokoh`, `/museum`, `/event`, `/duel` (lobby, Titah, peti, klasemen di `/`) |
| `src/game/` | pembantu tampilan game dan aksi |
| `src/game/tarung.ts`, `Arena.tsx`, `Percikan.tsx` | aturan tarung murni (HP, perisai, kritis, tangkis); panggungnya; percikan & guncangan |
| `src/game/suara.ts` | efek suara & musik 8-bit dari Web Audio API (tanpa berkas audio); bisu disimpan di HP |
| `src/game/sprit.tsx` | sprit kecil yang digambar lewat kode: api, peti, kapal, awan, pengeras suara |
| `src/game/julukan.ts`, `kartuRapor.ts` | julukan dari gaya main; kartu "Rapor Pendekar" 1080×1920 di Canvas |
| `src/aset/piksel/` | ilustrasi pixel (tokoh, bangunan, material, peta); dipetakan ke id konten di `src/game/gambar.ts` |
| `aset-sumber/` + `scripts/pikselkan.py` | gambar 3D asli (raja, pakaian adat, lembar museum) dan skrip yang mengubahnya menjadi sprite; tidak ikut ke aplikasi. `gajah-mada.webp` adalah contoh gaya dewasa yang tidak dipakai (pemilik memilih gaya chibi) |
| `supabase/skema.sql`, `migrasi-02-server.sql`, `migrasi-03-game.sql`, `uji-rls.sql` | tabel & RLS awal; tabel server game; tabel game & `terapkan_aksi`; uji keamanan |
| `supabase/functions/udcation/index.ts` | hasil bundel Edge Function (di-commit, jangan diedit) |
| `scripts/bundel-fungsi.mjs`, `cek-bundel.mjs` | pembuat bundel itu; pemeriksa bundel usang (bagian dari `npm run cek`) |

## Server game: cara web bicara dengan server

Soal, penilaian, dan hadiah ada di server (arsitektur: `../README.md`, bagian "Server game"). Layar hanya
memakai antarmuka `Layanan`:

- `layananServer.ts` (produksi) mengirim `POST /soal`, `/jawab`, `/diagnostik`, `/duel`, `/aksi` dan `GET /dompet`, `/profil`, `/klasemen` ke
  `<VITE_SUPABASE_URL>/functions/v1/udcation` dengan header `Authorization: Bearer <token sesi>` dan `apikey`.
  Status 4xx menjadi `GalatLayanan` (jawaban pasti, tidak diulang); 408, 429, 5xx, dan galat jaringan menjadi `Error` biasa.
  Balasan 200 yang bukan JSON juga dilempar sebagai `GalatLayanan` (`balasan-tak-sah`).
- `layananDemo.ts` dipakai pada `/?demo=1`: `buatInti` yang sama jalan di browser di atas `gudangMemori`
  (tanpa jeda 2 detik antarjawaban). Dimuat lewat `import()` dinamis di `konteks.tsx`, sehingga templat dan kunci
  tidak masuk chunk utama produksi.
- `sinyal.ts`: `denganSinyal(fn, saatPutus)` membatasi tiap panggilan 8 detik. Jika gagal jaringan, lewat 8 detik,
  atau 5xx, panggilan diulang terus dengan jeda 1 dtk, 2 dtk, 4 dtk, 8 dtk, lalu tetap 8 dtk. `GalatLayanan`
  (4xx) langsung dilempar. `layananBersinyal` membungkus semua panggilan; `PenjagaSinyal.tsx` menampilkan lapisan
  "Menunggu sinyal..." selama putus. Setelah putus 45 detik (`BATAS_KELUAR_MS`) muncul tombol "Coba lagi" dan
  "Kembali ke beranda" (menghentikan pengulangan: panggilan ditolak dengan `GalatDitinggalkan`). Tidak ada latihan offline dan tidak ada antrean jawaban: tanpa sinyal, siswa menunggu.
- `jawabSabar` mengirim ulang `soalId` yang sama bila server menjawab `terlalu-cepat` (jeda antarjawaban < 2 dtk).

### Rumus bertingkat (seperti Equation di Word)

Server tetap mengirim teks biasa (`1/2 + 3/4`, `√(2s/a)`, `v²`); tampilannya disusun di klien, tanpa pustaka rumus.

- `src/rumus/urai.ts`: teks → pecahan bersusun, pecahan campuran, akar, pangkat, indeks. Kata biasa (`kali/bagi`) dibiarkan. `keLinear` mengubah isi kotak jawaban kembali ke teks yang dinilai server.
- `src/rumus/Rumus.tsx`: `<Rumus teks="…" />` untuk semua teks yang memuat operasi MTK (`jawaban` = tulisan siswa), `<SoalTeks>` untuk soal.
- `src/rumus/editor.ts` + `KotakRumus.tsx`: kotak jawaban. Kotak isian ditulis `[ ]`: `[3]/[7]`, `1 [3]/[4]`, `√[2s]`. Papan ketik fisik tetap bisa (`3/7` langsung menjadi pecahan).
- Teks soal, umpan, atau modul baru cukup ditulis biasa. `test/rumus.test.ts` gagal bila masih ada garis miring atau `^` yang tersisa di tampilan.

## Tarung, duel, dan berbagi

- HP, perisai, dan angka serangan **hanya tampilan** (dihitung `tarung.ts` di HP). XP, combo, Mode Sakti, bonus bangunan,
  isi peti, skor duel, dan klasemen dihitung server.
- "Tangkis Balik" memberi soal kembar (soal yang sudah dijawab tidak bisa dijawab ulang); benar = setengah serangan.
- Gambar tokoh adalah kartun chibi rekaan, bukan potret asli (tertulis di layar Kartu Tokoh). Menambah tokoh, pakaian, atau peninggalan berarti menambah gambarnya juga: `test/gambar.test.ts` gagal kalau ada yang memakai gambar cadangan atau gambar yang sama.
- Dialog bos di `../konten/game/jurus.json` adalah rekaan game (diberi label di layar), bukan kutipan sejarah.
- Klasemen hanya sekelas, nama dipendekkan (`Ayu C.`), 5 teratas + posisi sendiri. Di demo, teman sekelas adalah contoh berlabel.
- Kartu rapor hanya memuat nama depan, dibuat di HP, tidak diunggah.
- Semua gerak mati bila HP memakai "kurangi gerakan" (`prefers-reduced-motion`).

### Bundel & deploy fungsi

```bash
npm run bundel-fungsi   # esbuild: ../server/entriFungsi.ts -> supabase/functions/udcation/index.ts (di-commit)
npx supabase@2 functions deploy udcation --project-ref vefbdpocoxyddfwanmlj
```

Deploy butuh access token Supabase (`SUPABASE_ACCESS_TOKEN`, atau `npx supabase@2 login`). Alternatif tanpa token:
deploy dari dashboard Supabase atau lewat MCP Supabase (`deploy_edge_function`) memakai berkas bundel yang sama.
Bundel harus dibuat ulang setiap kali `platform/server/`, `platform/src/`, atau `platform/konten/` (termasuk `konten/game/*.json`) berubah.

### Migrasi `migrasi-02-server.sql`

Menambah tabel `soal_aktif`, `sesi_diagnostik`, dompet, dan fungsi rekam jawaban, serta **mencabut hak tulis siswa**
(insert/update/delete pada `jawaban`, `status_simpul`, dst.; HP hanya membaca miliknya, guru membaca kelasnya).
Terapkan **bersamaan** dengan deploy fungsi dan web: web lama masih menulis langsung ke database dan akan gagal
setelah migrasi; fungsi tanpa migrasi tidak punya tabelnya. Aman diulang.

Siswa tidak bisa membaca `soal_aktif` (tanpa kebijakan baca, `select` dicabut): `templat_id` + `seed` cukup untuk
membangun ulang kunci jawaban.

### Migrasi `migrasi-03-game.sql` (belum diterapkan ke remote)

Menambah tabel pilihan game `bangunan_milik`, `avatar`, `titah_klaim`, `event_klaim` (HP hanya membaca miliknya)
dan fungsi atomik `terapkan_aksi` (hanya `service_role`) untuk aksi bangun/naikkan/pakai/klaim. Sejauh ini hanya
diuji lokal (`npm run uji-rls`: skema baru, skema lama + migrasi, dan uji aksi serentak). Aman diulang.

### Urutan deploy layar game (belum dijalankan)

`migrasi-03-game.sql` dan fungsi versi baru belum ada di remote. Jalankan berurutan:

1. `supabase/migrasi-02-server.sql` (aman diulang),
2. `supabase/migrasi-03-game.sql`,
3. deploy fungsi `udcation` (bundel terbaru),
4. deploy web di Vercel.

Vercel membangun otomatis saat push ke cabang produksi, jadi gabungkan ke cabang itu hanya setelah langkah 1–3.

### CORS

Fungsi hanya mengizinkan origin `https://udcation.vercel.app` dan `http://localhost:5173`. Domain lain harus
ditambahkan ke `ORIGIN_SAH` di `../server/fungsi.ts`, lalu bundel dan deploy ulang.
