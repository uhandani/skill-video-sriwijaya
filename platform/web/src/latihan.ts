import type { Status } from "../../src/peta";
import { JALUR_UJI, simpulJalur } from "./konten";

export function simpulLatihanBerikut(jalur: string, status: Record<string, Status>): string | null {
  return simpulJalur(jalur).find((s) => status[s.id] !== "kuasai")?.id ?? null;
}

/** Tujuan tombol "Main": jalur pertama yang belum tuntas — tes bila belum pernah, selain itu simpul berikutnya. */
export function tujuanMain(status: Record<string, Status>): { ke: string; jalur: string | null } {
  for (const j of JALUR_UJI) {
    if (!simpulJalur(j).some((s) => status[s.id])) return { ke: `/tes/${j}`, jalur: j };
    const berikut = simpulLatihanBerikut(j, status);
    if (berikut) return { ke: `/latihan/${berikut}`, jalur: j };
  }
  return { ke: "/peta", jalur: null };
}
