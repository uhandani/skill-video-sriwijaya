# UDcation Web v2 — Game "Jejak Nusantara" dengan Ekonomi di Server (Opsi B)

Tanggal: 2026-11-29 · Status: menunggu persetujuan · Dasar: `2026-11-27-gamifikasi-nusantara-gdd.md`,
kanvas desain UDcation (12 layar), prototipe web `platform/web` (online di udcation.vercel.app).

## 1. Kenapa
Pemilik ingin desain game (avatar, kerajaan, peta, tokoh, misteri, event, liga) masuk ke web, dengan
**hadiah, peringkat, dan kunci jawaban yang tidak bisa dicurangi** (persiapan liga antar-kelas & langganan),
dan **mudah diubah** bila desain berubah.

## 2. Keputusan pemilik
- **Opsi B**: soal dibuat & dinilai di server; kunci tidak pernah dikirim ke HP; semua hadiah ditulis server.
- **Sinyal putus saat latihan → berhenti & menunggu sinyal** (tidak ada latihan offline, tidak ada hadiah susulan).
- Isi game **berbasis file pengaturan JSON**, bukan tertulis di kode.

## 3. Tujuan / bukan tujuan / anti-tujuan
**Tujuan**: server sebagai satu-satunya sumber kebenaran untuk jawaban, status simpul, dan ekonomi; layar game
sesuai kanvas: Lobby, Latihan duel, Hasil Tes Pondasi, Peta Babak 1, Kartu Tokoh, Hadiah, Avatar, Kerajaanku,
Misteri & Museum, Event (contoh Kartini), Titah Raja, Api Obor.
**Bukan sekarang**: Liga antar-kelas & Sayembara (butuh fondasi ini dulu), Lontar Musim, langganan/pembayaran,
babak 2–4, 12 tokoh tambahan (menunggu aset).
**Anti-tujuan**: siswa bisa menambah material/XP sendiri; jawaban dinilai dua kali; hadiah tanpa belajar;
hadiah acak berbayar; latihan terlihat "macet" tanpa penjelasan saat sinyal putus.

## 4. Arsitektur
- **Supabase Edge Functions (Deno)** menjalankan mesin TypeScript yang sudah ada (`platform/src`, `platform/konten`)
  apa adanya — tidak perlu Next.js; web tetap di Vercel.
- Fungsi:
  - `soal` — `POST {simpul, mode}` → server memilih templat + **seed acak server**, menyimpan baris `soal_aktif`
    (siswa, templat, seed, simpul, mode, kedaluwarsa 30 menit), mengembalikan `{soalId, teks}` saja.
  - `jawab` — `POST {soalId, jawaban | langkah[], detik}` → memuat soal milik siswa yang belum dijawab, membangun ulang
    soal dari templat+seed, menilai (`cekJawaban` / `cekLangkah`), lalu dalam **satu transaksi SQL**: simpan `jawaban`,
    tandai soal dijawab, hitung & beri hadiah, perbarui status simpul (lancar/remedi), Titah, Api Obor, event.
    Mengembalikan `{status, umpan, hadiah, lancar, remedi}`.
  - `diagnostik` — sesi Tes Pondasi di server (`sesi_diagnostik.state jsonb`), memakai `mulaiDiagnostik/catat/ringkasan`.
  - `aksi` — aksi game yang memakai sumber daya: bangun/naikkan bangunan, pasang peninggalan, ganti avatar,
    klaim hadiah event; validasi biaya & syarat dari file pengaturan.
- **Hitungan hadiah** di satu modul murni `game/hadiah.ts` (dites unit), dipakai fungsi server. Contoh awal (bisa diubah di JSON):
  benar → XP 10×tingkat, 1 bintang, material jalur (2 + tingkat); soal kembar benar setelah pola salah → +5 XP "belajar dari salah";
  simpul lancar → +50 XP & bonus material; soal tingkat ≥ 4 benar → 1 kepingan misteri kerajaan itu (deterministik, bukan acak).
- **Batas wajar**: 1 jawaban/2 detik per siswa, soal kedaluwarsa 30 menit, soal tak bisa dijawab dua kali.

## 5. Data (Supabase, RLS: siswa hanya BACA miliknya; tulis hanya oleh fungsi server)
`soal_aktif`, `sesi_diagnostik`, `dompet` (xp, bintang, bata, kayu, emas, rempah, songket, api_obor, terakhir_belajar),
`bangunan_milik` (bangunan, level, petak), `koleksi_tokoh` (tokoh, level), `peninggalan` (relik, keping, utuh),
`avatar` (pakaian, bingkai), `titah_harian` (tanggal, isi jsonb), `event_progres` (event, poin, klaim jsonb).
Tabel lama `jawaban`, `status_simpul`: penulisan dari HP **dicabut**; hanya fungsi server.

## 6. File pengaturan game (`platform/konten/game/`)
`kerajaan.json` (babak → kerajaan → jalur, simpul, tokoh penjaga, peninggalan), `material.json` (jalur → material),
`bangunan.json` (biaya per level, syarat kerajaan/gelar, gambar), `tokoh.json` (tingkat, kekuatan, syarat, sumber fakta),
`avatar.json` (pakaian & syarat), `titah.json` (kumpulan titah harian), `gelar.json`, `event.json` (tanggal, mata uang,
jalur hadiah), `hadiah.json` (angka-angka hadiah). Divalidasi tes (id unik, gambar ada, biaya wajar, rujukan sah).
Mengubah desain = mengedit JSON / mengganti gambar di `platform/web/public/aset/`.

## 7. Web
- Pintu data baru `src/data/server.ts` (memanggil fungsi server) menggantikan penilaian di klien; `penilai.ts` tak lagi
  memuat kunci di bundle produksi (hanya teks dari server).
- **Penjaga sinyal**: bila panggilan gagal/lebih dari 8 detik → lapisan "Menunggu sinyal…" dengan tokoh, otomatis lanjut
  saat tersambung; jawaban yang sedang dikirim dicoba ulang dengan `soalId` sama (idempoten, tidak dobel).
- Layar baru/ubahan mengikuti kanvas, aset dari `public/aset/`.
- **Mode demo** tetap ada: memakai implementasi "server palsu" di memori dengan logika fungsi yang sama.

## 8. Uji
Unit: `hadiah.ts`, validator pengaturan, handler fungsi dengan DB palsu. SQL: RLS (siswa tak bisa menulis dompet,
jawaban, status), transaksi hadiah atomik, soal tak bisa dijawab dua kali. E2E (demo): lobby → latihan → hadiah →
bangun di Kerajaanku; offline → lapisan menunggu sinyal → lanjut.

## 9. Tahap kerja (dua rencana)
1. **Fondasi server**: tabel & RLS, fungsi `soal`/`jawab`/`diagnostik`, hadiah dasar (XP, bintang, material, Api Obor),
   web pindah ke server + penjaga sinyal. (Web tetap bisa dipakai uji coba setelah tahap ini.)
2. **Layar game**: lobby, avatar, Kerajaanku, peta, kartu, misteri & museum, Titah, hadiah, event Kartini.

## 10. Diserahkan ke pembangun
Detail angka hadiah awal, susunan petak pulau, teks UI kecil, animasi.
