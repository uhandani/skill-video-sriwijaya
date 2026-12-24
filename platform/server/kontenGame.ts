// Isi game (kerajaan, tokoh, bangunan, avatar, gelar, Titah, event) dari JSON + validator.
// Murni (tanpa Node built-in): aman untuk browser & Deno.
import petaJson from "../konten/peta.json";
import avatarJson from "../konten/game/avatar.json";
import bangunanJson from "../konten/game/bangunan.json";
import duelJson from "../konten/game/duel.json";
import eventJson from "../konten/game/event.json";
import gelarJson from "../konten/game/gelar.json";
import kerajaanJson from "../konten/game/kerajaan.json";
import petiJson from "../konten/game/peti.json";
import titahJson from "../konten/game/titah.json";
import tokohJson from "../konten/game/tokoh.json";
import type { Material } from "./hadiah";

export type Syarat = { kerajaan?: string; dikuasai?: string; gelar?: string; event?: string } | null;
export type Peninggalan = { id: string; nama: string; keping: number; fakta: string; sumber: string; konon: boolean };
export type Kerajaan = { id: string; nama: string; babak: string; jalur: string[]; tokoh: string; peninggalan: Peninggalan[] };
export type Tokoh = { id: string; nama: string; kategori: string; tingkat: "perunggu" | "perak" | "emas" | "legenda"; syarat: Syarat; fakta: string; sumber: string; konon: boolean };
export type LevelBangunan = { biaya: Partial<Record<Material, number>>; syarat: Syarat };
/** Manfaat bangunan untuk tiap jawaban benar, PER LEVEL (level 2 = dua kali lipat). */
export type Manfaat = { xp?: number; materialJalur?: number; material?: Partial<Record<Material, number>>; xpBelajarDariSalah?: number };
export type Bangunan = { id: string; nama: string; ikon: string; manfaat: Manfaat; level: LevelBangunan[] }; // level[0] = level 1
export type IsiPeti = { id: string; nama: string; bobot: number; material: Partial<Record<Material, number>> };
export type Peti = { titahPerlu: number; isi: IsiPeti[] };
export type Pakaian = { id: string; nama: string; daerah: string; ikon: string; syarat: Syarat };
export type Gelar = { id: string; nama: string; xpMin: number };
export type JenisTitah = "benar" | "simpul" | "langkah";
export type Titah = { id: string; jenis: JenisTitah; target: number; teks: string; hadiah: { xp?: number; material?: Partial<Record<Material, number>> } };
export type TingkatEvent = { poin: number; hadiah: { xp?: number; material?: Partial<Record<Material, number>> }; pakaian?: string; tokoh?: string };
export type EventGame = { id: string; nama: string; mulai: string; selesai: string; jalur: string[]; tingkat: TingkatEvent[] }; // tanggal WIB "YYYY-MM-DD", inklusif

/** Aturan Duel Cepat 60 Detik. */
export const DUEL = duelJson as { detik: number; toleransiMs: number; poinBenar: number; poinCombo: number; comboMaks: number; simpul: string[] };
/** Id klaim peti harian di tabel klaim Titah (bukan id Titah). */
export const ID_PETI = "peti-harian";
export const PETAK = 9; // pulau 3×3, petak 0..8

type Konten = {
  kerajaan: Kerajaan[];
  tokoh: Tokoh[];
  bangunan: Bangunan[];
  pakaian: Pakaian[];
  bingkai: Pakaian[];
  gelar: Gelar[];
  titah: Titah[];
  event: EventGame[];
  peti: Peti;
};

const KONTEN: Konten = {
  kerajaan: kerajaanJson as Kerajaan[],
  tokoh: tokohJson as Tokoh[],
  bangunan: bangunanJson as Bangunan[],
  pakaian: avatarJson.pakaian as Pakaian[],
  bingkai: avatarJson.bingkai as Pakaian[],
  gelar: gelarJson as Gelar[],
  titah: titahJson as Titah[],
  event: eventJson as EventGame[],
  peti: petiJson as Peti,
};

export function konten(): Konten {
  return KONTEN;
}

/** Kerajaan pemilik jalur, mis. "J07" -> Sriwijaya; null bila jalur tak dimiliki. */
export function kerajaanJalur(jalur: string): Kerajaan | null {
  return KONTEN.kerajaan.find((k) => k.jalur.includes(jalur)) ?? null;
}

const MATERIAL: readonly string[] = ["bata", "kayu", "emas", "rempah", "songket"] satisfies Material[];
const TINGKAT_TOKOH: readonly string[] = ["perunggu", "perak", "emas", "legenda"];
const JENIS_TITAH: readonly string[] = ["benar", "simpul", "langkah"];

const KUNCI_SYARAT: readonly string[] = ["kerajaan", "dikuasai", "gelar", "event"];
const KUNCI_HADIAH: readonly string[] = ["xp", "material"];
const KUNCI_MANFAAT: readonly string[] = ["xp", "materialJalur", "material", "xpBelajarDariSalah"];

const objek = (x: unknown): x is object => typeof x === "object" && x !== null && !Array.isArray(x);
const terisi = (x: unknown) => typeof x === "string" && x.trim() !== "";
const bulatPositif = (n: number) => Number.isInteger(n) && n > 0;

function tanggalSah(t: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const ms = Date.parse(`${t}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === t;
}

/** Daftar galat isi game; [] = sah. */
export function validasiKonten(k: Konten): string[] {
  const galat: string[] = [];
  const jalurPeta = new Set(petaJson.jalur.map((j) => j.id));

  const kumpulan: [string, { id: string }[]][] = [
    ["kerajaan", k.kerajaan],
    ["peninggalan", k.kerajaan.flatMap((x) => x.peninggalan)],
    ["tokoh", k.tokoh],
    ["bangunan", k.bangunan],
    ["pakaian", k.pakaian],
    ["bingkai", k.bingkai],
    ["gelar", k.gelar],
    ["titah", k.titah],
    ["event", k.event],
  ];
  for (const [jenis, daftar] of kumpulan) {
    const terlihat = new Set<string>();
    for (const x of daftar) {
      const { id } = x;
      // Teks yang tampil di layar: wajib ada pada jenis yang memilikinya.
      const wajib = jenis === "titah" ? ["teks"] : ["bangunan", "pakaian", "bingkai"].includes(jenis) ? ["nama", "ikon"] : ["nama"];
      for (const f of wajib) if (!terisi((x as Record<string, unknown>)[f])) galat.push(`${jenis} ${id}: ${f} kosong`);
      if (terlihat.has(id)) galat.push(`Id ${jenis} ganda: ${id}`);
      terlihat.add(id);
    }
  }

  const ada = (daftar: { id: string }[], id: string) => daftar.some((x) => x.id === id);
  const rujuk = (daftar: { id: string }[], id: string | undefined, jenis: string, asal: string) => {
    if (id !== undefined && !ada(daftar, id)) galat.push(`${asal}: ${jenis} tak dikenal "${id}"`);
  };
  const cekSyarat = (s: Syarat, asal: string) => {
    if (s === null) return;
    if (!objek(s) || Object.keys(s).length === 0) {
      galat.push(`${asal}: syarat harus null atau objek berisi ${KUNCI_SYARAT.join("/")}`);
      return;
    }
    for (const kunci of Object.keys(s)) if (!KUNCI_SYARAT.includes(kunci)) galat.push(`${asal}: kunci syarat tak dikenal "${kunci}"`);
    rujuk(k.kerajaan, s.kerajaan, "kerajaan", asal);
    rujuk(k.kerajaan, s.dikuasai, "kerajaan", asal);
    rujuk(k.gelar, s.gelar, "gelar", asal);
    rujuk(k.event, s.event, "event", asal);
  };
  const cekJalur = (jalur: string[], asal: string) => {
    if (jalur.length === 0) galat.push(`${asal}: jalur kosong`);
    for (const j of jalur) if (!jalurPeta.has(j)) galat.push(`${asal}: jalur "${j}" tidak ada di peta.json`);
  };
  const cekMaterial = (m: Partial<Record<string, number>>, asal: string) => {
    for (const [nama, n] of Object.entries(m)) {
      if (!MATERIAL.includes(nama)) galat.push(`${asal}: material tak dikenal "${nama}"`);
      if (!bulatPositif(n ?? 0)) galat.push(`${asal}: jumlah ${nama} harus bilangan bulat > 0`);
    }
  };
  const cekHadiah = (h: TingkatEvent["hadiah"], asal: string) => {
    if (!objek(h)) {
      galat.push(`${asal}: hadiah tidak ada`);
      return;
    }
    for (const kunci of Object.keys(h)) if (!KUNCI_HADIAH.includes(kunci)) galat.push(`${asal}: kunci hadiah tak dikenal "${kunci}"`);
    if (h.xp !== undefined && !bulatPositif(h.xp)) galat.push(`${asal}: xp harus bilangan bulat > 0`);
    cekMaterial(h.material ?? {}, asal);
  };
  const cekSumber = (x: { fakta: string; sumber: string; konon: boolean }, asal: string) => {
    if (!x.fakta?.trim()) galat.push(`${asal}: fakta kosong`);
    if (!x.sumber?.trim()) galat.push(`${asal}: sumber kosong`);
    if (typeof x.konon !== "boolean") galat.push(`${asal}: konon harus true/false`);
  };

  const pemilikJalur = new Map<string, string>();
  for (const x of k.kerajaan) {
    const asal = `Kerajaan ${x.id}`;
    cekJalur(x.jalur, asal);
    for (const j of x.jalur) {
      const lain = pemilikJalur.get(j);
      if (lain) galat.push(`${asal}: jalur "${j}" sudah dimiliki ${lain}`);
      else pemilikJalur.set(j, x.id);
    }
    if (!terisi(x.tokoh)) galat.push(`${asal}: tokoh penjaga wajib diisi`);
    else rujuk(k.tokoh, x.tokoh, "tokoh", asal);
    for (const p of x.peninggalan) {
      cekSumber(p, `Peninggalan ${p.id}`);
      if (!bulatPositif(p.keping) || p.keping > 10) galat.push(`Peninggalan ${p.id}: keping harus 1–10`);
    }
  }

  for (const t of k.tokoh) {
    cekSumber(t, `Tokoh ${t.id}`);
    if (!TINGKAT_TOKOH.includes(t.tingkat)) galat.push(`Tokoh ${t.id}: tingkat tak dikenal "${t.tingkat}"`);
    cekSyarat(t.syarat, `Tokoh ${t.id}`);
  }

  for (const b of k.bangunan) {
    if (!objek(b.manfaat) || Object.keys(b.manfaat).length === 0) galat.push(`Bangunan ${b.id}: manfaat kosong`);
    else {
      for (const kunci of Object.keys(b.manfaat)) if (!KUNCI_MANFAAT.includes(kunci)) galat.push(`Bangunan ${b.id}: kunci manfaat tak dikenal "${kunci}"`);
      for (const n of [b.manfaat.xp, b.manfaat.materialJalur, b.manfaat.xpBelajarDariSalah])
        if (n !== undefined && !bulatPositif(n)) galat.push(`Bangunan ${b.id}: manfaat harus bilangan bulat > 0`);
      cekMaterial(b.manfaat.material ?? {}, `Bangunan ${b.id} manfaat`);
    }
    if (b.level.length === 0) galat.push(`Bangunan ${b.id}: tanpa level`);
    if (b.level.length > 3) galat.push(`Bangunan ${b.id}: level maksimal 3 (batas database)`);
    b.level.forEach((l, i) => {
      const asal = `Bangunan ${b.id} level ${i + 1}`;
      if (Object.keys(l.biaya).length === 0) galat.push(`${asal}: biaya kosong`);
      cekMaterial(l.biaya, asal);
      cekSyarat(l.syarat, asal);
    });
  }

  for (const p of k.pakaian) cekSyarat(p.syarat, `Pakaian ${p.id}`);
  for (const b of k.bingkai) cekSyarat(b.syarat, `Bingkai ${b.id}`);

  if (k.gelar[0]?.xpMin !== 0) galat.push(`Gelar pertama (${k.gelar[0]?.id}) harus xpMin 0`);
  for (let i = 1; i < k.gelar.length; i++) {
    if (k.gelar[i].xpMin <= k.gelar[i - 1].xpMin) galat.push(`Gelar ${k.gelar[i].id}: xpMin harus lebih besar dari ${k.gelar[i - 1].id}`);
  }

  // titahHari memilih satu Titah per jenis, jadi tiap jenis harus terisi.
  for (const j of JENIS_TITAH) if (!k.titah.some((t) => t.jenis === j)) galat.push(`Titah jenis "${j}" kosong`);
  for (const t of k.titah) {
    if (!JENIS_TITAH.includes(t.jenis)) galat.push(`Titah ${t.id}: jenis tak dikenal "${t.jenis}"`);
    if (t.id === ID_PETI) galat.push(`Titah ${t.id}: id dipakai peti harian`);
    if (!bulatPositif(t.target)) galat.push(`Titah ${t.id}: target harus bilangan bulat > 0`);
    cekHadiah(t.hadiah, `Titah ${t.id}`);
  }

  if (!Number.isInteger(k.peti.titahPerlu) || k.peti.titahPerlu < 1 || k.peti.titahPerlu > JENIS_TITAH.length)
    galat.push(`Peti: titahPerlu harus 1–${JENIS_TITAH.length}`);
  if (k.peti.isi.length === 0) galat.push("Peti: isi kosong");
  for (const p of k.peti.isi) {
    if (!bulatPositif(p.bobot)) galat.push(`Peti ${p.id}: bobot harus bilangan bulat > 0`);
    if (Object.keys(p.material).length === 0) galat.push(`Peti ${p.id}: tanpa isi`);
    cekMaterial(p.material, `Peti ${p.id}`);
  }

  for (const e of k.event) {
    const asal = `Event ${e.id}`;
    if (!tanggalSah(e.mulai) || !tanggalSah(e.selesai)) galat.push(`${asal}: tanggal harus YYYY-MM-DD yang sah`);
    else if (e.mulai > e.selesai) galat.push(`${asal}: mulai setelah selesai`);
    cekJalur(e.jalur, asal);
    if (e.tingkat.length === 0) galat.push(`${asal}: tingkat kosong`);
    let poinLalu = 0;
    for (const t of e.tingkat) {
      if (!bulatPositif(t.poin) || t.poin <= poinLalu) galat.push(`${asal}: poin tingkat harus naik (${t.poin})`);
      poinLalu = t.poin;
      cekHadiah(t.hadiah, asal);
      rujuk(k.pakaian, t.pakaian, "pakaian", asal);
      rujuk(k.tokoh, t.tokoh, "tokoh", asal);
    }
  }

  return galat;
}
