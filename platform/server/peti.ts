// Peti harta harian (murni): isi ditentukan siswa + tanggal, jadi tidak bisa diundi ulang. Gratis, sekali sehari, selalu berisi.
import { konten, type IsiPeti } from "./kontenGame";

/** FNV-1a 32-bit. */
export function hash(teks: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < teks.length; i++) h = Math.imul(h ^ teks.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Pengaduk akhir (murmur3): tanggal berurutan tidak memberi peti yang berpola. */
function aduk(h: number): number {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export function isiPeti(siswaId: string, tanggal: string): IsiPeti {
  const { isi } = konten().peti;
  let n = aduk(hash(`peti|${siswaId}|${tanggal}`)) % isi.reduce((t, x) => t + x.bobot, 0);
  for (const x of isi) { if (n < x.bobot) return x; n -= x.bobot; }
  return isi[isi.length - 1];
}
