// Aturan hadiah game & Api Obor. Murni (tanpa Node built-in): aman untuk browser & Deno.
import type { HasilCek } from "../src/cek";
import hadiahJson from "../konten/game/hadiah.json";
import materialJson from "../konten/game/material.json";
import { selisihHari } from "./tanggal";

export type Material = "bata" | "kayu" | "emas" | "rempah" | "songket";
export type Hadiah = { xp: number; bintang: number; material: Partial<Record<Material, number>> };

const PETA_MATERIAL = materialJson as Record<string, Material>;

/** Material hasil jalur, mis. "J07" -> "bata". */
export function materialJalur(jalur: string): Material {
  const m = PETA_MATERIAL[jalur];
  if (!m) throw new Error(`Jalur tak dikenal: ${jalur}`);
  return m;
}

export function hitungHadiah(i: {
  status: HasilCek["status"];
  tingkat: number;
  jalur: string;
  belajarDariSalah: boolean;
  lancarBaru: boolean;
  /** Mode Sakti (combo cukup): XP dasar soal dikali; bonus lain tidak ikut. */
  sakti?: boolean;
}): Hadiah {
  if (i.status !== "benar") return { xp: 0, bintang: 0, material: {} };
  const h = hadiahJson;
  let xp = h.xpPerTingkat * i.tingkat * (i.sakti ? h.sakti.kaliXp : 1);
  let jumlah = h.materialDasar + i.tingkat;
  if (i.belajarDariSalah) xp += h.bonusBelajarDariSalahXp;
  if (i.lancarBaru) {
    xp += h.lancar.xp;
    jumlah += h.lancar.material;
  }
  return { xp, bintang: h.bintangBenar, material: { [materialJalur(i.jalur)]: jumlah } };
}

/** Combo setelah jawaban benar sekarang: jawaban benar beruntun di riwayat (lama → baru) yang jedanya rapat, ditambah 1. */
export function comboBenar(riwayat: { benar: boolean; dibuat: string }[], kini: number): number {
  const jeda = hadiahJson.sakti.jedaMenit * 60_000;
  let n = 1, sebelum = kini;
  for (let i = riwayat.length - 1; i >= 0; i--) {
    const t = Date.parse(riwayat[i].dibuat);
    if (!riwayat[i].benar || !(sebelum - t <= jeda)) break;
    n++; sebelum = t;
  }
  return n;
}
export const apakahSakti = (combo: number): boolean => combo >= hadiahJson.sakti.combo;

/** Jumlahkan dua hadiah. */
export function tambahHadiah(a: Hadiah, b: Hadiah): Hadiah {
  const material = { ...a.material };
  for (const [m, n] of Object.entries(b.material) as [Material, number][]) material[m] = (material[m] ?? 0) + n;
  return { xp: a.xp + b.xp, bintang: a.bintang + b.bintang, material };
}

/** Api Obor: +1 per hari belajar; padam bila jeda > maksJedaHariKosong hari kosong. */
export function apiObor(
  sebelum: { nilai: number; terakhir: string | null },
  hariIni: string,
): { nilai: number; terakhir: string } {
  if (sebelum.terakhir === null) return { nilai: 1, terakhir: hariIni };
  const selisih = selisihHari(sebelum.terakhir, hariIni);
  if (selisih <= 0) return { nilai: sebelum.nilai, terakhir: sebelum.terakhir > hariIni ? sebelum.terakhir : hariIni };
  // selisih 1 = hari berurutan (0 kosong); hari kosong = selisih - 1
  if (selisih - 1 <= hadiahJson.apiObor.maksJedaHariKosong) return { nilai: sebelum.nilai + 1, terakhir: hariIni };
  return { nilai: 1, terakhir: hariIni };
}
