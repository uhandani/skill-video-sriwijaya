# Layar Game Jejak Nusantara (Tahap 2) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Layar game Babak 1 berjalan di web (mode demo dan server), dengan isi dari JSON dan ekonomi tetap di server:
- Lobby, Titah Raja, Peta Babak 1, Hadiah, Kerajaanku, Avatar, Koleksi Tokoh, Misteri & Museum, Event Kartini.

**Architecture:**
- Isi game ada di `platform/konten/game/*.json` dan dibaca oleh `platform/server/kontenGame.ts`, lengkap dengan validasi.
- Keadaan game **diturunkan** di server dari data yang sudah ada, oleh fungsi murni di `platform/server/profilGame.ts`:
  - kerajaan menyala dihitung dari status simpul;
  - kepingan peninggalan dihitung dari jawaban benar;
  - tokoh, gelar, Titah dan poin event juga dihitung, bukan disimpan.
- Yang **ditulis** hanya pilihan siswa yang memakai sumber daya: bangunan, avatar, klaim Titah, klaim event.
  - Penulisan lewat `inti.aksi` → `Gudang.terapkanAksi` (SQL atomik `terapkan_aksi`).
- Rute baru: `GET /udcation/profil` dan `POST /udcation/aksi`.

**Tech Stack:** TypeScript 5.9.3, vitest 3.2.4, React + react-router (web), Playwright (e2e), Postgres 16 lokal untuk `uji-rls`, esbuild bundel fungsi.

**Spec:** `docs/superpowers/specs/2026-11-29-game-server-udcation-design.md` (§9.2), dasar `docs/superpowers/specs/2026-11-27-gamifikasi-nusantara-gdd.md`.

## Global Constraints

- Semua hadiah dan aksi divalidasi dan ditulis server. HP hanya membaca miliknya. Kunci jawaban tidak pernah dikirim ke HP.
- Isi game berbasis JSON. Mengubah desain berarti mengedit `platform/konten/game/*.json`, tanpa mengubah kode.
- Belajar adalah satu-satunya bahan bakar:
  - tidak ada mata uang berbayar, gacha, atau hadiah acak;
  - pilihan Titah harian deterministik (hash `siswaId|tanggal`).
- Kepingan peninggalan: soal **tingkat ≥ 4 benar** memberi 1 kepingan untuk kerajaan pemilik jalur simpul itu (deterministik).
- Gelar urut: Cantrik → Jajar → Bekel → Demang → Tumenggung → Patih → Mahapatih.
- Babak 1: Kutai, Tarumanagara, Sriwijaya, Mataram Kuno, Singhasari, Majapahit.
- Fakta tokoh dan peninggalan wajib punya `sumber`. Klaim yang belum pasti diberi `konon: true` dan ditampilkan dengan label "konon".
- Remote Supabase **tidak disentuh** (keputusan pemilik). Migrasi hanya ditulis dan diuji lokal (`npm run uji-rls`).
- Tanpa aset gambar baru di git. Gunakan emoji/CSS dulu; gambar pixel menyusul.
- Bahasa UI: Indonesia.

## Review Focus

1. **Aksi dikirim dua kali** (ketuk ganda "Bangun"/"Klaim") → material terpotong sekali; klaim kedua → `sudah`. Tes di Task 3 & 4.
2. **Material kurang atau syarat belum terpenuhi** → galat jelas (`material-kurang`, `syarat-belum`), dompet tidak berubah, tidak minus. Tes Task 3 & 4.
3. **Pergantian hari WIB** → Titah baru muncul pukul 00.00 WIB; klaim kemarin tidak menghalangi hari ini. Tes Task 2.
4. **Event di luar tanggal** → tidak bisa diklaim (`event-tidak-aktif`), layar menampilkan jadwal. Tes Task 3.
5. **Petak sudah terisi / bangunan sudah ada** → `petak-terisi` / `sudah-dibangun`, bukan crash atau timpa. Tes Task 3 & 4.

---

### Task 1: Isi game (JSON) + `kontenGame.ts` + validator

**Files:**
- Create in `platform/konten/game/`: `kerajaan.json`, `tokoh.json`, `bangunan.json`, `avatar.json`, `gelar.json`, `titah.json`, `event.json`
- Create `platform/server/kontenGame.ts`
- Test: `platform/test/kontenGame.test.ts`

**Interfaces — Produces:**
```ts
export type Syarat = { kerajaan?: string; dikuasai?: string; gelar?: string; event?: string } | null;
export type Peninggalan = { id: string; nama: string; keping: number; fakta: string; sumber: string; konon: boolean };
export type Kerajaan = { id: string; nama: string; babak: string; jalur: string[]; tokoh: string; peninggalan: Peninggalan[] };
export type Tokoh = { id: string; nama: string; kategori: string; tingkat: "perunggu"|"perak"|"emas"|"legenda"; syarat: Syarat; fakta: string; sumber: string; konon: boolean };
export type LevelBangunan = { biaya: Partial<Record<Material, number>>; syarat: Syarat };
export type Bangunan = { id: string; nama: string; ikon: string; level: LevelBangunan[] }; // level[0] = level 1
export type Pakaian = { id: string; nama: string; daerah: string; ikon: string; syarat: Syarat };
export type Gelar = { id: string; nama: string; xpMin: number };
export type JenisTitah = "benar" | "simpul" | "langkah";
export type Titah = { id: string; jenis: JenisTitah; target: number; teks: string; hadiah: { xp?: number; material?: Partial<Record<Material, number>> } };
export type TingkatEvent = { poin: number; hadiah: { xp?: number; material?: Partial<Record<Material, number>> }; pakaian?: string; tokoh?: string };
export type EventGame = { id: string; nama: string; mulai: string; selesai: string; jalur: string[]; tingkat: TingkatEvent[] }; // tanggal WIB "YYYY-MM-DD", inklusif
export const PETAK = 9; // pulau 3×3, petak 0..8
export function konten(): { kerajaan: Kerajaan[]; tokoh: Tokoh[]; bangunan: Bangunan[]; pakaian: Pakaian[]; bingkai: Pakaian[]; gelar: Gelar[]; titah: Titah[]; event: EventGame[] };
export function kerajaanJalur(jalur: string): Kerajaan | null;
export function validasiKonten(k: ReturnType<typeof konten>): string[]; // daftar galat; [] = sah
```
Arti `Syarat`:
- `kerajaan`: kerajaan itu menyala.
- `dikuasai`: kerajaan itu dikuasai penuh.
- `gelar`: gelar minimum.
- `event`: tingkat event tercapai. Diperiksa di Task 2.

- [ ] **Step 1: Tulis isi JSON.**
  - `kerajaan.json`: babak `B1` "Nusantara Kuno". Pemetaan jalur:
    - kutai J01,J02,J03
    - tarumanagara J04,J05
    - sriwijaya J06,J07
    - mataram-kuno J08,J09
    - singhasari J10
    - majapahit J11,J12
  - Tiap kerajaan: 2 peninggalan (total 12, `keping` 4–6) dan 1 tokoh penjaga. Penjaga:
    - mulawarman
    - purnawarman
    - balaputradewa
    - samaratungga
    - kertanagara
    - gajah-mada
  - `tokoh.json`: 6 penjaga di atas, ditambah:
    - kartini `{event:"kartini"}`
    - sultan-agung, malahayati, habibie `{gelar:"bekel"}`
    - ki-hajar `{gelar:"demang"}`
  - Fakta 1–2 kalimat dengan `sumber` (judul buku/situs museum/prasasti). Yang tidak pasti diberi `konon: true`.
  - `bangunan.json`: lumbung, pendopo, pasar, pelabuhan, candi, keraton, masing-masing 3 level.
    - Lumbung lv1 = `{bata:20, kayu:15}`.
    - Keraton lv1 = `{emas:200, songket:80}` + `{gelar:"tumenggung"}`.
    - Pasar lv3 syarat `{kerajaan:"mataram-kuno"}`.
    - Biaya naik per level.
    - Ikon berupa emoji.
  - `avatar.json`:
    - `{ pakaian: [...6], bingkai: [...3] }`
    - 6 pakaian daerah, 2 di antaranya tanpa syarat. Salah satunya `kebaya-kartini` `{event:"kartini"}`.
  - `gelar.json`: cantrik 0, jajar 200, bekel 600, demang 1500, tumenggung 3500, patih 7000, mahapatih 12000.
  - `titah.json`:
    - ≥ 3 titah per jenis (`benar` target 5/10/15, `simpul` 2/3, `langkah` 2/3).
    - Hadiah xp 20–60 dan material kecil.
  - `event.json`: `kartini`, mulai `2027-04-14`, selesai `2027-04-28`, jalur `["J07","J12","J13","J15"]`, tingkat poin 5/15/30.
    - Tingkat poin 30 memberi `pakaian:"kebaya-kartini"`, `tokoh:"kartini"`.
- [ ] **Step 2: Tes gagal.** `test/kontenGame.test.ts` memeriksa:
  - `validasiKonten(konten())` → `[]`.
  - Semua id unik per jenis.
  - Semua rujukan sah: `tokoh` kerajaan ada; `syarat.kerajaan/dikuasai` ada; `syarat.gelar` ada; `syarat.event` ada; `pakaian`/`tokoh` di event ada.
  - Jalur ada di `konten/peta.json`, dan tiap jalur hanya ada di ≤ 1 kerajaan.
  - Biaya > 0 dan material sah.
  - `keping` 1–10; `sumber` tidak kosong.
  - `mulai ≤ selesai` dan berformat YYYY-MM-DD.
  - `gelar` urut naik dengan xpMin pertama 0.
  - `kerajaanJalur("J07")?.id === "sriwijaya"` dan `kerajaanJalur("J15") === null`.
  - Satu kasus negatif: salinan konten dengan rujukan tokoh rusak → hasil berisi galat yang menyebut id itu.
- [ ] **Step 3: Implementasi.**
  - Impor JSON (esbuild menginline).
  - Validator mengembalikan pesan berbahasa Indonesia yang menyebut id.
- [ ] **Step 4:** `cd platform && npm test && npm run cek` → PASS.
- [ ] **Step 5:** Commit `feat(game): isi game Babak 1 dalam JSON + validator`.

### Task 2: Keadaan game turunan — `profilGame.ts`

**Files:** Create `platform/server/profilGame.ts`; Test `platform/test/profilGame.test.ts`

**Interfaces — Consumes:**
- `konten()` dan tipe dari Task 1;
- `Status` (`src/peta`), `Dompet` (`server/gudang`), `tanggalWIB` (`server/tanggal`);
- tingkat templat via `SEMUA_TEMPLAT` atau fungsi yang dipakai `inti.ts` untuk `templatTingkat`. Pakai ulang, jangan duplikasi.

**Produces:**
```ts
export type JawabanBenar = { simpul: string; templatId: string; mode: "diagnostik"|"latihan"|"langkah"; dibuat: string }; // dibuat ISO
export type MilikGame = { bangunan: { id: string; level: number; petak: number }[]; avatar: { pakaian: string | null; bingkai: string | null };
  titahDiklaim: string[] /* id titah yang diklaim pada `tanggal` */; eventDiklaim: { event: string; tingkat: number }[] };
export type KerajaanSaya = { id: string; nama: string; jalur: string[]; simpulKuasai: number; simpulTotal: number; menyala: boolean; dikuasai: boolean };
export type PeninggalanSaya = { id: string; nama: string; kerajaan: string; keping: number; perlu: number; utuh: boolean; fakta: string; sumber: string; konon: boolean };
export type TitahSaya = { id: string; teks: string; jenis: JenisTitah; kemajuan: number; target: number; selesai: boolean; diklaim: boolean; hadiah: Titah["hadiah"] };
export type EventSaya = { id: string; nama: string; mulai: string; selesai: string; aktif: boolean; poin: number; tingkat: (TingkatEvent & { tercapai: boolean; diklaim: boolean })[] };
export type ProfilGame = { dompet: Dompet; gelar: Gelar; gelarBerikut: Gelar | null; kerajaan: KerajaanSaya[]; peninggalan: PeninggalanSaya[];
  tokoh: { id: string; terbuka: boolean }[]; pakaian: { id: string; terbuka: boolean }[]; bingkai: { id: string; terbuka: boolean }[];
  bangunan: MilikGame["bangunan"]; avatar: MilikGame["avatar"]; titah: TitahSaya[]; event: EventSaya[]; kemakmuran: number };
export function gelarDari(xp: number): { gelar: Gelar; berikut: Gelar | null };
export function titahHari(siswaId: string, tanggal: string): Titah[]; // tepat 1 per jenis, urut benar, simpul, langkah
export function kepingDari(jawaban: JawabanBenar[]): Record<string, number>; // kerajaanId → jumlah keping
export function syaratTerpenuhi(s: Syarat, p: Pick<ProfilGame, "gelar" | "kerajaan" | "event">): boolean;
export function susunProfil(i: { siswaId: string; tanggal: string; dompet: Dompet; status: Record<string, Status>; benar: JawabanBenar[]; milik: MilikGame }): ProfilGame;
```

**Aturan yang dikunci:**
- **Kerajaan:**
  - `simpulTotal` = jumlah simpul `peta.json` di jalur kerajaan.
  - `menyala` = `simpulKuasai * 2 >= simpulTotal` dan `simpulKuasai > 0`.
  - `dikuasai` = semua simpul `kuasai`.
- **Keping:**
  - Jawaban benar dengan tingkat templat ≥ 4, untuk kerajaan dari `kerajaanJalur(jalur simpul)`; semua mode dihitung.
  - Keping kerajaan mengisi peninggalannya berurutan: peninggalan pertama penuh dulu, lalu yang kedua. Lebihnya dibuang.
  - `utuh` = `keping === perlu`.
- **Tokoh:**
  - Penjaga terbuka bila kerajaannya `dikuasai`.
  - Tokoh lain sesuai `syarat`.
  - `syarat.event` terpenuhi bila tingkat terakhir event itu `diklaim`.
- **Titah:**
  - `benar` = jumlah jawaban benar pada `tanggal` WIB (`tanggalWIB(Date.parse(dibuat))`).
  - `simpul` = jumlah simpul berbeda yang benar hari itu.
  - `langkah` = benar mode `langkah` hari itu.
  - `selesai` = `kemajuan >= target`.
- **Event:**
  - `aktif` = `mulai <= tanggal <= selesai`.
  - `poin` = jawaban benar di jalur event, dibuat dalam rentang tanggal WIB event.
  - `tercapai` = `poin >= tingkat.poin`.
- **Kemakmuran** = Σ level bangunan × 10 + tokoh terbuka × 5 + peninggalan utuh × 20.
- **`titahHari`:**
  - hash FNV-1a 32-bit dari `` `${siswaId}|${tanggal}` ``;
  - untuk jenis ke-i, pilih `daftarJenis[(hash + i) % daftarJenis.length]`.

- [ ] **Step 1: Tes gagal** (`profilGame.test.ts`):
  - **gelarDari:** 0 → cantrik/berikut jajar; 12000 → mahapatih/berikut null.
  - **titahHari:**
    - deterministik (dua panggilan sama);
    - 3 jenis berbeda;
    - tanggal lain → boleh beda.
  - **Menyala/dikuasai:**
    - status setengah simpul sriwijaya `kuasai` → sriwijaya menyala, bukan dikuasai;
    - semua → dikuasai dan tokoh balaputradewa terbuka.
  - **Keping:**
    - 7 jawaban benar `T-J07-07-A` → peninggalan pertama sriwijaya utuh (bila perlu ≤ 7), sisanya masuk peninggalan kedua;
    - jawaban tingkat < 4 → 0 keping.
  - **Titah:**
    - jawaban benar pukul 23.59 WIB tanggal D tidak dihitung untuk D+1;
    - jawaban pukul 00.01 WIB D+1 dihitung;
    - `diklaim` mengikuti `milik.titahDiklaim`.
  - **Event:**
    - tanggal `2027-04-13` → tidak aktif;
    - `2027-04-14` → aktif;
    - poin hanya dari jalur event dalam rentang.
  - **Kemakmuran:** contoh angka pasti.
- [ ] **Step 2:** FAIL → implementasi → PASS (`cd platform && npm test && npm run cek`).
- [ ] **Step 3:** Commit `feat(game): keadaan game turunan (gelar, kerajaan, keping, tokoh, titah, event)`.

### Task 3: Aksi game di inti + Gudang + gudangMemori

**Files:**
- Create `platform/server/aksi.ts`
- Modify `platform/server/gudang.ts`, `platform/server/gudangMemori.ts`, `platform/server/inti.ts`
- Test `platform/test/aksi.test.ts`, `platform/test/inti.test.ts` (tambah)

**Interfaces — Consumes:** Task 1–2.

**Produces:**
```ts
// gudang.ts (tambahan pada interface Gudang)
statusSemua(siswaId: string): Promise<Record<string, Status>>;
jawabanBenar(siswaId: string): Promise<JawabanBenar[]>;
milikGame(siswaId: string, tanggal: string): Promise<MilikGame>;
terapkanAksi(siswaId: string, p: PerubahanAksi): Promise<"ok" | "kurang" | "sudah" | "petak-terisi">;
export type Penghitung = "xp" | "bintang" | Material;
export type PerubahanAksi = { biaya: Partial<Record<Penghitung, number>>; tambah: Partial<Record<Penghitung, number>>;
  bangunan?: { id: string; level: number; petak: number }; avatar?: { pakaian?: string; bingkai?: string };
  titah?: { tanggal: string; id: string }; event?: { id: string; tingkat: number } };
// aksi.ts
export type Aksi =
  | { jenis: "bangun"; bangunan: string; petak: number }
  | { jenis: "naikkan"; bangunan: string }
  | { jenis: "pakai"; pakaian?: string; bingkai?: string }
  | { jenis: "klaim-titah"; titah: string }
  | { jenis: "klaim-event"; event: string; tingkat: number }; // tingkat = indeks 0-based
export type GalatAksi = "bangunan-tak-dikenal" | "sudah-dibangun" | "belum-dibangun" | "level-maks" | "petak-tidak-sah" | "petak-terisi"
  | "syarat-belum" | "material-kurang" | "terkunci" | "titah-tak-dikenal" | "belum-selesai" | "sudah" | "event-tak-dikenal" | "event-tidak-aktif" | "aksi-tidak-sah";
export function rencanaAksi(a: Aksi, p: ProfilGame, tanggal: string): PerubahanAksi | { galat: GalatAksi };
export function bacaAksi(x: unknown): Aksi | { galat: "aksi-tidak-sah" }; // validasi bentuk body
// inti (tambahan pada hasil buatInti)
profil(siswa: Siswa): Promise<ProfilGame>;
aksi(siswa: Siswa, body: unknown): Promise<{ profil: ProfilGame } | Galat | { galat: GalatAksi }>;
// HasilJawab tambahan:
kepingKerajaan: string | null; // id kerajaan bila jawaban ini memberi 1 keping
```

**Aturan `rencanaAksi`:**
- **bangun:**
  - bangunan belum dimiliki;
  - `0 <= petak < PETAK` dan petak kosong;
  - `syaratTerpenuhi(level[0].syarat)`;
  - dompet cukup untuk `level[0].biaya` (`material-kurang` bila tidak);
  - hasil: `biaya` = biaya level 1, dengan `bangunan` level 1 di petak itu.
- **naikkan:** sudah dimiliki dan level < 3, lalu syarat dan biaya diambil dari `level[levelSekarang]`.
- **pakai:** pakaian/bingkai harus ada dan `terbuka` (`terkunci` bila tidak).
- **klaim-titah:**
  - titah harus ada di `p.titah` hari ini, sudah `selesai`, dan belum `diklaim`;
  - `tambah` = hadiahnya.
- **klaim-event:**
  - event `aktif`, tingkat `tercapai`, dan belum diklaim;
  - `tambah` = hadiahnya.
- **Biaya:** tidak pernah membuat penghitung negatif.

**`terapkanAksi` (memori, atomik):**
- Cek ulang biaya terhadap dompet saat ini → bila kurang, `"kurang"`.
- Petak sudah dipakai bangunan lain → `"petak-terisi"`.
- Klaim titah/event yang sama sudah ada → `"sudah"` tanpa mengubah apa pun.

**`inti.aksi` memetakan hasil `terapkanAksi`:** `"kurang"` → `material-kurang`, `"sudah"` → `sudah`, `"petak-terisi"` → `petak-terisi`.

**`inti.jawab`:** `kepingKerajaan` diisi bila benar, tingkat ≥ 4, dan `kerajaanJalur(jalur)` ada.

**Aturan tambahan:**
- `gudangMemori` menyimpan semua tabel baru di memori.
- Field ekspos tes (mis. `dompetSiswa`) mengikuti pola yang ada.

- [ ] **Step 1: Tes gagal** (`aksi.test.ts`):
  - bangun lumbung dengan dompet `{bata:20,kayu:15}` → biaya tepat;
  - bata 19 → `material-kurang`;
  - keraton tanpa gelar → `syarat-belum`;
  - petak 9 → `petak-tidak-sah`;
  - bangun dua kali → `sudah-dibangun`;
  - naikkan level 3 → `level-maks`;
  - pakai `kebaya-kartini` sebelum event → `terkunci`;
  - klaim titah belum selesai → `belum-selesai`;
  - klaim event di luar tanggal → `event-tidak-aktif`;
  - `bacaAksi({jenis:"x"})` → `aksi-tidak-sah`.
- [ ] **Step 2: Tes gagal** (`inti.test.ts`, gudangMemori, waktu dipalsukan):
  - Jawab benar sampai bata cukup → `aksi bangun` → profil memuat bangunan dan dompet berkurang.
  - Klaim titah dua kali (dua panggilan `aksi` beruntun) → kedua `{galat:"sudah"}` dan XP bertambah sekali.
  - Dua `aksi bangun` serentak (`Promise.all`) dengan material cukup untuk satu → satu ok, satu `material-kurang` atau `sudah-dibangun`; dompet tidak negatif.
  - `jawab` benar `T-J07-07-A` → `kepingKerajaan === "sriwijaya"`.
- [ ] **Step 3:** FAIL → implementasi → PASS (`cd platform && npm test && npm run cek && npx tsc --noEmit`).
- [ ] **Step 4:** Commit `feat(game): aksi game di server (bangun, naikkan, pakai, klaim) + keping`.

### Task 4: Basis data — `migrasi-03-game.sql` + `terapkan_aksi` (lokal)

**Files:**
- Create `platform/web/supabase/migrasi-03-game.sql`
- Modify `platform/web/supabase/skema.sql` (gabungkan), `uji-rls.sql`, `uji-lokal.sh` (jalankan migrasi-03 juga)

**Interfaces — Consumes:** `PerubahanAksi` (Task 3). Kunci camelCase dibaca apa adanya, seperti `rekam_jawaban`.

**Produces:**
- **Tabel:**
  - `bangunan_milik (siswa_id, bangunan, level 1..3, petak 0..8, PK(siswa_id,bangunan), unique(siswa_id,petak))`
  - `avatar (siswa_id PK, pakaian, bingkai)`
  - `titah_klaim (siswa_id, tanggal date, titah, PK semua)`
  - `event_klaim (siswa_id, event, tingkat, PK semua)`
- **Fungsi:** `terapkan_aksi(p jsonb) returns text`:
  - `p = {siswaId, perubahan: PerubahanAksi}`;
  - security definer, `search_path = public`;
  - execute hanya `service_role`.
- **Urutan dalam satu fungsi:**
  1. Klaim titah/event: insert, dan bila konflik → `'sudah'`.
  2. Bangunan: upsert. Bila petak bentrok dengan unique → tangkap `unique_violation` → `'petak-terisi'`.
  3. Dompet: update `penghitung = penghitung - biaya + tambah`, dengan baris dompet dibuat bila belum ada.
     - Bila check `>= 0` dilanggar → tangkap `check_violation` → `'kurang'`.
     - Ikuti pola blok `begin … exception` agar seluruh perubahan batal.
  4. Avatar: upsert kolom yang diberikan.
  5. Hasil `'ok'`.
- **RLS dan hak:**
  - baca milik sendiri untuk keempat tabel;
  - tidak ada kebijakan tulis;
  - `revoke insert, update, delete, truncate … from anon, authenticated`.

- [ ] **Step 1: Tes SQL gagal** di `uji-rls.sql` (ikuti pola yang ada, termasuk `uji_harus_ditolak`):
  - siswa membaca miliknya saja; siswa tidak bisa insert/update ke 4 tabel baru;
  - `terapkan_aksi` oleh authenticated → ditolak;
  - service_role: bangun ok → dompet berkurang tepat;
  - biaya melebihi dompet → `'kurang'`, dompet dan bangunan tidak berubah;
  - klaim titah dua kali → `'ok'` lalu `'sudah'`, XP bertambah sekali;
  - petak bentrok → `'petak-terisi'`.
- [ ] **Step 2:** FAIL → implementasi, migrasi aman diulang → `cd platform/web && npm run uji-rls` → `RLS: LULUS`.
- [ ] **Step 3:** Commit `feat(db): tabel game & terapkan_aksi (lokal, belum diterapkan ke remote)`.

### Task 5: Rute `profil` & `aksi` + `gudangSupabase` + bundel

**Files:**
- Modify `platform/server/fungsi.ts`, `platform/server/gudangSupabase.ts`
- Regenerate `platform/web/supabase/functions/udcation/index.ts`
- Test `platform/test/fungsi.test.ts` (tambah)

**Interfaces — Produces:**
- `GET /udcation/profil` → `ProfilGame`.
- `POST /udcation/aksi` dengan body `Aksi` → `{profil}`; galat → 400 `{galat}`.

**Aturan:**
- `gudangSupabase` mengimplementasikan 4 metode baru:
  - `statusSemua` dari `status_simpul`;
  - `jawabanBenar` dari `jawaban where status='benar'`, kolom `simpul, templat_id, mode, dibuat`, dengan `limit 5000`;
  - `milikGame` dari 4 tabel baru;
  - `terapkanAksi` via `rpc('terapkan_aksi', {p:{siswaId, perubahan}})`, dan hasilnya diperiksa termasuk dalam 4 nilai sah.

- [ ] **Step 1: Tes gagal:**
  - fungsi + gudangMemori: `GET /profil` tanpa token → 401;
  - dengan token → 200 dan ada `gelar.id === "cantrik"`;
  - `POST /aksi` `{jenis:"bangun",bangunan:"lumbung",petak:0}` dengan dompet kosong → 400 `{galat:"material-kurang"}`;
  - body bukan aksi → 400 `aksi-tidak-sah`;
  - gudangSupabase dengan klien palsu: `terapkanAksi` memanggil rpc `terapkan_aksi` dengan `{p}`, dan hasil di luar 4 nilai → dilempar.
- [ ] **Step 2:** FAIL → implementasi → PASS → `cd platform/web && npm run bundel-fungsi`.
  - Bundel memuat `kerajaan` (isi JSON terinline).
- [ ] **Step 3:** Commit `feat(server): rute profil & aksi`.

### Task 6: Web — Lobby, Titah, Peta Babak 1, Hadiah

**Files:**
- Modify `platform/web/src/data/layanan.ts`, `layananServer.ts`, `layananDemo.ts`, `src/App.tsx`, `src/siswa/Beranda.tsx` (jadi Lobby), `src/siswa/Latihan.tsx`
- Create `src/siswa/Peta.tsx`, `src/siswa/HadiahChip.tsx`, `src/game/gaya-game.css` (atau tambah di `gaya.css`)
- Test `platform/web/e2e/game.e2e.ts`

**Interfaces — Produces:**
- `Layanan.profil(): Promise<ProfilGame>`
- `Layanan.aksi(a: Aksi): Promise<ProfilGame>`
  - lewat `denganSinyal` seperti metode lain;
  - galat 400 dilempar dengan kode `galat`.
- Rute `/peta`.

**Tampilan:**
- **Lobby:**
  - avatar (ikon pakaian), gelar dan bilah XP ke gelar berikut;
  - Api Obor, XP, bintang dan 5 material;
  - kartu **Titah Raja** (3 titah, kemajuan `x/target`, tombol "Klaim" saat selesai);
  - menu ke Peta, Kerajaanku, Tokoh, Museum, Avatar, Event;
  - daftar jalur/Tes Pondasi lama tetap ada.
- **Peta:**
  - 6 kerajaan Babak 1 urut;
  - tiap kerajaan menampilkan menyala/dikuasai/padam, `simpulKuasai/simpulTotal` dan jalurnya;
  - tautan ke `/tes/:jalur`;
  - kerajaan tanpa soal tampil "Segera hadir" (jalur tanpa templat).
- **Hadiah:**
  - setelah jawab benar di Latihan, `HadiahChip` menampilkan `+XP`, `+n <material>`;
  - bila `kepingKerajaan` ada: "🧩 +1 kepingan misteri <nama kerajaan>".
- **Klaim:** setelah klaim, profil disegarkan dan tombol dinonaktifkan selama permintaan berjalan, sehingga ketuk ganda tidak mengirim dua kali.

- [ ] **Step 1: E2E gagal** (`game.e2e.ts`, mode demo `/?demo=1`, memakai pola `bantu.ts`):
  - lobby menampilkan "Cantrik" dan "Titah Raja" dengan 3 titah;
  - buka Peta → 6 nama kerajaan, Sriwijaya ada;
  - latihan J07, jawab benar dengan kunci demo → chip `+` XP tampil;
  - kembali ke lobby → kemajuan titah `benar` bertambah.
- [ ] **Step 2:** FAIL → implementasi → `cd platform/web && npm test && npm run cek && npm run e2e` → PASS.
  - Cek `vite build`: chunk utama tetap tanpa `T-J07-01-A` dan `__udcationDemo`.
- [ ] **Step 3:** Commit `feat(web): lobby, titah raja, peta babak 1, chip hadiah`.

### Task 7: Web — Kerajaanku, Avatar, Tokoh, Museum, Event Kartini

**Files:**
- Create `src/siswa/Kerajaanku.tsx`, `Avatar.tsx`, `Tokoh.tsx`, `Museum.tsx`, `Event.tsx`
- Modify `src/App.tsx`
- Test `e2e/game.e2e.ts` (tambah)

**Interfaces — Consumes:** `Layanan.profil/aksi` (Task 6).

**Rute:** `/kerajaan`, `/avatar`, `/tokoh`, `/museum`, `/event`.

**Tampilan:**
- **Kerajaanku:**
  - pulau 3×3; petak kosong bisa diketuk → daftar bangunan dengan biaya, status cukup/kurang dan syarat;
  - bangunan milik → tombol "Naikkan" (biaya level berikut);
  - angka Kemakmuran.
- **Avatar:** pakaian dan bingkai terbuka (pilih → aksi `pakai`), yang terkunci tampil dengan syaratnya.
- **Tokoh:** kartu per tokoh (tingkat dan warna bingkai), terbuka/terkunci dengan syarat, fakta dan sumber, label "konon".
- **Museum:**
  - peninggalan per kerajaan dengan bilah keping `keping/perlu`;
  - yang utuh menampilkan kartu "Tahukah kamu?" (fakta, sumber, label "konon");
  - ensiklopedia `x/12`.
- **Event:**
  - nama, jadwal dan status aktif/belum;
  - poin dan tingkat hadiah;
  - tombol klaim aktif hanya bila tercapai dan event aktif.

**Aturan tambahan:** galat aksi ditampilkan sebagai pesan ramah, mis. `material-kurang` → "Material belum cukup — ayo latihan lagi!".

- [ ] **Step 1: E2E gagal** (demo):
  - Kerajaanku: dompet awal 0 → pilih Lumbung → pesan material kurang.
  - Jawab benar beberapa kali (kunci demo) sampai bata cukup. Agar uji cepat, demo boleh menyediakan kait uji `window.__udcationDemo.beriMaterial` yang hanya ada di chunk demo dan mengikuti pola `jumlahJawaban`.
  - Lalu bangun Lumbung → petak terisi 🏚️/ikon, dan Kemakmuran 10.
  - Avatar: pakaian bebas syarat bisa dipakai; `kebaya-kartini` terkunci.
  - Event: menampilkan "Hari Kartini" dan jadwal 14–28 April.
  - Museum: menampilkan 12 peninggalan.
- [ ] **Step 2:** FAIL → implementasi → `npm test && npm run cek && npm run e2e` → PASS, dan cek chunk utama seperti Task 6.
- [ ] **Step 3:** Commit `feat(web): kerajaanku, avatar, tokoh, museum, event kartini`.

### Task 8: Dokumentasi

**Files:** Modify `platform/README.md`, `platform/web/README.md`, `CLAUDE.md`

- [ ] **Step 1: Tulis dokumentasi.**
  - README berisi:
    - daftar file `konten/game/*.json` dan artinya;
    - cara menambah bangunan, tokoh atau event, dan bahwa `npm test` memvalidasinya;
    - aturan turunan (menyala, keping, titah);
    - rute `profil`/`aksi`;
    - bahwa `migrasi-03-game.sql` belum diterapkan ke remote.
  - CLAUDE.md: satu butir singkat.
- [ ] **Step 2:** `npm run cek` di keduanya, lalu commit `docs: layar game tahap 2`.
