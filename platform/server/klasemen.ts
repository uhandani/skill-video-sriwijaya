// Klasemen mini sekelas (murni). HP hanya menerima nama pendek + nilai: tanpa id, tanpa email, tanpa daftar seluruh kelas.
import type { NilaiKelas } from "./gudang";

export type BarisKlasemen = { peringkat: number; nama: string; nilai: number; saya: boolean };
export type Klasemen = { minggu: BarisKlasemen[]; duel: BarisKlasemen[]; mulaiMinggu: string };

const TERATAS = 5;

/** "Siti Nur Aisyah" → "Siti A."; satu kata tetap. */
export function namaPendek(nama: string): string {
  const k = nama.trim().split(/\s+/).filter(Boolean);
  if (!k.length) return "Pendekar";
  return k.length === 1 ? k[0] : `${k[0]} ${k[k.length - 1][0].toUpperCase()}.`;
}

/** 5 teratas + saya + satu orang tepat di atas saya (target terdekat). Nilai 0 tidak ditampilkan, kecuali saya. */
export function susunKlasemen(nilai: NilaiKelas[], siswaId: string, kolom: "xp" | "duel"): BarisKlasemen[] {
  const urut = nilai
    .filter((x) => x[kolom] > 0 || x.siswaId === siswaId)
    .sort((a, b) => b[kolom] - a[kolom] || Number(b.siswaId === siswaId) - Number(a.siswaId === siswaId) || a.nama.localeCompare(b.nama));
  const saya = urut.findIndex((x) => x.siswaId === siswaId);
  return urut
    .map((x, i) => ({ peringkat: i + 1, nama: namaPendek(x.nama), nilai: x[kolom], saya: i === saya }))
    .filter((_, i) => i < TERATAS || i === saya || i === saya - 1);
}
