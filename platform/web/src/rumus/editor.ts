// Penyunting rumus (murni): teks + posisi kursor. Kotak isian ditulis [ ]: pecahan "[3]/[7]", akar "√[2]", campuran "[1] [3]/[4]".
import { pasangan } from "./urai";

export type Isi = { s: string; k: number };
export type Kunci = "pecahan" | "campuran" | "akar" | "hapus" | "hapusDepan" | "kiri" | "kanan" | { ketik: string };
export const MAKS = 200;

/** Posisi di antara dua bagian satu bentuk (mis. antara garis dan kotak bawah) dilompati kursor. */
function terlarang(s: string, k: number): boolean {
  const p = s[k - 1], c = s[k];
  return (c === "[" && (p === "/" || p === "√" || p === "^" || p === " ")) || (p === "]" && (c === "/" || (c === " " && s[k + 1] === "[")));
}
export function geser({ s, k }: Isi, arah: 1 | -1): Isi {
  let j = k + arah;
  while (j > 0 && j < s.length && terlarang(s, j)) j += arah;
  return { s, k: Math.max(0, Math.min(s.length, j)) };
}

const pembuka = (s: string, i: number) => pasangan(s, i, s.length, -1);
/** Awal bilangan/huruf/kurung yang menempel di kiri kursor: itulah pembilangnya bila tombol pecahan ditekan (seperti di Word). */
function awalSuku(s: string, k: number): number {
  let j = k;
  while (j > 0) {
    const c = s[j - 1];
    if (/[\p{L}\d²³₀√]/u.test(c) || (/[.,]/.test(c) && /\d/.test(s[j - 2] ?? "") && /\d/.test(s[j] ?? ""))) { j--; continue; }
    if (c !== ")" && c !== "]") break;
    const m = pembuka(s, j - 1);
    if (m < 0) break;
    if (c === "]") { if (s[m - 1] !== "√" && s[m - 1] !== "^") break; j = m - 1; } else j = m;
  }
  return j;
}
const ganti = (s: string, a: number, z: number, isi: string) => s.slice(0, a) + isi + s.slice(z);

function hapus({ s, k }: Isi): Isi {
  const c = s[k - 1];
  if (k <= 0) return { s, k: 0 };
  if (c === "]") return hapus({ s, k: k - 1 }); // masuk ke kotak lalu hapus isinya
  if (c !== "[") return { s: ganti(s, k - 1, k, ""), k: k - 1 };

  const m = pasangan(s, k - 1), isi = s.slice(k, m), p = s[k - 2];
  if (m < 0) return { s: ganti(s, k - 1, k, ""), k: k - 1 };
  if (p === "√" || p === "^") return { s: ganti(s, k - 2, m + 1, isi), k: k - 2 }; // akar dibuka, isinya tetap
  const sendiri = p !== "/" && s[m + 1] !== "/" && !s.startsWith("] [", m); // kotak yang bentuknya sudah dibongkar
  if (sendiri) return { s: ganti(s, k - 1, m + 1, isi), k: k - 1 };
  if (isi) return geser({ s, k }, -1);
  if (p === "/") { // penyebut kosong → tinggal pembilangnya
    const b = pembuka(s, k - 3), atas = s.slice(b + 1, k - 3);
    return { s: ganti(s, b, m + 1, atas), k: b + atas.length };
  }
  const sisa = /^\]( \[\])?\/\[\]/.exec(s.slice(m)); // kotak kosong & kotak sesudahnya juga kosong → buang bentuknya
  if (sisa) {
    const a = p === " " ? k - 2 : k - 1; // " []/[]" sesudah bilangan bulat ikut membuang spasinya
    return { s: ganti(s, a, m + sisa[0].length, ""), k: a };
  }
  if (s.startsWith("] [", m)) return { s: ganti(s, k - 1, m + 2, ""), k: k - 1 }; // campuran tanpa bilangan bulat → pecahan biasa
  return geser({ s, k }, -1);
}

/** Teks hasil suntingan bebas (blok lalu hapus, tempel): kotak yang pasangannya hilang dibuang. */
export function rapikan(s: string): string {
  let d = 0;
  for (const c of s) if (c === "[") d++; else if (c === "]" && --d < 0) break;
  return d === 0 ? s : s.replace(/[[\]]/g, "");
}

export function sunting(i: Isi, kunci: Kunci): Isi {
  const { s, k } = i;
  if (kunci === "kiri") return geser(i, -1);
  if (kunci === "kanan") return geser(i, 1);
  if (kunci === "hapus") return hapus(i);
  if (kunci === "hapusDepan") return k < s.length ? hapus(geser(i, 1)) : i;
  const hasil = tambah(s, k, kunci);
  return hasil.s.length > MAKS ? i : hasil;
}
function tambah(s: string, k: number, kunci: Exclude<Kunci, "hapus" | "hapusDepan" | "kiri" | "kanan">): Isi {
  if (typeof kunci === "object") return { s: ganti(s, k, k, kunci.ketik), k: k + kunci.ketik.length };
  if (kunci === "akar") return { s: ganti(s, k, k, "√[]"), k: k + 2 };
  if (kunci === "campuran")
    return /\d$/.test(s.slice(0, k)) ? { s: ganti(s, k, k, " []/[]"), k: k + 2 } : { s: ganti(s, k, k, "[] []/[]"), k: k + 1 };
  if (s.startsWith("]/[", k) && s[k - 1] !== "[") return { s, k: k + 3 }; // sudah di pembilang → turun ke penyebut
  const a = awalSuku(s, k);
  if (a === k) return { s: ganti(s, k, k, "[]/[]"), k: k + 1 };
  let atas = s.slice(a, k);
  if (atas[0] === "(" && pasangan(atas, 0) === atas.length - 1) atas = atas.slice(1, -1); // (v−u) → v−u di atas garis
  return { s: ganti(s, a, k, `[${atas}]/[]`), k: a + atas.length + 4 };
}
