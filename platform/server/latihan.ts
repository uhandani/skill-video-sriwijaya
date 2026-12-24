// Aturan latihan bersama server & web. Murni (tanpa Node built-in): aman untuk browser & Deno.

export type CatatanLatihan = { simpul: string; benar: boolean; detik: number; polaId?: string };

/** Lancar: 10 jawaban latihan terakhir di simpul ini, akurasi ≥ 0,9 dan rata-rata detik < target. */
export function sudahLancar(riwayat: CatatanLatihan[], simpul: string, targetDetik: number): boolean {
  const akhir = riwayat.filter((r) => r.simpul === simpul).slice(-10);
  if (akhir.length < 10) return false;
  const benar = akhir.filter((r) => r.benar).length;
  const rata = akhir.reduce((s, r) => s + r.detik, 0) / akhir.length;
  return benar / akhir.length >= 0.9 && rata < targetDetik;
}

/** Persamaan awal dari teks soal J12 ("Selesaikan: 2x + 3 = 11. …"); null bila bukan soal persamaan. */
export const persamaanSoal = (teks: string): string | null =>
  /(?:Selesaikan:|Jadi) (.+?=.+?)\.(?: |$)/.exec(teks)?.[1].replace(/−/g, "-") ?? null;
