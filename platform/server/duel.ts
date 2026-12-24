// Duel Cepat 60 Detik (murni): state sesi, skor, pilihan simpul. Skor dihitung server, bukan HP.
// Sesi duel disimpan di tabel sesi yang sudah ada (jalur "DUEL-<tanggal WIB>"), jadi tidak butuh migrasi.
import { DUEL } from "./kontenGame";

export type StateDuel = {
  versi: 1; jenis: "duel"; mulai: number; soalId: string;
  skor: number; benar: number; salah: number; combo: number; comboMaks: number;
};
export type HasilDuel = Pick<StateDuel, "skor" | "benar" | "salah" | "combo" | "comboMaks"> & { tambah: number };

export const kunciDuel = (tanggal: string): string => `DUEL-${tanggal}`;
export const duelBaru = (mulai: number, soalId: string): StateDuel =>
  ({ versi: 1, jenis: "duel", mulai, soalId, skor: 0, benar: 0, salah: 0, combo: 0, comboMaks: 0 });

export function bacaDuel(x: unknown): StateDuel | null {
  const s = x as Partial<StateDuel> | null;
  if (!s || s.versi !== 1 || s.jenis !== "duel" || typeof s.soalId !== "string") return null;
  const angka = [s.mulai, s.skor, s.benar, s.salah, s.combo, s.comboMaks];
  return angka.every((n) => typeof n === "number" && Number.isFinite(n)) ? { ...(s as StateDuel) } : null;
}

/** Waktu duel sudah lewat? Ada sedikit toleransi untuk sinyal lambat. */
export const duelHabis = (s: StateDuel, kini: number): boolean => kini - s.mulai > DUEL.detik * 1000 + DUEL.toleransiMs;

/** Benar: poin dasar + bonus combo (dibatasi). Salah: combo putus, skor tidak dikurangi. */
export function catatDuel(s: StateDuel, benar: boolean): { state: StateDuel; tambah: number } {
  if (!benar) return { state: { ...s, salah: s.salah + 1, combo: 0 }, tambah: 0 };
  const combo = s.combo + 1;
  const tambah = DUEL.poinBenar + DUEL.poinCombo * Math.min(combo - 1, DUEL.comboMaks);
  return { state: { ...s, skor: s.skor + tambah, benar: s.benar + 1, combo, comboMaks: Math.max(s.comboMaks, combo) }, tambah };
}

/** Simpul soal ke-n (0-based): semua siswa mendapat urutan jenis soal yang sama supaya adil. */
export const simpulDuel = (n: number): string => DUEL.simpul[n % DUEL.simpul.length];
