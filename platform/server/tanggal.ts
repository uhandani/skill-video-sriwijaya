// Tanggal zona Asia/Jakarta (WIB = UTC+7 tetap, tanpa DST). Aman untuk browser & Deno.
const MS_HARI = 86_400_000;
const GESER_WIB = 7 * 3_600_000;

/** Waktu epoch (ms) -> "YYYY-MM-DD" menurut WIB. */
export function tanggalWIB(ms: number): string {
  return new Date(ms + GESER_WIB).toISOString().slice(0, 10);
}

/** Senin pada minggu yang memuat tanggal itu: "2026-12-24" (Kamis) -> "2026-12-21". */
export function seninMinggu(tanggal: string): string {
  const ms = Date.parse(`${tanggal}T00:00:00Z`);
  const mundur = (new Date(ms).getUTCDay() + 6) % 7; // Senin = 0
  return new Date(ms - mundur * MS_HARI).toISOString().slice(0, 10);
}

/** Awal hari WIB sebagai ISO UTC: "2026-12-21" -> "2026-12-20T17:00:00.000Z". */
export const awalHariWIB = (tanggal: string): string => new Date(Date.parse(`${tanggal}T00:00:00Z`) - GESER_WIB).toISOString();

/** Selisih hari kalender antara dua "YYYY-MM-DD" (b - a). */
export function selisihHari(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / MS_HARI);
}
