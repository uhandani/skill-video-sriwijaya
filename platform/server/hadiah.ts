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
}): Hadiah {
  if (i.status !== "benar") return { xp: 0, bintang: 0, material: {} };
  const h = hadiahJson;
  let xp = h.xpPerTingkat * i.tingkat;
  let jumlah = h.materialDasar + i.tingkat;
  if (i.belajarDariSalah) xp += h.bonusBelajarDariSalahXp;
  if (i.lancarBaru) {
    xp += h.lancar.xp;
    jumlah += h.lancar.material;
  }
  return { xp, bintang: h.bintangBenar, material: { [materialJalur(i.jalur)]: jumlah } };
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
