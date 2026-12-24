// Julukan "Rapor Pendekar" dari gaya main (murni): jalur yang paling sering dijawab benar × gaya yang paling menonjol.
import type { BarisJawaban } from "../data/tipe";

export type Gaya = "teliti" | "kilat" | "tangguh" | "rajin" | "perintis";
export const JULUKAN: Record<string, Record<Gaya, string>> = {
  J07: {
    teliti: "Penakluk Pecahan Tanpa Ampun", kilat: "Kilat Pembelah Pecahan", tangguh: "Pendekar Pecahan Pantang Mundur",
    rajin: "Penjaga Lumbung Pecahan", perintis: "Perintis Jalan Pecahan",
  },
  J12: {
    teliti: "Penyeimbang Persamaan Sejati", kilat: "Pemburu X Secepat Angin", tangguh: "Pengejar X Pantang Menyerah",
    rajin: "Penjaga Gerbang Persamaan", perintis: "Perintis Pencari X",
  },
  J13: {
    teliti: "Arsitek Rumus Tanpa Cela", kilat: "Ahli Fisika Kilat", tangguh: "Penjinak Rumus Bandel",
    rajin: "Mekanik Rumus Harian", perintis: "Perintis Langit Rumus",
  },
};
const UMUM: Record<Gaya, string> = {
  teliti: "Mata Elang Nusantara", kilat: "Secepat Kilat Nusantara", tangguh: "Pantang Mundur Nusantara", rajin: "Penjaga Api Nusantara", perintis: "Pendekar Baru Nusantara",
};

type Baris = Pick<BarisJawaban, "simpul" | "status" | "detik" | "polaId">;

/** Gaya main dari jawaban urut lama → baru. `target` = target detik sebuah simpul. */
export function gayaMain(r: Baris[], target: (simpul: string) => number, apiObor = 0): Gaya {
  const benar = r.filter((x) => x.status === "benar");
  if (benar.length < 5) return apiObor >= 3 ? "rajin" : "perintis";
  const cepat = benar.filter((x) => x.detik <= target(x.simpul) * 0.6).length / benar.length;
  // Bangkit: benar tepat setelah jawaban salah pada simpul yang sama.
  let bangkit = 0;
  r.forEach((x, i) => {
    if (x.status !== "benar") return;
    const lalu = r.slice(0, i).reverse().find((y) => y.simpul === x.simpul);
    if (lalu && lalu.status !== "benar") bangkit++;
  });
  if (r.length >= 10 && benar.length / r.length >= 0.9) return "teliti";
  if (cepat >= 0.7) return "kilat";
  if (bangkit >= 3) return "tangguh";
  return apiObor >= 3 || r.length >= 40 ? "rajin" : "perintis";
}

/** Jalur dengan jawaban benar terbanyak; null bila belum ada. */
export function jalurAndalan(r: Baris[]): string | null {
  const n = new Map<string, number>();
  for (const x of r) if (x.status === "benar") { const j = x.simpul.split("-")[0]; n.set(j, (n.get(j) ?? 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

export function julukan(r: Baris[], target: (simpul: string) => number, apiObor = 0): string {
  const jalur = jalurAndalan(r);
  return ((jalur && JULUKAN[jalur]) || UMUM)[gayaMain(r, target, apiObor)];
}
