// Aturan pertarungan di layar latihan (murni). Hanya tampilan & rasa: nilai, XP, dan "Lancar!" tetap dihitung server.
import jurusJson from "../../../konten/game/jurus.json";

export type Jurus = { jurus: string; dialog: string };
const JURUS = jurusJson as { biasa: Jurus[]; pola: Record<string, Jurus> };

export const HP = 100;
export const PERISAI_MAKS = 3;
export const RUSAK = { serang: 20, kritis: 35, saktiKali: 1.4, bosPola: 24, bosBiasa: 12 };
/** Kritis = benar dalam 60% target waktu simpul. */
export const batasKritis = (targetDetik: number): number => Math.round(targetDetik * 0.6);

export type JenisAksi = "serang" | "kritis" | "tangkis" | "kena" | "tertahan";
export type AksiTarung = {
  /** Naik terus: pemicu animasi. */
  n: number;
  jenis: JenisAksi;
  rusak: number;
  sakti: boolean;
  /** Bos tumbang pada aksi ini (ronde baru dimulai). */
  menang: boolean;
  /** HP siswa habis pada aksi ini; langsung dipulihkan sebagian. */
  tumbang: boolean;
  jurus: Jurus | null;
};
export type Tarung = {
  aku: number; bos: number; perisai: number; ronde: number;
  /** Soal ini kesempatan "Tangkis Balik": benar = setengah serangan. */
  tangkis: boolean;
  combo: number; sakti: boolean;
  aksi: AksiTarung | null;
};
export const tarungBaru = (): Tarung => ({ aku: HP, bos: HP, perisai: 1, ronde: 1, tangkis: false, combo: 0, sakti: false, aksi: null });

/** Jurus balasan bos untuk pola salah; pola tak dikenal → jurus biasa bergiliran. */
export const jurusPola = (polaId: string | null, giliran = 0): Jurus =>
  (polaId && JURUS.pola[polaId]) || JURUS.biasa[giliran % JURUS.biasa.length];

export type HasilTarung = { status: string; polaId: string | null; combo?: number; sakti?: boolean };

/** Terapkan satu hasil jawaban. "tak-terbaca" tidak mengubah apa pun (soal masih terbuka). */
export function serang(t: Tarung, h: HasilTarung, detik: number, targetDetik: number): Tarung {
  if (h.status === "tak-terbaca") return t;
  const n = (t.aksi?.n ?? 0) + 1;
  if (h.status === "benar") {
    const sakti = !!h.sakti, kritis = detik <= batasKritis(targetDetik);
    const penuh = (kritis ? RUSAK.kritis : RUSAK.serang) * (sakti ? RUSAK.saktiKali : 1);
    const rusak = Math.round(t.tangkis ? penuh / 2 : penuh);
    const sisa = t.bos - rusak, menang = sisa <= 0;
    return {
      ...t, bos: menang ? HP : sisa, ronde: t.ronde + (menang ? 1 : 0), tangkis: false,
      aku: menang ? Math.min(HP, t.aku + 30) : t.aku, // menang satu ronde memulihkan tenaga
      perisai: kritis ? Math.min(PERISAI_MAKS, t.perisai + 1) : t.perisai,
      combo: h.combo ?? t.combo + 1, sakti,
      aksi: { n, jenis: t.tangkis ? "tangkis" : kritis ? "kritis" : "serang", rusak, sakti, menang, tumbang: false, jurus: null },
    };
  }
  const pola = h.status === "pola";
  const jurus = jurusPola(h.polaId, n);
  const dasar = { ...t, tangkis: pola, combo: 0, sakti: false };
  if (t.perisai > 0)
    return { ...dasar, perisai: t.perisai - 1, aksi: { n, jenis: "tertahan", rusak: 0, sakti: false, menang: false, tumbang: false, jurus } };
  const rusak = pola ? RUSAK.bosPola : RUSAK.bosBiasa;
  const sisa = t.aku - rusak, tumbang = sisa <= 0;
  return { ...dasar, aku: tumbang ? HP / 2 : sisa, aksi: { n, jenis: "kena", rusak, sakti: false, menang: false, tumbang, jurus } };
}
