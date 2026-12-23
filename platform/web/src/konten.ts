/** Konten tanpa kunci jawaban (peta, nama pola, modul) — aman di bundel produksi. Soal & penilaian ada di server. */
import petaJson from "../../konten/peta.json";
import polaJson from "../../konten/pola-salah.json";
import type { Peta, Simpul } from "../../src/peta";

export const JALUR_UJI = ["J07", "J12", "J13"] as const;
export const NAMA_JALUR: Record<string, string> = { J07: "Pecahan", J12: "Persamaan linear", J13: "Ubah rumus fisika" };
export const PETA = petaJson as Peta;
const POLA = new Map((polaJson as { id: string; nama: string; sebut: string; tunjukkan: string }[]).map((p) => [p.id, p]));

// Modul dimuat malas (chunk terpisah per simpul): teksnya menyebut id templat, chunk utama tetap bersih.
const MODUL = import.meta.glob("../../konten/modul/*.md", { query: "?raw", import: "default" }) as Record<string, () => Promise<string>>;

export type Umpan = { sebut: string; tunjukkan: string };

export const simpulJalur = (jalur: string): Simpul[] =>
  PETA.simpul.filter((s) => s.jalur === jalur).sort((a, b) => a.urutan - b.urutan);

export const infoSimpul = (id: string): Simpul | undefined => PETA.simpul.find((s) => s.id === id);
export const namaPola = (id: string): string => POLA.get(id)?.nama ?? id;

export function umpanPola(polaId: string): Umpan | undefined {
  const p = POLA.get(polaId);
  return p && { sebut: p.sebut, tunjukkan: p.tunjukkan };
}

export const modulSimpul = async (simpul: string): Promise<string | null> => (await MODUL[`../../konten/modul/${simpul}.md`]?.()) ?? null;
