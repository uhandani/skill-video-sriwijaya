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
/** Sesudah putus selama ini, lapisan penjaga menawarkan "Coba lagi" & "Kembali ke beranda". */
export const BATAS_KELUAR_MS = 45_000;
const tidur = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Panggilan dihentikan pengguna ("Kembali ke beranda") selagi putus; layar cukup mengabaikannya. */
export class GalatDitinggalkan extends Error {
  constructor() {
    super("ditinggalkan");
    this.name = "GalatDitinggalkan";
  }
}

type Perintah = "coba" | "tinggal";
/** Saluran tombol lapisan penjaga ke semua panggilan yang sedang putus. */
export function buatKendali() {
  const pendengar = new Set<(p: Perintah) => void>();
  const kirim = (p: Perintah) => [...pendengar].forEach((f) => f(p));
  return {
    cobaLagi: () => kirim("coba"),
    tinggalkan: () => kirim("tinggal"),
    dengar(f: (p: Perintah) => void) { pendengar.add(f); return () => { pendengar.delete(f); }; },
  };
}
export type Kendali = ReturnType<typeof buatKendali>;

export type OpsiSinyal = {
  batasMs?: number; jeda?: number[];
  /** true sekali setelah putus BATAS_KELUAR_MS; false sekali saat panggilan itu selesai. */
  saatMenyerah?: (menyerah: boolean) => void;
  kendali?: Kendali;
};

/**
 * Jalankan `fn`; gagal jaringan / > batasMs / 5xx = putus → `saatPutus(true)`, ulang terus dengan jeda 1s, 2s, 4s, 8s, lalu 8s.
 * GalatLayanan dilempar tanpa diulang. Setelah putus, `saatPutus(false)` dipanggil tepat sekali saat selesai.
 * Selagi putus, `kendali.cobaLagi()` memotong jeda dan `kendali.tinggalkan()` menolak dengan GalatDitinggalkan.
 */
export async function denganSinyal<T>(fn: () => Promise<T>, saatPutus: (putus: boolean) => void, opsi: OpsiSinyal = {}): Promise<T> {
  const batas = opsi.batasMs ?? BATAS_MS;
  const jeda = opsi.jeda?.length ? opsi.jeda : JEDA;
  let putus = false, menyerah = false;
  let timerKeluar: ReturnType<typeof setTimeout> | undefined;
  // Mengakhiri penantian yang sedang berjalan: dengan galat = tolak; tanpa galat = bangunkan jeda.
  let potong: ((galat?: Error) => void) | undefined;
  const tunggu = <U>(ms: number, pasang: (ok: (v: U) => void, tolak: (e: unknown) => void) => { waktuHabis(): void; potong(e?: Error): void }) => {
    let t: ReturnType<typeof setTimeout> | undefined;
    return new Promise<U>((ok, tolak) => {
      const p = pasang(ok, tolak);
      t = setTimeout(p.waktuHabis, ms);
      potong = p.potong;
    }).finally(() => { clearTimeout(t); potong = undefined; });
  };
  const lepas = opsi.kendali?.dengar((perintah) => {
    if (putus) potong?.(perintah === "tinggal" ? new GalatDitinggalkan() : undefined);
  });
  try {
    for (let i = 0; ; i++) {
      try {
        return await tunggu<T>(batas, (ok, tolak) => {
          Promise.resolve().then(fn).then(ok, tolak);
          return { waktuHabis: () => tolak(new Error("batas waktu")), potong: (e) => { if (e) tolak(e); } };
        });
      } catch (e) {
        if (e instanceof GalatLayanan || e instanceof GalatDitinggalkan) throw e;
        if (!putus) {
          putus = true;
          saatPutus(true);
          timerKeluar = setTimeout(() => { menyerah = true; opsi.saatMenyerah?.(true); }, BATAS_KELUAR_MS);
        }
        await tunggu<void>(jeda[Math.min(i, jeda.length - 1)], (ok, tolak) => ({ waktuHabis: () => ok(), potong: (g) => (g ? tolak(g) : ok()) }));
      }
    }
  } finally {
    lepas?.();
    clearTimeout(timerKeluar);
    if (menyerah) opsi.saatMenyerah?.(false);
    if (putus) saatPutus(false);
  }
}

/** Kait uji: `window.__udcationPutus = true` membuat lapisan jaringan berperilaku putus (demo & server). */
const putusUji = () => !!(globalThis as { __udcationPutus?: boolean }).__udcationPutus;

/** Bungkus layanan: tiap panggilan lewat penjaga sinyal (dan kait uji). */
export function layananBersinyal(l: Layanan, saatPutus: (putus: boolean) => void, opsi: OpsiSinyal = {}): Layanan {
  const jaga = <T>(f: () => Promise<T>) =>
    denganSinyal(() => (putusUji() ? Promise.reject(new Error("putus (uji)")) : f()), saatPutus, opsi);
  return {
    soalBaru: (simpul, mode) => jaga(() => l.soalBaru(simpul, mode)),
    jawab: (soalId, isi, detik) => jaga(() => l.jawab(soalId, isi, detik)),
    diagnostikMulai: (jalur) => jaga(() => l.diagnostikMulai(jalur)),
    duelMulai: () => jaga(() => l.duelMulai()),
    klasemen: () => jaga(() => l.klasemen()),
    dompet: () => jaga(() => l.dompet()),
    profil: () => jaga(() => l.profil()),
    aksi: (a) => jaga(() => l.aksi(a)),
  };
}

/**
 * Satu percobaan tanpa lapisan "Menunggu sinyal" dan tanpa ulang (untuk data latar, mis. profil game di lobby):
 * gagal jaringan / > batasMs / kait uji putus → ditolak; layar menampilkan tombol "Coba lagi" sendiri.
 */
export function sekaliCoba<T>(f: () => Promise<T>, batasMs = BATAS_MS): Promise<T> {
  if (putusUji()) return Promise.reject(new Error("putus (uji)"));
  let t: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([f(), new Promise<never>((_, tolak) => { t = setTimeout(() => tolak(new Error("batas waktu")), batasMs); })])
    .finally(() => clearTimeout(t));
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
