// Pembantu tampilan game (murni). Isi game dari JSON (kontenGame) — tanpa templat & kunci, aman di chunk utama.
import hadiahJson from "../../../konten/game/hadiah.json";
import { konten, type Gelar, type Manfaat, type Syarat, type Tokoh } from "../../../server/kontenGame";
import type { GalatAksi } from "../../../server/aksi";
import type { Material } from "../../../server/hadiah";
import { selisihHari } from "../../../server/tanggal";
import { JALUR_UJI } from "../konten";

export const MATERIAL: { id: Material; ikon: string; nama: string }[] = [
  { id: "bata", ikon: "🧱", nama: "bata" },
  { id: "kayu", ikon: "🪵", nama: "kayu" },
  { id: "emas", ikon: "🪙", nama: "emas" },
  { id: "rempah", ikon: "🌶️", nama: "rempah" },
  { id: "songket", ikon: "🧵", nama: "songket" },
];

const maksKosong = hadiahJson.apiObor.maksJedaHariKosong;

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

/** "+2 XP, +1 rempah" (kata, bukan ikon). */
export const teksBonus = (h: Hadiah): string =>
  [h.xp ? `+${h.xp} XP` : "", ...MATERIAL.filter((m) => h.material?.[m.id]).map((m) => `+${h.material![m.id]} ${m.nama}`)].filter(Boolean).join(", ");

/** Manfaat bangunan pada level itu, untuk tiap jawaban benar. `ringkas` = tanpa keterangan. */
export function teksManfaat(m: Manfaat, level: number, ringkas = false): string {
  const kali = <T extends number | undefined>(n: T) => (n ?? 0) * level;
  const material = Object.fromEntries(Object.entries(m.material ?? {}).map(([k, n]) => [k, n * level]));
  const tetap = [teksBonus({ xp: kali(m.xp), material }), m.materialJalur ? `+${kali(m.materialJalur)} ${ringkas ? "bahan" : "bahan jalur yang dilatih"}` : ""].filter(Boolean).join(", ");
  return [
    tetap && (ringkas ? tetap : `${tetap} tiap jawaban benar`),
    m.xpBelajarDariSalah ? `+${kali(m.xpBelajarDariSalah)} XP ${ringkas ? "bangkit" : "saat benar setelah kena pola salah"}` : "",
  ].filter(Boolean).join(", ");
}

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

export const namaKeadaan = (k: { dikuasai: boolean; menyala: boolean }): "dikuasai" | "menyala" | "padam" => (k.dikuasai ? "dikuasai" : k.menyala ? "menyala" : "padam");

const TONGGAK = [3, 7, 14, 30, 60, 100, 365];
/** Api Nusantara (beruntun belajar) untuk lobby. `hariIni` = tanggal WIB. */
export function keadaanApi(d: { apiObor: number; terakhirBelajar: string | null }, hariIni: string) {
  const kosong = d.terakhirBelajar ? selisihHari(d.terakhirBelajar, hariIni) - 1 : Infinity; // hari tanpa belajar di antaranya
  const nyala: "menyala" | "bara" | "padam" = !d.terakhirBelajar || kosong > maksKosong ? "padam" : kosong < 0 ? "menyala" : "bara";
  const n = nyala === "padam" ? 0 : d.apiObor;
  const target = TONGGAK.find((t) => t > n) ?? n + 100;
  const pesan = nyala === "menyala" ? "Menyala! Kembali besok, ya." : nyala === "bara" ? "Jawab 1 soal supaya apinya tidak padam." : "Jawab 1 soal untuk menyalakan api.";
  return { n, nyala, target, pesan };
}

/** Alamat aplikasi untuk teks berbagi; kosong di build pratinjau (berjalan di dalam bingkai artefak). */
export const alamatMain = (demo: boolean): string =>
  import.meta.env.VITE_DEMO_PAKSA === "1" || typeof location === "undefined" ? "" : `${location.origin}/${demo ? "?demo=1" : ""}`;

/** Buka menu berbagi HP; bila tidak ada, salin teksnya. Hasil: pesan untuk layar ("" = tidak perlu). */
export async function bagikanTeks(teks: string): Promise<string> {
  if (typeof navigator.share === "function") {
    try { await navigator.share({ text: teks }); return ""; } catch (e) { if ((e as Error).name === "AbortError") return ""; }
  }
  try { await navigator.clipboard.writeText(teks); return "Teks tantangan tersalin. Tempel di grup WA kelasmu!"; } catch { return teks; }
}
