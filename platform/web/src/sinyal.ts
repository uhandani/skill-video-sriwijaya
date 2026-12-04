// Penjaga sinyal: panggilan server diulang terus sampai tersambung. Tidak ada latihan offline.
import type { Layanan } from "./data/layanan";

/** Jawaban pasti dari server (HTTP 4xx, mis. 400 {galat}, 401): tidak diulang. */
export class GalatLayanan extends Error {
  constructor(readonly status: number, readonly galat: string) {
    super(`${status} ${galat}`);
    this.name = "GalatLayanan";
  }
}

const BATAS_MS = 8000;
const JEDA = [1000, 2000, 4000, 8000];
const tidur = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function denganBatas<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const habis = new Promise<never>((_, tolak) => { t = setTimeout(() => tolak(new Error("batas waktu")), ms); });
  return Promise.race([p, habis]).finally(() => clearTimeout(t));
}

/**
 * Jalankan `fn`; gagal jaringan / > batasMs / 5xx = putus → `saatPutus(true)`, ulang terus dengan jeda 1s, 2s, 4s, 8s, lalu 8s.
 * GalatLayanan dilempar tanpa diulang. Setelah putus, `saatPutus(false)` dipanggil tepat sekali saat selesai.
 */
export async function denganSinyal<T>(
  fn: () => Promise<T>, saatPutus: (putus: boolean) => void, opsi: { batasMs?: number; jeda?: number[] } = {},
): Promise<T> {
  const batas = opsi.batasMs ?? BATAS_MS;
  const jeda = opsi.jeda?.length ? opsi.jeda : JEDA;
  let putus = false;
  try {
    for (let i = 0; ; i++) {
      try {
        return await denganBatas(Promise.resolve().then(fn), batas);
      } catch (e) {
        if (e instanceof GalatLayanan) throw e;
        if (!putus) { putus = true; saatPutus(true); }
        await tidur(jeda[Math.min(i, jeda.length - 1)]);
      }
    }
  } finally {
    if (putus) saatPutus(false);
  }
}

/** Kait uji: `window.__udcationPutus = true` membuat lapisan jaringan berperilaku putus (demo & server). */
const putusUji = () => !!(globalThis as { __udcationPutus?: boolean }).__udcationPutus;

/** Bungkus layanan: tiap panggilan lewat penjaga sinyal (dan kait uji). */
export function layananBersinyal(l: Layanan, saatPutus: (putus: boolean) => void): Layanan {
  const jaga = <T>(f: () => Promise<T>) =>
    denganSinyal(() => (putusUji() ? Promise.reject(new Error("putus (uji)")) : f()), saatPutus);
  return {
    soalBaru: (simpul, mode) => jaga(() => l.soalBaru(simpul, mode)),
    jawab: (soalId, isi, detik) => jaga(() => l.jawab(soalId, isi, detik)),
    diagnostikMulai: (jalur) => jaga(() => l.diagnostikMulai(jalur)),
    dompet: () => jaga(() => l.dompet()),
  };
}

/** Kirim jawaban; bila server bilang "terlalu-cepat" (jeda < 2 dtk), tunggu sebentar lalu kirim ulang soalId yang sama. */
export async function jawabSabar(l: Layanan, soalId: string, isi: { teks?: string; langkah?: string[] }, detik: number) {
  for (let i = 0; ; i++) {
    try {
      return await l.jawab(soalId, isi, detik);
    } catch (e) {
      if (!(e instanceof GalatLayanan && e.galat === "terlalu-cepat") || i >= 2) throw e;
      await tidur(2100);
    }
  }
}
