/**
 * Kunci jawaban di browser — HANYA untuk mode demo (dimuat lewat layananDemo, import() dinamis).
 * Bundel produksi tidak memuat modul ini: penilaian ada di server.
 */
import { SEMUA_TEMPLAT } from "../../konten/templat";
import { keTeks } from "../../src/pecahan";
import { buatSoal, type Jawaban } from "../../src/templat";

const teksJawaban = (j: Jawaban) => (j.jenis === "bilangan" ? keTeks(j.nilai) : j.teks);

/** Contoh jawaban pola salah pertama untuk soal templatId + seed; null bila tak ada. */
export function contohPolaSoal(templatId: string, seed: number): string | null {
  const t = SEMUA_TEMPLAT.find((x) => x.id === templatId);
  const p = t ? buatSoal(t, seed).pola[0] : undefined;
  return p ? teksJawaban(p.jawaban) : null;
}

/** Kunci jawaban (teks) untuk soal templatId + seed; null bila templat tak dikenal. Hanya untuk uji E2E demo. */
export function kunciSoal(templatId: string, seed: number): string | null {
  const t = SEMUA_TEMPLAT.find((x) => x.id === templatId);
  return t ? teksJawaban(buatSoal(t, seed).kunci) : null;
}
