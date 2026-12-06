# Fondasi Server Game (Tahap 1) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Soal dibuat & dinilai di server, hadiah dasar (XP, bintang, material, Api Obor) ditulis hanya oleh server, web memakai server dengan penjaga sinyal.

**Architecture:** Logika inti murni di `platform/server/` (tanpa Deno/Supabase) dengan antarmuka `Gudang` (penyimpanan). Dua implementasi: `gudangMemori` (tes & mode demo) dan `gudangSupabase` (Edge Function). Satu Edge Function `udcation` dengan rute `soal`, `jawab`, `diagnostik`, `dompet`, dibundel esbuild jadi satu file JS. Penulisan atomik lewat fungsi SQL `rekam_jawaban`.

**Tech Stack:** TypeScript 5.9.3, vitest 3.2.4, esbuild (dari Vite), Supabase Edge Functions (Deno) + `npm:@supabase/supabase-js@2.49.4`, Postgres RLS.

**Spec:** `docs/superpowers/specs/2026-11-29-game-server-udcation-design.md`

## Global Constraints

- Kunci jawaban tidak pernah dikirim ke HP; HP hanya menerima `{soalId, teks}`.
- Semua tulisan `jawaban`, `status_simpul`, `dompet`, `soal_aktif`, `sesi_diagnostik` hanya oleh server; HP hanya BACA miliknya.
- Soal kedaluwarsa 30 menit; tidak bisa dijawab dua kali (kirim ulang `soalId` sama → hasil tersimpan, tanpa hadiah ganda); 1 jawaban per 2 detik per siswa.
- Sinyal putus → lapisan "Menunggu sinyal…", otomatis lanjut; tidak ada latihan offline, tidak ada hadiah susulan.
- Angka hadiah dari `platform/konten/game/hadiah.json`: XP 10×tingkat, 1 bintang, material jalur (2 + tingkat), +5 XP "belajar dari salah" (benar setelah pola salah di simpul yang sama), lancar +50 XP & +20 material.
- Material per jalur dari `platform/konten/game/material.json`: J01–J07 `bata`, J08–J10 `rempah`, J11–J12 `kayu`, J13–J14 `emas`, J15 `songket`.
- Api Obor: +1 per hari belajar (zona Asia/Jakarta); tetap menyala bila jeda ≤ 2 hari kosong; jeda lebih lama → mulai lagi dari 1.
- Lancar & remedi tetap aturan lama (10 jawaban latihan terakhir ≥ 0,9 & rata-rata < `targetDetik`; pola sama ≥ 2 dalam 5).

## Review Focus

1. **Kirim ulang karena sinyal** (`jawab` dengan `soalId` yang sudah dinilai) → hasil sama, hadiah tidak dobel → tes di Task 2 & 3.
2. **Siswa menulis langsung ke `dompet`/`jawaban` lewat API** → ditolak RLS → tes SQL Task 3.
3. **Soal milik siswa lain / kedaluwarsa / tidak ada** → galat jelas (`bukan-milikmu`, `kedaluwarsa`, `tidak-ada`), bukan crash → tes Task 2.
4. **Tes Pondasi terputus lalu dibuka lagi** → sesi yang sama dilanjutkan dari server → tes Task 2.
5. **Pergantian hari & jeda Api Obor** (belajar 23.59 lalu 00.01 WIB; jeda 2 vs 3 hari) → tes Task 1.

---

### Task 1: Pengaturan hadiah + `hadiah.ts`

**Files:** Create `platform/konten/game/hadiah.json`, `platform/konten/game/material.json`, `platform/server/hadiah.ts`, `platform/server/tanggal.ts`; Test `platform/test/hadiah.test.ts`

**Interfaces — Produces:**
```ts
type Material = "bata" | "kayu" | "emas" | "rempah" | "songket";
type Hadiah = { xp: number; bintang: number; material: Partial<Record<Material, number>> };
materialJalur(jalur: string): Material
hitungHadiah(i: { status: HasilCek["status"]; tingkat: number; jalur: string; belajarDariSalah: boolean; lancarBaru: boolean }): Hadiah
tanggalWIB(ms: number): string                        // "2026-11-29"
apiObor(sebelum: { nilai: number; terakhir: string | null }, hariIni: string): { nilai: number; terakhir: string }
```
- [ ] **Step 1: Tes** — benar tingkat 2 J07 → `{xp: 20, bintang: 1, material: {bata: 4}}`; pola/tak-dikenal → semua 0; belajarDariSalah benar → xp +5; lancarBaru → xp +50 & bata +20; J13 → emas; J15 → songket; `tanggalWIB` 2026-11-29T16:59Z → "2026-11-29", 17:00Z → "2026-11-30"; `apiObor({nilai:5, terakhir:"2026-11-27"}, "2026-11-29")` → 6; jeda 3 hari kosong (terakhir 11-25, hari ini 11-29) → 1; hari sama → tetap 5; `terakhir:null` → 1; validator: tiap jalur J01–J15 punya material.
- [ ] **Step 2:** FAIL → implementasi (JSON diimpor) → PASS. Commit `feat(server): aturan hadiah & api obor`.

### Task 2: Logika inti server + `gudangMemori`

**Files:** Create `platform/server/gudang.ts` (tipe), `platform/server/inti.ts`, `platform/server/gudangMemori.ts`; Test `platform/test/inti.test.ts`

**Interfaces — Produces (`gudang.ts`):**
```ts
type SoalAktif = { id: string; siswaId: string; templatId: string; seed: number; simpul: string; mode: "diagnostik"|"latihan"|"langkah"; sesiId: string | null; dibuat: number; hasil: HasilJawab | null };
type Dompet = { xp: number; bintang: number; bata: number; kayu: number; emas: number; rempah: number; songket: number; apiObor: number; terakhirBelajar: string | null };
interface Gudang {
  simpanSoal(s: SoalAktif): Promise<void>; ambilSoal(id: string): Promise<SoalAktif | null>;
  jawabanTerakhir(siswaId: string): Promise<number | null>;                  // ms waktu jawaban terakhir
  riwayatSimpul(siswaId: string, simpul: string, n: number): Promise<{ benar: boolean; detik: number; polaId: string | null }[]>;
  dompet(siswaId: string): Promise<Dompet>;
  sesi(siswaId: string, jalur: string): Promise<{ id: string; state: unknown } | null>;
  simpanSesi(id: string, siswaId: string, jalur: string, state: unknown, selesai: boolean): Promise<void>;
  rekam(r: { soalId: string; siswaId: string; kelasId: string; baris: BarisJawabanServer; hasil: HasilJawab; dompetBaru: Dompet; status: { simpul: string; status: Status; sumber: "diagnostik"|"latihan" }[] }): Promise<"ok" | "sudah-dijawab">;  // atomik
}
```
**Produces (`inti.ts`):**
```ts
type HasilJawab = { status: HasilCek["status"]; polaId: string | null; umpan: { sebut: string; tunjukkan: string } | null;
  jatuhDi: number | null; hadiah: Hadiah; dompet: Dompet; lancar: boolean; remedi: boolean;
  berikut: { soalId: string; teks: string; simpul: string } | null; ringkasan: Record<string, Status> | null };
type Galat = { galat: "tidak-ada" | "bukan-milikmu" | "kedaluwarsa" | "terlalu-cepat" | "bukan-siswa" | "simpul-tak-dikenal" };
buatInti(g: Gudang, opsi?: { sekarang?: () => number; acak?: () => number; idBaru?: () => string }) => {
  soalBaru(siswa: { id: string; kelasId: string }, simpul: string, mode: "latihan" | "langkah"): Promise<{ soalId: string; teks: string; simpul: string } | Galat>;
  jawab(siswa: { id: string; kelasId: string }, soalId: string, isi: { teks?: string; langkah?: string[] }, detik: number): Promise<HasilJawab | Galat>;
  diagnostikMulai(siswa, jalur: string): Promise<{ soalId: string; teks: string; simpul: string; nomor: number } | Galat>;  // lanjut sesi terbuka bila ada
}
```
Penilaian memakai `buatSoal`/`cekJawaban`/`cekLangkah`/`POLA_LANGKAH`/`mulaiDiagnostik`/`catat`/`ringkasan`/`perluRemedi`/`sudahLancar` (pindahkan `sudahLancar` ke `platform/server/latihan.ts`, web mengimpornya dari sana).
- [ ] **Step 1: Tes** (gudangMemori, `sekarang` & `acak` palsu): soalBaru mengembalikan teks tanpa kunci (JSON hasil tidak memuat `kunci`/`pola`); jawab benar → hadiah sesuai Task 1 & dompet bertambah; jawab ulang soalId sama → hasil identik & dompet tidak bertambah lagi; soal siswa lain → `bukan-milikmu`; > 30 menit → `kedaluwarsa`; jawaban < 2 detik setelah sebelumnya → `terlalu-cepat`; simpul tak dikenal → `simpul-tak-dikenal`; pola salah lalu benar di simpul sama → `belajarDariSalah` (+5 XP); 10 benar cepat → `lancar: true` & status `kuasai` direkam; 2 pola sama dalam 5 → `remedi: true`; mode langkah dinilai `cekLangkah`; diagnostik: mulai → jawab berantai sampai `berikut: null` & `ringkasan` terisi & status direkam `sumber: diagnostik`; mulai lagi di tengah → `soalId` lanjut sesi yang sama (nomor bertambah, bukan 1).
- [ ] **Step 2:** FAIL → implementasi → PASS; `npm test` seluruh `platform` hijau. Commit `feat(server): logika inti soal/jawab/diagnostik`.

### Task 3: Basis data — tabel, RLS, `rekam_jawaban`

**Files:** Create `platform/web/supabase/migrasi-02-server.sql`; Modify `platform/web/supabase/skema.sql` (gabungkan), `platform/web/supabase/uji-rls.sql`, `platform/web/supabase/uji-lokal.sh`

- [ ] **Step 1: Tes SQL dulu** (tambahkan ke `uji-rls.sql`): siswa `insert/update` ke `dompet`, `jawaban`, `status_simpul`, `soal_aktif` → gagal/0 baris; siswa baca `dompet` miliknya 1 baris, milik lain 0; `rekam_jawaban` (dipanggil sebagai `service_role`) dua kali dengan soal sama → panggilan kedua `sudah-dijawab` dan `dompet.xp` tidak berubah; guru tetap bisa baca `jawaban` kelasnya.
- [ ] **Step 2:** FAIL (`npm run uji-rls`) → tulis migrasi: tabel `soal_aktif(id uuid pk, siswa_id, templat_id, seed bigint, simpul, mode, sesi_id uuid null, dibuat timestamptz, hasil jsonb null)`, `sesi_diagnostik(id, siswa_id, jalur, state jsonb, selesai bool, diperbarui)`, `dompet(siswa_id pk, xp, bintang, bata, kayu, emas, rempah, songket int default 0, api_obor int default 0, terakhir_belajar date null)`; RLS baca-milik-sendiri; `drop policy` tulis siswa pada `jawaban` & `status_simpul`; fungsi `rekam_jawaban(p jsonb) returns text` (security definer, `execute` hanya `service_role`): `update soal_aktif set hasil = … where id = … and hasil is null` → 0 baris = `'sudah-dijawab'`; lalu insert `jawaban`, upsert `dompet` (nilai baru dari `p`), upsert `status_simpul` → `'ok'`. Stub lokal: tambah peran `service_role`. → PASS.
- [ ] **Step 3:** Terapkan migrasi ke proyek Supabase `udcation` (`apply_migration`), jalankan uji RLS jarak jauh dalam transaksi yang di-rollback → `RLS: LULUS`; `get_advisors security` tanpa temuan baru selain yang sudah dikenal. Commit `feat(db): tabel server game & rekam_jawaban`.

### Task 4: Edge Function `udcation` + `gudangSupabase` + bundel

**Files:** Create `platform/server/gudangSupabase.ts`, `platform/server/fungsi.ts` (router HTTP murni: `tangani(req: Request, deps) => Promise<Response>`), `platform/web/scripts/bundel-fungsi.mjs`, `platform/web/supabase/functions/udcation/index.ts` (keluaran bundel, di-commit); Test `platform/test/fungsi.test.ts`

**Interfaces — Produces:** rute `POST /udcation/soal {simpul, mode}`, `POST /udcation/jawab {soalId, teks?|langkah?, detik}`, `POST /udcation/diagnostik {jalur}`, `GET /udcation/dompet`; JWT dari header `Authorization`; tanggapan JSON; galat → HTTP 400 dengan `{galat}`; tanpa login → 401; CORS untuk `https://udcation.vercel.app` & `http://localhost:5173`.
- [ ] **Step 1: Tes `tangani`** dengan gudangMemori & `ambilPengguna` palsu: tanpa token → 401; rute tak dikenal → 404; `OPTIONS` → 204 + header CORS; `soal` → 200 `{soalId, teks}`; galat inti → 400.
- [ ] **Step 2:** FAIL → implementasi `fungsi.ts` & `gudangSupabase.ts` (service role dari `Deno.env`, `rekam` memanggil `rpc('rekam_jawaban')`) → PASS. `bundel-fungsi.mjs`: esbuild `entry platform/server/entriFungsi.ts`, `format: esm`, `platform: neutral`, `bundle`, `minify`, `external: ['npm:*']` → `supabase/functions/udcation/index.ts`; `npm run bundel-fungsi` sukses.
- [ ] **Step 3: Deploy** — minta pemilik menyimpan Supabase Personal Access Token lewat `request_credential` untuk `api.supabase.com` (Bearer), lalu `npx supabase@2 functions deploy udcation --project-ref vefbdpocoxyddfwanmlj` (token dummy di env, proxy menyuntik yang asli). Bila ditolak: deploy lewat `deploy_edge_function` (file hasil bundel). Uji asap: `curl` tanpa token → 401. Commit `feat(server): edge function udcation`.

### Task 5: Web memakai server + penjaga sinyal

**Files:** Create `platform/web/src/data/layanan.ts` (tipe), `platform/web/src/data/layananServer.ts`, `platform/web/src/data/layananDemo.ts` (inti + gudangMemori di browser, dimuat `import()` dinamis), `platform/web/src/sinyal.ts`, `platform/web/src/PenjagaSinyal.tsx`; Modify `src/konteks.tsx`, `src/siswa/{Diagnostik,Latihan,Hasil,Beranda}.tsx`, `src/App.tsx`; Test `platform/web/test/sinyal.test.ts`, `platform/web/e2e/siswa.e2e.ts`

**Interfaces — Produces:**
```ts
interface Layanan { soalBaru(simpul: string, mode: "latihan"|"langkah"): Promise<SoalTampil>; jawab(soalId: string, isi: { teks?: string; langkah?: string[] }, detik: number): Promise<HasilJawab>;
  diagnostikMulai(jalur: string): Promise<SoalTampil & { nomor: number }>; dompet(): Promise<Dompet> }
denganSinyal<T>(fn: () => Promise<T>, saatPutus: (putus: boolean) => void, opsi?: { batasMs?: number; jeda?: number[] }): Promise<T>  // ulang terus; batas 8000 ms; jeda 1s,2s,4s,8s lalu 8s
```
- [ ] **Step 1: Tes sinyal** — fn gagal 2× lalu berhasil → hasil dikembalikan, `saatPutus(true)` lalu `saatPutus(false)`; fn menggantung > batas → dianggap putus & diulang; galat HTTP 400 (`{galat}`) **tidak** diulang (dilempar).
- [ ] **Step 2: E2E demo** — alur siswa lama tetap lulus melalui `layananDemo`; tambahan: `page.evaluate(() => (window as any).__udcationPutus = true)` lalu Periksa → teks "Menunggu sinyal" tampil; set `false` → umpan tampil, satu baris jawaban saja (cek lewat jumlah riwayat demo); header menampilkan XP & bata dari `dompet()`.
- [ ] **Step 3:** FAIL → implementasi; `penilai.ts` hanya dipakai `layananDemo` (bundel produksi tidak lagi mengimpor templat di jalur utama — cek `vite build` chunk utama tidak memuat `T-J07-01-A`). → PASS; `npm test && npm run cek && npm run e2e`. Commit `feat(web): latihan & diagnostik lewat server, penjaga sinyal`.

### Task 6: Rilis & dokumentasi

**Files:** Modify `platform/web/README.md`, `platform/README.md`, `CLAUDE.md`

- [ ] **Step 1:** Push; deploy Vercel produksi dari commit terbaru (seperti sebelumnya); `web_fetch_vercel_url` halaman `/` → 200.
- [ ] **Step 2:** README: arsitektur server, cara bundel & deploy fungsi, cara mengubah `konten/game/*.json`. Commit & push.
