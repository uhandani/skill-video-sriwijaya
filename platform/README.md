# Platform UDcation — mesin & konten (tahap konten)

Mesin murni TypeScript (tanpa UI/server) untuk platform belajar numerasi & literasi UDcation:
baca jawaban siswa → cocokkan pola salah → feedback 3 lapis → profil salah → diagnostik adaptif.

Desain: `../docs/superpowers/specs/2026-11-23-platform-udcation-design.md` ·
Rencana: `../docs/superpowers/plans/2026-11-23-platform-udcation-konten.md`

## Perintah

```bash
npm install
npm test          # semua tes (mesin + validator konten, 200 seed per templat)
npm run cek       # tsc --noEmit
npm run verifikasi  # ekspor 20 soal/templat, hitung ulang kunci dengan Python
```

## Struktur

| Path | Isi |
|---|---|
| `src/pecahan.ts` | bilangan rasional (`pec`, `tambah`, `kali`, …) |
| `src/baca.ts` | baca ketikan siswa: `0,5`, `½`, `1 1/2`, `-3/4`; tandai `belumSederhana` |
| `src/ekspresi.ts` | parser ekspresi (`2x`, `ma`, `v²`, `√(2E/m)`) & `setara()` numerik |
| `src/templat.ts` | tipe `Templat`, `buatSoal(templat, seed)`, `samaJawaban` |
| `src/cek.ts` | `cekJawaban(soal, teks)` → `benar` / `pola` (+`polaId`) / `tak-dikenal` / `tak-terbaca` |
| `src/langkah.ts` | mode per langkah untuk persamaan: `cekLangkah(awal, langkah[], "x", POLA_LANGKAH)` |
| `src/diagnostik.ts` | tes adaptif: `mulaiDiagnostik` → `simpulBerikut` / `catat` → `ringkasan` (Kuasai/Rapuh/Bolong, titik mulai) |
| `src/profil.ts` | profil salah, `perluRemedi` (pola sama ≥ 2× dalam 5), `polaDominan`, `laporanKumpulan` |
| `konten/peta.json` | peta Tangga Pondasi J01–J15 (80 simpul, prasyarat, fase, target detik) |
| `konten/pola-salah.json` | pola salah + teks feedback `sebut` & `tunjukkan` (+ sumber) |
| `konten/templat/` | templat soal berparameter: J07 pecahan, J12 persamaan, J13 ubah rumus |
| `konten/pola-langkah.ts` | pola salah per langkah (mode C) |
| `konten/modul/` | modul per simpul J07, J12, J13 |
| `riset/` | riset soal (Kumon, AKM, Gradient, miskonsepsi) & riset gamifikasi |
| `verify/cek_kunci.py` | verifikasi independen kunci jawaban |

## Menambah konten

1. Simpul baru → `konten/peta.json` (Ki Hajar).
2. Templat → `konten/templat/jXX-*.ts`, daftarkan di `konten/templat/index.ts`. Pakai `unik()` dari
   `bantu.ts` supaya kunci ≠ jawaban pola (Sultan Agung / Habibie).
3. Tiap `polaId` baru → `konten/pola-salah.json` dengan `sebut` & `tunjukkan` (Kartini).
4. Modul → `konten/modul/<idSimpul>.md`, sebut id templat dalam backtick; tambahkan jalur ke
   `JALUR_PENUH` di `test/konten.test.ts`.
5. `npm test && npm run verifikasi` (Dewi Sartika). Untuk pola teks soal baru, tambahkan pembacanya di
   `verify/cek_kunci.py`.

## Server game

Pembuatan soal, penilaian, dan hadiah dijalankan di server (Supabase Edge Function `udcation`), bukan di HP.
Kunci jawaban tidak pernah dikirim ke browser. Kode ada di `server/` (murni TypeScript, tanpa Node built-in,
jadi jalan di browser dan Deno):

| Berkas | Peran |
|---|---|
| `server/inti.ts` | logika inti: `soalBaru`, `jawab`, `diagnostikMulai` (dibuat lewat `buatInti(gudang)`) |
| `server/gudang.ts` | antarmuka penyimpanan (`Gudang`), tipe `SoalAktif`, `Dompet` |
| `server/gudangMemori.ts` | gudang di memori: untuk tes dan mode demo web |
| `server/gudangSupabase.ts` | gudang di Postgres; klien Supabase disuntikkan, tidak mengimpor supabase-js |
| `server/fungsi.ts` | router HTTP murni (`tangani`): `GET /dompet`, `/profil`, `/klasemen`, `POST /soal`, `/jawab`, `/diagnostik`, `/duel`, `/aksi`, CORS, batas body |
| `server/entriFungsi.ts` | titik masuk Deno; satu-satunya berkas yang menyentuh `Deno` dan supabase-js (dikecualikan dari `tsconfig`) |
| `server/hadiah.ts` | aturan hadiah (XP, bintang, material) dan Api Obor |
| `server/manfaat.ts` | bonus bangunan Kerajaanku per jawaban benar |
| `server/duel.ts` | Duel Cepat 60 Detik: soal, poin, combo, batas waktu |
| `server/klasemen.ts` | peringkat kelas (XP sejak Senin, duel hari ini), nama dipendekkan |
| `server/peti.ts` | isi Peti Harta Harian (ditentukan siswa + tanggal, bukan acak ulang) |
| `server/tanggal.ts` | tanggal zona WIB (UTC+7) |
| `server/latihan.ts` | aturan "lancar" (10 jawaban terakhir, akurasi >= 0,9, rata-rata detik < target) |
| `server/kontenGame.ts` | membaca `konten/game/*.json` + `validasiKonten` |
| `server/profilGame.ts` | keadaan game turunan (`susunProfil`, `titahHari`) |
| `server/aksi.ts` | validasi aksi (`bacaAksi`) dan rencana perubahan (`rencanaAksi`) |

Cara bundel, deploy, dan sambungan dari web: lihat `web/README.md`.

### Mengubah angka hadiah & material

Angka ada di `konten/game/`:

- `hadiah.json`: `xpPerTingkat` (XP = ini x tingkat soal), `bintangBenar`, `materialDasar` (material = ini + tingkat),
  `bonusBelajarDariSalahXp`, `lancar.xp` dan `lancar.material` (bonus saat simpul baru lancar),
  `apiObor.maksJedaHariKosong` (hari kosong yang masih boleh sebelum Api Obor padam),
  `sakti` (berapa benar beruntun, kali XP, jeda menit sebelum combo putus).
- `duel.json`: lama duel, poin, bonus combo, simpul yang dipakai.
- `peti.json`: berapa Titah harus selesai (`titahPerlu`) dan bobot + isi tiap peti. Tidak ada pembelian apa pun.
- `material.json`: peta jalur ke jenis material (`J01`..`J15` -> `bata`, `rempah`, `kayu`, `emas`, `songket`).

Setelah mengubah JSON: `npm test`, lalu **bundel ulang dan deploy ulang fungsi** (esbuild menyisipkan JSON ke
dalam bundel, jadi fungsi yang sudah ter-deploy tidak ikut berubah): `cd web && npm run bundel-fungsi`, lalu deploy
seperti di `web/README.md`.

## Layar game (Jejak Nusantara, Babak 1)

### Isi: `konten/game/*.json`

| Berkas | Isi |
|---|---|
| `kerajaan.json` | 6 kerajaan: jalur yang dimiliki, tokoh penjaga, peninggalan (jumlah keping, fakta, sumber, `konon`) |
| `tokoh.json` | koleksi tokoh: kategori, tingkat, syarat, fakta, sumber, `konon` |
| `bangunan.json` | bangunan di Kerajaanku: biaya material dan syarat per level, `manfaat` per level |
| `jurus.json` | jurus & dialog bos untuk tiap pola salah di `pola-salah.json` (rekaan game; tes menjaga lengkap) |
| `avatar.json` | pakaian & bingkai beserta syaratnya |
| `gelar.json` | gelar berurutan menurut `xpMin` |
| `titah.json` | daftar Titah Raja harian: jenis, target, hadiah |
| `event.json` | event: rentang tanggal WIB (inklusif), jalur, tingkat poin dan hadiah |
| `hadiah.json`, `material.json` | angka hadiah belajar (lihat di atas) |

`syarat` bernilai `null` (bebas) atau objek berisi `kerajaan` (menyala), `dikuasai`, `gelar` (minimal), atau
`event` (tingkat terakhirnya sudah diklaim); semua kunci yang diisi harus terpenuhi.

### Menambah bangunan, tokoh, atau event

- Bangunan: tambah objek di `bangunan.json` (`id`, `nama`, `ikon`, 1–3 `level`; database membatasi level 3).
  Pulau hanya punya 9 petak.
- Tokoh: tambah di `tokoh.json`; `fakta` dan `sumber` wajib, klaim yang belum pasti `konon: true`.
  Tokoh penjaga kerajaan selalu terbuka saat kerajaannya dikuasai (`syarat`-nya diabaikan).
- Event: tambah di `event.json` dengan `poin` tingkat yang naik. Pakaian/tokoh hadiah event harus punya
  `syarat: { "event": "<id>" }` dan dicantumkan di tingkat terakhir (validator tidak memeriksa pasangan ini).
- Jangan mengganti `id` yang sudah dipakai: pilihan dan klaim siswa disimpan menurut `id`.

`npm test` memvalidasi isi (id ganda, rujukan tak dikenal, fakta/sumber kosong, tanggal, hadiah, dll.; sebagian tes
juga mengunci isi Babak 1, jadi sesuaikan bila sengaja berubah). Lalu bundel & deploy ulang fungsi; web ikut
membaca JSON ini, jadi perlu dibangun ulang juga.

### Aturan turunan

Yang disimpan hanya pilihan siswa (bangunan, avatar, klaim Titah & event). Sisanya dihitung server tiap kali
(gudang Supabase membaca paling banyak 5.000 jawaban benar terbaru):

- Kerajaan **menyala** bila minimal separuh simpul jalurnya berstatus `kuasai`; **dikuasai** bila semuanya.
- **Keping**: tiap jawaban benar pada templat tingkat >= 4 memberi 1 keping untuk kerajaan pemilik jalurnya.
  Keping mengisi peninggalan berurutan; kelebihannya dibuang.
- **Titah**: 3 per hari (jenis `benar`, `simpul`, `langkah`), dipilih dari hash `siswaId|tanggal`; kemajuan
  dihitung dari jawaban benar hari itu dan berganti pukul 00.00 WIB.
- **Poin event**: jawaban benar pada jalur event dalam rentang tanggalnya. Klaim hanya selama event aktif.
- **Gelar** dari XP; **kemakmuran** = 10 x jumlah level bangunan + 5 x tokoh terbuka + 20 x peninggalan utuh.

### Rute

- `GET /udcation/profil` → `ProfilGame` (tanggal dari jam server).
- `POST /udcation/aksi` → `{ profil }` atau `400 { galat }`. Body: `{jenis:"bangun", bangunan, petak}`,
  `{jenis:"naikkan", bangunan}`, `{jenis:"pakai", pakaian?, bingkai?}`, `{jenis:"klaim-titah", titah}`,
  `{jenis:"klaim-event", event, tingkat}` (`tingkat` mulai dari 0). Ditulis atomik lewat `terapkan_aksi`,
  sehingga ketukan ganda tidak memotong material dua kali.

`web/supabase/migrasi-03-game.sql` dan fungsi versi baru **belum diterapkan/di-deploy ke remote**; urutannya ada
di `web/README.md`.

## Aplikasi web

Prototipe uji coba kelas ada di `web/` — lihat `web/README.md`.

## Tim agen

Panggil skill dengan nama: `/gajahmada-koordinator`, `/kihajar-kurikulum`, `/malahayati-riset-soal`,
`/sultanagung-bank-soal-mtk`, `/habibie-fisika`, `/kartini-literasi-modul`, `/dewisartika-penguji`,
`/djuanda-developer`, `/radensaleh-kreatif-game`.
