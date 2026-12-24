// Logika inti server: buat soal, nilai jawaban, hadiah, diagnostik. Murni (tanpa Node built-in): aman untuk browser & Deno.
// Kunci jawaban tidak pernah keluar dari modul ini: HP hanya menerima {soalId, teks, simpul}.
import petaJson from "../konten/peta.json";
import polaJson from "../konten/pola-salah.json";
import { POLA_LANGKAH } from "../konten/pola-langkah";
import { SEMUA_TEMPLAT } from "../konten/templat";
import { cekJawaban, type HasilCek } from "../src/cek";
import { catat, mulaiDiagnostik, ringkasan, simpulBerikut, type SesiDiagnostik } from "../src/diagnostik";
import { bacaPersamaan, cekLangkah } from "../src/langkah";
import { simpulJalur, type Peta, type Simpul, type Status } from "../src/peta";
import { catatHasil, perluRemedi, profilBaru } from "../src/profil";
import { buatSoal, type Soal, type Templat } from "../src/templat";
import { bacaAksi, rencanaAksi, type GalatAksi } from "./aksi";
import type { Dompet, Gudang, ModeSoal, SoalAktif, SumberStatus } from "./gudang";
import { bacaDuel, catatDuel, duelBaru, duelHabis, kunciDuel, simpulDuel, type HasilDuel, type StateDuel } from "./duel";
import { apakahSakti, apiObor, comboBenar, hitungHadiah, tambahHadiah, type Hadiah, type Material } from "./hadiah";
import { susunKlasemen, type Klasemen } from "./klasemen";
import { DUEL, kerajaanJalur } from "./kontenGame";
import { bonusBangunan, hadiahKosong } from "./manfaat";
import { kepingDari, susunProfil, TINGKAT_KEPING, type ProfilGame } from "./profilGame";
import { persamaanSoal, sudahLancar, type CatatanLatihan } from "./latihan";
import { awalHariWIB, seninMinggu, tanggalWIB } from "./tanggal";
import { templatTingkat } from "./templatTingkat";

export type HasilJawab = {
  status: HasilCek["status"]; polaId: string | null; umpan: { sebut: string; tunjukkan: string } | null;
  jatuhDi: number | null; hadiah: Hadiah; dompet: Dompet; lancar: boolean; remedi: boolean;
  berikut: { soalId: string; teks: string; simpul: string } | null; ringkasan: Record<string, Status> | null;
  /** id kerajaan bila jawaban ini memberi 1 kepingan peninggalan; null bila tidak. */
  kepingKerajaan: string | null;
  /** Jawaban benar beruntun termasuk yang ini (0 bila salah). */
  combo: number;
  /** Mode Sakti berlaku pada jawaban ini: XP dasar dikali. */
  sakti: boolean;
  /** Bagian `hadiah` yang berasal dari bangunan Kerajaanku; null bila tidak ada. */
  bonusKerajaan: Hadiah | null;
  /** Keadaan duel setelah jawaban ini; null di luar duel. Soal berikutnya ada di `berikut`. */
  duel: HasilDuel | null;
};
export type DuelMulai = SoalTampil & { detik: number };
export type Galat = { galat: "tidak-ada" | "bukan-milikmu" | "kedaluwarsa" | "terlalu-cepat" | "bukan-siswa" | "simpul-tak-dikenal" | "waktu-habis" };
type Siswa = { id: string; kelasId: string };
export type SoalTampil = { soalId: string; teks: string; simpul: string };

const KEDALUWARSA_MS = 30 * 60_000;
const JEDA_MS = 2_000;
const JEDA_DUEL_MS = 800; // duel memang adu cepat; tetap menahan bot
const SEED_MAKS = 2_000_000_000;
const JENJANG_DIAGNOSTIK = "SMA"; // sama dengan web saat ini
const MAKS_TEKS = 500, MAKS_LANGKAH = 20;

const PETA = petaJson as Peta;
const POLA = new Map((polaJson as { id: string; sebut: string; tunjukkan: string }[]).map((p) => [p.id, p]));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const templatSimpul = (simpul: string): Templat<any>[] => SEMUA_TEMPLAT.filter((t) => t.simpul === simpul);
const infoSimpul = (id: string): Simpul | undefined => PETA.simpul.find((s) => s.id === id);
const umpanPola = (id: string | null) => {
  const p = id ? POLA.get(id) : undefined;
  return p ? { sebut: p.sebut, tunjukkan: p.tunjukkan } : null;
};
const siswaSah = (s: Siswa) => !!s.id && !!s.kelasId;
const hadiahNol = (): Hadiah => ({ xp: 0, bintang: 0, material: {} });

function acakBawaan(): number {
  const a = new Uint32Array(1);
  globalThis.crypto.getRandomValues(a);
  return a[0] / 2 ** 32;
}

/** Soal lengkap (dengan kunci) dibangun ulang dari templatId + seed. Hanya dipakai di server. */
function soalDari(s: Pick<SoalAktif, "templatId" | "seed">): Soal {
  const t = SEMUA_TEMPLAT.find((x) => x.id === s.templatId);
  if (!t) throw new Error(`templat tak dikenal: ${s.templatId}`);
  return buatSoal(t, s.seed);
}

/** Nilai isian: langkah (bila ada & soal berupa persamaan) atau jawaban langsung. */
function nilai(soal: Soal, isi: { teks?: string; langkah?: string[] }, bolehLangkah: boolean) {
  const langkah = (isi.langkah ?? []).slice(0, MAKS_LANGKAH).map((x) => String(x).slice(0, MAKS_TEKS).trim().replace(/−/g, "-")).filter(Boolean);
  const awal = bolehLangkah && langkah.length ? persamaanSoal(soal.teks) : null;
  if (awal && bacaPersamaan(awal)) {
    const r = cekLangkah(awal, langkah, "x", POLA_LANGKAH);
    const cek: HasilCek = r.benar ? { status: "benar" } : r.polaId ? { status: "pola", polaId: r.polaId } : { status: "tak-dikenal" };
    return { cek, jatuhDi: r.jatuhDi ?? null, langkah: true, teks: langkah.join("\n").slice(0, MAKS_TEKS) };
  }
  const teks = String(isi.teks ?? "").slice(0, MAKS_TEKS);
  return { cek: cekJawaban(soal, teks), jatuhDi: null, langkah: false, teks };
}

function tambahDompet(d: Dompet, h: Hadiah, hariIni: string): Dompet {
  const baru = { ...d, xp: d.xp + h.xp, bintang: d.bintang + h.bintang };
  for (const [m, n] of Object.entries(h.material) as [Material, number][]) baru[m] += n;
  const obor = apiObor({ nilai: d.apiObor, terakhir: d.terakhirBelajar }, hariIni);
  return { ...baru, apiObor: obor.nilai, terakhirBelajar: obor.terakhir };
}

// --- State sesi diagnostik (disimpan sebagai JSON: Set → array) ---
type StateDiag = { versi: 1; sesi: SesiDiagnostik; nomor: number; soalId: string };
const tulisState = (st: StateDiag) => ({ ...st, sesi: { ...st.sesi, tersirat: [...st.sesi.tersirat] } });
function bacaState(x: unknown): StateDiag | null {
  const s = x as { versi?: number; nomor?: number; soalId?: string; sesi?: { antre?: unknown; tersirat?: unknown } } | null;
  if (!s || s.versi !== 1 || typeof s.nomor !== "number" || typeof s.soalId !== "string") return null;
  if (!s.sesi || !Array.isArray(s.sesi.antre) || !Array.isArray(s.sesi.tersirat)) return null;
  const sesi = structuredClone(s.sesi) as unknown as SesiDiagnostik & { tersirat: string[] };
  return { versi: 1, nomor: s.nomor, soalId: s.soalId, sesi: { ...sesi, tersirat: new Set(sesi.tersirat) } };
}

export function buatInti(g: Gudang, opsi: { sekarang?: () => number; acak?: () => number; idBaru?: () => string } = {}) {
  const sekarang = opsi.sekarang ?? (() => Date.now());
  const acak = opsi.acak ?? acakBawaan;
  const idBaru = opsi.idBaru ?? (() => globalThis.crypto.randomUUID());

  /** Buat & simpan soal aktif baru untuk simpul (sudah dipastikan punya templat). */
  async function terbitkan(siswaId: string, simpul: string, mode: ModeSoal, sesiId: string | null): Promise<SoalTampil> {
    const ts = templatSimpul(simpul);
    const seed = Math.floor(acak() * SEED_MAKS) + 1;
    const soal = buatSoal(ts[seed % ts.length], seed);
    const id = idBaru();
    await g.simpanSoal({ id, siswaId, templatId: soal.templatId, seed, simpul, mode, sesiId, dibuat: sekarang(), hasil: null });
    return { soalId: id, teks: soal.teks, simpul };
  }

  /**
   * Pulihkan state sesi diagnostik bila jawaban soal tertundanya sudah direkam tetapi state belum disimpan
   * (mis. putus di antara `rekam` dan `simpanSesi`). Dipakai `jawab` & `diagnostikMulai`. null = sesi kini selesai.
   */
  async function pulihkan(siswaId: string, jalur: string, sesiId: string, st: StateDiag): Promise<StateDiag | null> {
    const tunda = await g.ambilSoal(st.soalId);
    if (!tunda?.hasil) return st;
    catat(st.sesi, tunda.simpul, tunda.hasil.status === "benar");
    const lanjut = tunda.hasil.berikut;
    const baru: StateDiag = lanjut ? { ...st, soalId: lanjut.soalId, nomor: st.nomor + 1 } : st;
    await g.simpanSesi(sesiId, siswaId, jalur, tulisState(baru), !lanjut);
    return lanjut ? baru : null;
  }

  async function soalBaru(siswa: Siswa, simpul: string, mode: "latihan" | "langkah"): Promise<SoalTampil | Galat> {
    if (!siswaSah(siswa)) return { galat: "bukan-siswa" };
    if (!infoSimpul(simpul) || !templatSimpul(simpul).length) return { galat: "simpul-tak-dikenal" };
    return terbitkan(siswa.id, simpul, mode === "langkah" ? "langkah" : "latihan", null);
  }

  async function jawab(siswa: Siswa, soalId: string, isi: { teks?: string; langkah?: string[] }, detik: number): Promise<HasilJawab | Galat> {
    if (!siswaSah(siswa)) return { galat: "bukan-siswa" };
    const s = await g.ambilSoal(soalId);
    if (!s) return { galat: "tidak-ada" };
    if (s.siswaId !== siswa.id) return { galat: "bukan-milikmu" };
    if (s.hasil) return s.hasil; // kirim ulang → hasil tersimpan, tanpa hadiah ganda
    const kini = sekarang();
    if (kini - s.dibuat > KEDALUWARSA_MS) return { galat: "kedaluwarsa" };
    const akhir = await g.jawabanTerakhir(siswa.id);
    if (akhir !== null && kini - akhir < (s.mode === "latihan" && s.sesiId ? JEDA_DUEL_MS : JEDA_MS)) return { galat: "terlalu-cepat" };

    const info = infoSimpul(s.simpul);
    if (!info) return { galat: "simpul-tak-dikenal" };
    const soal = soalDari(s);
    const diagnostik = s.mode === "diagnostik";
    const tanggal = tanggalWIB(kini);
    // Duel: soal latihan yang terikat sesi duel. Lewat waktu → tidak dinilai sama sekali.
    let duel: { id: string; kunci: string; st: StateDuel } | null = null;
    if (!diagnostik && s.sesiId) {
      duel = await muatDuel(siswa.id, s);
      if (!duel || duelHabis(duel.st, kini)) return { galat: "waktu-habis" };
    }
    const n = nilai(soal, isi, !diagnostik);
    const benar = n.cek.status === "benar";
    const polaId = n.cek.polaId ?? null;
    const dompetLama = await g.dompet(siswa.id);
    const dasar = {
      status: n.cek.status, polaId, umpan: umpanPola(polaId), jatuhDi: n.jatuhDi, berikut: null, ringkasan: null, kepingKerajaan: null,
      combo: 0, sakti: false, bonusKerajaan: null, duel: null,
    };

    // Latihan: tak terbaca tidak disimpan; soal tetap terbuka supaya penulisan bisa diperbaiki (seperti web).
    if (!diagnostik && n.cek.status === "tak-terbaca")
      return { ...dasar, hadiah: hadiahNol(), dompet: dompetLama, lancar: false, remedi: false };

    const lama = Math.round((kini - s.dibuat) / 100) / 10;
    const dtk = Number.isFinite(detik) ? Math.min(Math.max(0, Math.round(detik * 10) / 10), lama) : lama;
    let combo = 0, belajarDariSalah = false, lancar = false, lancarBaru = false, remedi = false;
    let berikut: SoalTampil | null = null, ringkas: Record<string, Status> | null = null;
    const status: { simpul: string; status: Status; sumber: SumberStatus }[] = [];
    let sesiDiag: { id: string; st: StateDiag } | null = null;

    if (!diagnostik) {
      const riwayat = await g.riwayatSimpul(siswa.id, s.simpul, 9);
      const semua: CatatanLatihan[] = [...riwayat, { benar, detik: dtk, polaId }]
        .map((r) => ({ simpul: s.simpul, benar: r.benar, detik: r.detik, polaId: r.polaId ?? undefined }));
      combo = !benar ? 0 : duel ? duel.st.combo + 1 : comboBenar(riwayat, kini);
      belajarDariSalah = benar && riwayat.length > 0 && riwayat[riwayat.length - 1].polaId !== null;
      lancar = benar && sudahLancar(semua, s.simpul, info.targetDetik);
      if (lancar) {
        lancarBaru = (await g.statusSimpul(siswa.id, s.simpul)) !== "kuasai";
        status.push({ simpul: s.simpul, status: "kuasai", sumber: "latihan" });
      }
      const profil = semua.reduce((p, r, i) =>
        catatHasil(p, s.simpul, r.polaId ? { status: "pola", polaId: r.polaId } : { status: r.benar ? "benar" : "tak-dikenal" }, i), profilBaru());
      remedi = n.cek.status === "pola" && perluRemedi(profil).some((x) => x.polaId === polaId);
    } else {
      const muat = await g.sesi(siswa.id, info.jalur);
      let st = muat && muat.id === s.sesiId ? bacaState(muat.state) : null;
      if (muat && st && st.soalId !== s.id) st = await pulihkan(siswa.id, info.jalur, muat.id, st);
      if (!muat || !st || st.soalId !== s.id) return { galat: "kedaluwarsa" }; // soal dari sesi lama
      catat(st.sesi, s.simpul, benar);
      const next = simpulBerikut(st.sesi);
      if (next) {
        berikut = await terbitkan(siswa.id, next, "diagnostik", muat.id);
        st.soalId = berikut.soalId;
        st.nomor += 1;
      } else {
        ringkas = ringkasan(st.sesi).status;
        for (const [simpul, x] of Object.entries(ringkas)) status.push({ simpul, status: x, sumber: "diagnostik" });
      }
      sesiDiag = { id: muat.id, st };
    }

    const tingkat = templatTingkat(s.templatId);
    const sakti = apakahSakti(combo);
    const dasarHadiah = hitungHadiah({ status: n.cek.status, tingkat, jalur: info.jalur, belajarDariSalah, lancarBaru, sakti });
    const bonus = benar ? bonusBangunan((await g.milikGame(siswa.id, tanggal)).bangunan, { jalur: info.jalur, belajarDariSalah }) : hadiahNol();
    const hadiah = tambahHadiah(dasarHadiah, bonus);
    // Keping hanya bila peninggalan kerajaan itu belum penuh (kelebihan dibuang profilGame, jadi jangan dijanjikan).
    const kerajaanKeping = benar && tingkat >= TINGKAT_KEPING ? kerajaanJalur(info.jalur) : null;
    let kepingKerajaan: string | null = null;
    if (kerajaanKeping) {
      const perlu = kerajaanKeping.peninggalan.reduce((n, p) => n + p.keping, 0);
      const sudah = kepingDari(await g.jawabanBenar(siswa.id))[kerajaanKeping.id] ?? 0;
      if (sudah < perlu) kepingKerajaan = kerajaanKeping.id;
    }
    let hasilDuel: HasilDuel | null = null;
    if (duel) {
      const { state, tambah } = catatDuel(duel.st, benar);
      berikut = await terbitkan(siswa.id, simpulDuel(state.benar + state.salah), "latihan", duel.id);
      duel.st = { ...state, soalId: berikut.soalId };
      hasilDuel = { skor: state.skor, benar: state.benar, salah: state.salah, combo: state.combo, comboMaks: state.comboMaks, tambah };
    }
    const hasil: HasilJawab = {
      ...dasar, hadiah, dompet: tambahDompet(dompetLama, hadiah, tanggal), lancar, remedi, berikut, ringkasan: ringkas, kepingKerajaan,
      combo, sakti, bonusKerajaan: hadiahKosong(bonus) ? null : bonus, duel: hasilDuel,
    };
    const mode: ModeSoal = diagnostik ? "diagnostik" : n.langkah ? "langkah" : "latihan";
    const r = await g.rekam({
      soalId: s.id, siswaId: siswa.id, kelasId: siswa.kelasId, hasil, dompetBaru: hasil.dompet, status,
      baris: {
        siswaId: siswa.id, kelasId: siswa.kelasId, mode, simpul: s.simpul, templatId: s.templatId, seed: s.seed,
        teksJawaban: n.teks, status: n.cek.status, polaId, detik: dtk, dibuat: new Date(kini).toISOString(),
      },
    });
    if (r === "sudah-dijawab") return (await g.ambilSoal(s.id))?.hasil ?? { galat: "tidak-ada" }; // kalah balapan
    if (sesiDiag) await g.simpanSesi(sesiDiag.id, siswa.id, info.jalur, tulisState(sesiDiag.st), !berikut);
    if (duel) await g.simpanSesi(duel.id, siswa.id, duel.kunci, duel.st, false);
    return hasil;
  }

  /** Sesi duel milik soal ini. Bila state tertinggal satu jawaban (putus sebelum simpanSesi), dipulihkan dari hasil tersimpan. */
  async function muatDuel(siswaId: string, s: SoalAktif): Promise<{ id: string; kunci: string; st: StateDuel } | null> {
    const kunci = kunciDuel(tanggalWIB(s.dibuat));
    // Duel yang melewati tengah malam tetap memakai kunci hari ia dimulai.
    for (const k of new Set([kunci, kunciDuel(tanggalWIB(s.dibuat - (DUEL.detik * 1000 + DUEL.toleransiMs)))])) {
      const muat = await g.sesi(siswaId, k);
      const st = muat && muat.id === s.sesiId ? bacaDuel(muat.state) : null;
      if (!muat || !st) continue;
      if (st.soalId === s.id) return { id: muat.id, kunci: k, st };
      const lalu = (await g.ambilSoal(st.soalId))?.hasil;
      if (!lalu?.duel || lalu.berikut?.soalId !== s.id) return null;
      const { skor, benar, salah, combo, comboMaks } = lalu.duel;
      return { id: muat.id, kunci: k, st: { ...st, skor, benar, salah, combo, comboMaks, soalId: s.id } };
    }
    return null;
  }

  /** Mulai Duel Cepat: sesi baru + soal pertama. Duel sebelumnya yang belum ditutup diakhiri (skornya tetap dihitung). */
  async function duelMulai(siswa: Siswa): Promise<DuelMulai | Galat> {
    if (!siswaSah(siswa)) return { galat: "bukan-siswa" };
    const kini = sekarang();
    const kunci = kunciDuel(tanggalWIB(kini));
    const lama = await g.sesi(siswa.id, kunci);
    if (lama) await g.simpanSesi(lama.id, siswa.id, kunci, lama.state, true);
    const id = idBaru();
    const soal = await terbitkan(siswa.id, simpulDuel(0), "latihan", id);
    await g.simpanSesi(id, siswa.id, kunci, duelBaru(kini, soal.soalId), false);
    return { ...soal, detik: DUEL.detik };
  }

  /** Klasemen mini sekelas: XP soal minggu ini (Senin 00.00 WIB) & skor duel terbaik hari ini. */
  async function klasemen(siswa: Siswa): Promise<Klasemen | Galat> {
    if (!siswaSah(siswa)) return { galat: "bukan-siswa" };
    const hariIni = tanggalWIB(sekarang());
    const mulaiMinggu = seninMinggu(hariIni);
    const nilai = await g.klasemenKelas(siswa.kelasId, awalHariWIB(mulaiMinggu), kunciDuel(hariIni));
    return { minggu: susunKlasemen(nilai, siswa.id, "xp"), duel: susunKlasemen(nilai, siswa.id, "duel"), mulaiMinggu };
  }

  /** Mulai Tes Pondasi satu jalur; bila ada sesi terbuka, lanjutkan sesi itu. */
  async function diagnostikMulai(siswa: Siswa, jalur: string): Promise<(SoalTampil & { nomor: number }) | Galat> {
    if (!siswaSah(siswa)) return { galat: "bukan-siswa" };
    const daftar = simpulJalur(PETA, jalur);
    if (!daftar.length || daftar.some((x) => !templatSimpul(x.id).length)) return { galat: "simpul-tak-dikenal" };

    const muat = await g.sesi(siswa.id, jalur);
    const awal = muat ? bacaState(muat.state) : null;
    if (muat && !awal) await g.simpanSesi(muat.id, siswa.id, jalur, muat.state, true); // state rusak → tutup
    const st = muat && awal ? await pulihkan(siswa.id, jalur, muat.id, awal) : null;
    if (muat && st) {
      const tunda = await g.ambilSoal(st.soalId);
      if (tunda && !tunda.hasil && sekarang() - tunda.dibuat <= KEDALUWARSA_MS)
        return { soalId: tunda.id, teks: soalDari(tunda).teks, simpul: tunda.simpul, nomor: st.nomor };
      const simpul = simpulBerikut(st.sesi);
      if (simpul) {
        const soal = await terbitkan(siswa.id, simpul, "diagnostik", muat.id);
        await g.simpanSesi(muat.id, siswa.id, jalur, tulisState({ ...st, soalId: soal.soalId }), false);
        return { ...soal, nomor: st.nomor };
      }
    }

    const id = idBaru();
    const sesi = mulaiDiagnostik(PETA, [jalur], JENJANG_DIAGNOSTIK);
    const soal = await terbitkan(siswa.id, simpulBerikut(sesi)!, "diagnostik", id);
    await g.simpanSesi(id, siswa.id, jalur, tulisState({ versi: 1, sesi, nomor: 1, soalId: soal.soalId }), false);
    return { ...soal, nomor: 1 };
  }

  /** Keadaan game siswa, diturunkan dari dompet, status simpul, jawaban benar, dan pilihan game. */
  async function profil(siswa: Siswa, tanggal = tanggalWIB(sekarang())): Promise<ProfilGame> {
    const [dompet, status, benar, milik] = await Promise.all([
      g.dompet(siswa.id), g.statusSemua(siswa.id), g.jawabanBenar(siswa.id), g.milikGame(siswa.id, tanggal),
    ]);
    return susunProfil({ siswaId: siswa.id, tanggal, dompet, status, benar, milik });
  }

  /** Aksi game (bangun, naikkan, pakai, klaim): divalidasi terhadap profil, ditulis atomik, lalu profil baru. */
  async function aksi(siswa: Siswa, body: unknown): Promise<{ profil: ProfilGame } | Galat | { galat: GalatAksi }> {
    if (!siswaSah(siswa)) return { galat: "bukan-siswa" };
    const a = bacaAksi(body);
    if ("galat" in a) return a;
    const tanggal = tanggalWIB(sekarang());
    const rencana = rencanaAksi(a, await profil(siswa, tanggal), tanggal, siswa.id);
    if ("galat" in rencana) return rencana;
    const r = await g.terapkanAksi(siswa.id, rencana);
    if (r === "kurang") return { galat: "material-kurang" };
    if (r === "petak-terisi") return { galat: "petak-terisi" };
    if (r === "sudah") return { galat: rencana.bangunan ? "sudah-dibangun" : "sudah" }; // kalah balapan / ketuk ganda
    return { profil: await profil(siswa, tanggal) };
  }

  return { soalBaru, jawab, diagnostikMulai, duelMulai, klasemen, profil, aksi };
}
