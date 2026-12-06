import type { Status } from "../../src/peta";
import { simpulJalur } from "./konten";

export function simpulLatihanBerikut(jalur: string, status: Record<string, Status>): string | null {
  return simpulJalur(jalur).find((s) => status[s.id] !== "kuasai")?.id ?? null;
}
