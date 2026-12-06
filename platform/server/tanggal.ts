// Tanggal zona Asia/Jakarta (WIB = UTC+7 tetap, tanpa DST). Aman untuk browser & Deno.
const MS_HARI = 86_400_000;
const GESER_WIB = 7 * 3_600_000;

/** Waktu epoch (ms) -> "YYYY-MM-DD" menurut WIB. */
export function tanggalWIB(ms: number): string {
  return new Date(ms + GESER_WIB).toISOString().slice(0, 10);
}

/** Selisih hari kalender antara dua "YYYY-MM-DD" (b - a). */
export function selisihHari(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / MS_HARI);
}
