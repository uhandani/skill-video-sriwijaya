// Pembantu tampilan game (murni). Isi game dari JSON (kontenGame) — tanpa templat & kunci, aman di chunk utama.
import { konten, type Gelar, type Syarat, type Tokoh } from "../../../server/kontenGame";
import type { GalatAksi } from "../../../server/aksi";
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

type Hadiah = { xp?: number; material?: Partial<Record<Material, number>> };
/** "+50 XP +15 🧱" */
export const teksHadiah = (h: Hadiah): string =>
  [h.xp ? `+${h.xp} XP` : "", ...MATERIAL.filter((m) => h.material?.[m.id]).map((m) => `+${h.material![m.id]} ${m.ikon}`)].filter(Boolean).join(" ");

/** Biaya per material dengan status cukup/kurang terhadap dompet. */
export function rincianBiaya(biaya: Partial<Record<Material, number>>, dompet: Record<Material, number>) {
  return MATERIAL.filter((m) => biaya[m.id]).map((m) => ({ ...m, perlu: biaya[m.id]!, punya: dompet[m.id], cukup: dompet[m.id] >= biaya[m.id]! }));
}

const namaGelar = (id: string) => konten().gelar.find((g) => g.id === id)?.nama ?? id;
const namaEvent = (id: string) => konten().event.find((e) => e.id === id)?.nama ?? id;

/** Syarat buka dalam kalimat pendek; null = bebas. */
export function teksSyarat(s: Syarat): string | null {
  if (!s) return null;
  return [
    s.kerajaan && `Nyalakan ${namaKerajaan(s.kerajaan)}`,
    s.dikuasai && `Kuasai ${namaKerajaan(s.dikuasai)}`,
    s.gelar && `Capai gelar ${namaGelar(s.gelar)}`,
    s.event && `Tuntaskan ${namaEvent(s.event)}`,
  ].filter(Boolean).join(" · ");
}

/** Syarat tokoh seperti di server: tokoh penjaga kerajaan terbuka bila kerajaannya dikuasai. */
export function syaratTokoh(t: Tokoh): Syarat {
  const k = konten().kerajaan.find((x) => x.tokoh === t.id);
  return k ? { dikuasai: k.id } : t.syarat;
}

const PESAN: Partial<Record<GalatAksi, string>> = {
  "material-kurang": "Material belum cukup — ayo latihan lagi!",
  "petak-terisi": "Petak ini sudah terisi — pilih petak kosong lain, ya.",
  "sudah-dibangun": "Bangunan ini sudah ada di kerajaanmu — naikkan levelnya saja.",
  "level-maks": "Bangunan ini sudah mencapai level tertinggi.",
  "terkunci": "Masih terkunci — penuhi syaratnya dulu, ya.",
  "event-tidak-aktif": "Event sedang tidak berlangsung — tunggu jadwalnya, ya.",
  "sudah": "Sudah diklaim sebelumnya.",
  "belum-selesai": "Belum tercapai — kumpulkan poinnya dulu.",
};
/** Galat aksi server → pesan ramah. `syarat` dipakai untuk menjelaskan `syarat-belum`. */
export function pesanGalat(kode: string, syarat?: Syarat): string {
  if (kode === "syarat-belum") {
    const t = syarat ? teksSyarat(syarat) : null;
    return t ? `Syarat belum terpenuhi: ${t}. Terus belajar untuk membukanya!` : "Syarat belum terpenuhi — terus belajar untuk membukanya!";
  }
  return PESAN[kode as GalatAksi] ?? "Aksi gagal. Coba lagi sebentar lagi.";
}

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const urai = (t: string) => { const [y, m, d] = t.split("-").map(Number); return { y, m, d }; };
/** "2027-04-14" → "14 April 2027" */
export const teksTanggal = (t: string): string => { const a = urai(t); return `${a.d} ${BULAN[a.m - 1]} ${a.y}`; };
/** "2027-04-14","2027-04-28" → "14–28 April 2027"; beda bulan/tahun ditulis lengkap. */
export function teksJadwal(mulai: string, selesai: string): string {
  const a = urai(mulai), b = urai(selesai);
  if (a.y === b.y && a.m === b.m) return `${a.d}–${b.d} ${BULAN[b.m - 1]} ${b.y}`;
  if (a.y === b.y) return `${a.d} ${BULAN[a.m - 1]} – ${b.d} ${BULAN[b.m - 1]} ${b.y}`;
  return `${a.d} ${BULAN[a.m - 1]} ${a.y} – ${b.d} ${BULAN[b.m - 1]} ${b.y}`;
}

/** Status event untuk layar; `hariIni` = tanggal WIB "YYYY-MM-DD". */
export function statusEvent(e: { mulai: string; selesai: string; aktif: boolean }, hariIni: string): "aktif" | "belum" | "selesai" {
  if (e.aktif) return "aktif";
  // Hanya "selesai" bila jelas lewat; tanggal ponsel di dalam rentang tapi server bilang tidak aktif → netral "belum".
  return hariIni > e.selesai ? "selesai" : "belum";
}
