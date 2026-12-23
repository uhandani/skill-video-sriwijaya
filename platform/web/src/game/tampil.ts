// Pembantu tampilan game (murni). Isi game dari JSON (kontenGame) — tanpa templat & kunci, aman di chunk utama.
import { konten, type Gelar } from "../../../server/kontenGame";
import type { Material } from "../../../server/hadiah";
import { JALUR_UJI } from "../konten";

export const MATERIAL: { id: Material; ikon: string; nama: string }[] = [
  { id: "bata", ikon: "🧱", nama: "bata" },
  { id: "kayu", ikon: "🪵", nama: "kayu" },
  { id: "emas", ikon: "🪙", nama: "emas" },
  { id: "rempah", ikon: "🌶️", nama: "rempah" },
  { id: "songket", ikon: "🧵", nama: "songket" },
];

/** Jalur ini sudah punya soal (templat)? JALUR_UJI dijaga sama dengan daftar templat oleh tes. */
export const adaSoal = (jalur: string): boolean => (JALUR_UJI as readonly string[]).includes(jalur);

type Kemajuan = { n: number; target: number; persen: number };
const persen = (n: number, target: number) => (target > 0 ? Math.round((Math.min(n, target) / target) * 100) : 100);

/** Kemajuan titah bisa melebihi target (server tidak membatasi): tampilan dibatasi target. */
export function kemajuanTitah(t: { kemajuan: number; target: number }): Kemajuan {
  return { n: Math.min(t.kemajuan, t.target), target: t.target, persen: persen(t.kemajuan, t.target) };
}

/** Bilah XP dari awal gelar sekarang ke gelar berikut; null bila sudah gelar tertinggi. */
export function kemajuanGelar(xp: number, gelar: Gelar, berikut: Gelar | null): Kemajuan | null {
  if (!berikut) return null;
  const target = berikut.xpMin - gelar.xpMin;
  const n = Math.max(0, Math.min(xp - gelar.xpMin, target));
  return { n, target, persen: persen(n, target) };
}

export const namaKerajaan = (id: string): string => konten().kerajaan.find((k) => k.id === id)?.nama ?? id;
export const ikonPakaian = (id: string | null): string => konten().pakaian.find((p) => p.id === id)?.ikon ?? "🧑";
