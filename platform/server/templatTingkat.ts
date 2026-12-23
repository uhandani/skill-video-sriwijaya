// Tingkat kesulitan templat soal, dipakai inti (hadiah) dan profilGame (kepingan). Aman untuk browser & Deno.
import { SEMUA_TEMPLAT } from "../konten/templat";

/** Tingkat templat; undefined bila templat tidak ada (mis. baris jawaban lama). */
export function tingkatTemplat(templatId: string): number | undefined {
  return SEMUA_TEMPLAT.find((x) => x.id === templatId)?.tingkat;
}

/** Seperti tingkatTemplat, tetapi templat tak dikenal adalah galat. */
export function templatTingkat(templatId: string): number {
  const t = tingkatTemplat(templatId);
  if (t === undefined) throw new Error(`templat tak dikenal: ${templatId}`);
  return t;
}
