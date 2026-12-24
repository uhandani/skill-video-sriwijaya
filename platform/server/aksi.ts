// Aksi game siswa (bangun, naikkan, pakai, klaim Titah/event): validasi bentuk body & rencana perubahan.
// Murni (tanpa Node built-in): aman untuk browser & Deno. Penulisan atomik ada di Gudang.terapkanAksi.
import type { Penghitung, PerubahanAksi } from "./gudang";
import type { Material } from "./hadiah";
import { ID_PETI, konten, PETAK } from "./kontenGame";
import { isiPeti } from "./peti";
import { syaratTerpenuhi, type ProfilGame } from "./profilGame";

export type Aksi =
  | { jenis: "bangun"; bangunan: string; petak: number }
  | { jenis: "naikkan"; bangunan: string }
  | { jenis: "pakai"; pakaian?: string; bingkai?: string }
  | { jenis: "klaim-titah"; titah: string }
  | { jenis: "buka-peti" }
  | { jenis: "klaim-event"; event: string; tingkat: number }; // tingkat = indeks 0-based
export type GalatAksi = "bangunan-tak-dikenal" | "sudah-dibangun" | "belum-dibangun" | "level-maks" | "petak-tidak-sah" | "petak-terisi"
  | "syarat-belum" | "material-kurang" | "terkunci" | "titah-tak-dikenal" | "belum-selesai" | "sudah" | "event-tak-dikenal" | "event-tidak-aktif" | "aksi-tidak-sah";

const MAKS_ID = 64;
const TIDAK_SAH = { galat: "aksi-tidak-sah" } as const;

const id = (x: unknown): x is string => typeof x === "string" && x.length > 0 && x.length <= MAKS_ID;
const bulat = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x);

/** Validasi bentuk body; hanya kunci yang dikenal yang diteruskan. */
export function bacaAksi(x: unknown): Aksi | { galat: "aksi-tidak-sah" } {
  if (typeof x !== "object" || x === null || Array.isArray(x)) return TIDAK_SAH;
  const b = x as Record<string, unknown>;
  switch (b.jenis) {
    case "bangun":
      return id(b.bangunan) && bulat(b.petak) ? { jenis: "bangun", bangunan: b.bangunan, petak: b.petak } : TIDAK_SAH;
    case "naikkan":
      return id(b.bangunan) ? { jenis: "naikkan", bangunan: b.bangunan } : TIDAK_SAH;
    case "pakai": {
      if (b.pakaian === undefined && b.bingkai === undefined) return TIDAK_SAH;
      if ((b.pakaian !== undefined && !id(b.pakaian)) || (b.bingkai !== undefined && !id(b.bingkai))) return TIDAK_SAH;
      return {
        jenis: "pakai",
        ...(b.pakaian !== undefined && { pakaian: b.pakaian as string }),
        ...(b.bingkai !== undefined && { bingkai: b.bingkai as string }),
      };
    }
    case "klaim-titah":
      return id(b.titah) ? { jenis: "klaim-titah", titah: b.titah } : TIDAK_SAH;
    case "buka-peti":
      return { jenis: "buka-peti" };
    case "klaim-event":
      return id(b.event) && bulat(b.tingkat) && b.tingkat >= 0 ? { jenis: "klaim-event", event: b.event, tingkat: b.tingkat } : TIDAK_SAH;
    default:
      return TIDAK_SAH;
  }
}

/** Dompet cukup untuk biaya (tidak ada penghitung yang jadi negatif). */
const cukup = (p: ProfilGame, biaya: Partial<Record<Penghitung, number>>) =>
  (Object.entries(biaya) as [Penghitung, number][]).every(([k, n]) => p.dompet[k] >= n);

/** Hadiah {xp, material} → penghitung tambah. */
function hadiahKe(h: { xp?: number; material?: Partial<Record<Material, number>> }): Partial<Record<Penghitung, number>> {
  return { ...(h.xp !== undefined && { xp: h.xp }), ...h.material };
}

/** Rencana perubahan untuk aksi terhadap profil saat ini; galat bila tidak boleh. Tidak menulis apa pun. */
export function rencanaAksi(a: Aksi, p: ProfilGame, tanggal: string, siswaId = ""): PerubahanAksi | { galat: GalatAksi } {
  const k = konten();
  switch (a.jenis) {
    case "bangun": {
      const b = k.bangunan.find((x) => x.id === a.bangunan);
      if (!b) return { galat: "bangunan-tak-dikenal" };
      if (p.bangunan.some((x) => x.id === b.id)) return { galat: "sudah-dibangun" };
      if (!Number.isInteger(a.petak) || a.petak < 0 || a.petak >= PETAK) return { galat: "petak-tidak-sah" };
      if (p.bangunan.some((x) => x.petak === a.petak)) return { galat: "petak-terisi" };
      const lv = b.level[0];
      if (!syaratTerpenuhi(lv.syarat, p)) return { galat: "syarat-belum" };
      if (!cukup(p, lv.biaya)) return { galat: "material-kurang" };
      return { biaya: { ...lv.biaya }, tambah: {}, bangunan: { id: b.id, level: 1, petak: a.petak } };
    }
    case "naikkan": {
      const b = k.bangunan.find((x) => x.id === a.bangunan);
      if (!b) return { galat: "bangunan-tak-dikenal" };
      const milik = p.bangunan.find((x) => x.id === b.id);
      if (!milik) return { galat: "belum-dibangun" };
      if (milik.level >= b.level.length) return { galat: "level-maks" };
      const lv = b.level[milik.level]; // level[n] = level n+1
      if (!syaratTerpenuhi(lv.syarat, p)) return { galat: "syarat-belum" };
      if (!cukup(p, lv.biaya)) return { galat: "material-kurang" };
      return { biaya: { ...lv.biaya }, tambah: {}, bangunan: { id: b.id, level: milik.level + 1, petak: milik.petak } };
    }
    case "pakai": {
      const terbuka = (daftar: { id: string; terbuka: boolean }[], x: string) => !!daftar.find((d) => d.id === x)?.terbuka;
      if (a.pakaian !== undefined && !terbuka(p.pakaian, a.pakaian)) return { galat: "terkunci" };
      if (a.bingkai !== undefined && !terbuka(p.bingkai, a.bingkai)) return { galat: "terkunci" };
      return {
        biaya: {}, tambah: {},
        avatar: { ...(a.pakaian !== undefined && { pakaian: a.pakaian }), ...(a.bingkai !== undefined && { bingkai: a.bingkai }) },
      };
    }
    case "klaim-titah": {
      const t = p.titah.find((x) => x.id === a.titah);
      if (!t) return { galat: "titah-tak-dikenal" };
      if (!t.selesai) return { galat: "belum-selesai" };
      if (t.diklaim) return { galat: "sudah" };
      return { biaya: {}, tambah: hadiahKe(t.hadiah), titah: { tanggal, id: t.id } };
    }
    case "buka-peti": {
      if (p.peti.dibuka) return { galat: "sudah" };
      if (!p.peti.siap) return { galat: "belum-selesai" };
      return { biaya: {}, tambah: { ...isiPeti(siswaId, tanggal).material }, titah: { tanggal, id: ID_PETI } };
    }
    case "klaim-event": {
      const e = p.event.find((x) => x.id === a.event);
      if (!e) return { galat: "event-tak-dikenal" };
      if (!e.aktif) return { galat: "event-tidak-aktif" };
      const t = e.tingkat[a.tingkat];
      if (!t) return { galat: "aksi-tidak-sah" };
      if (!t.tercapai) return { galat: "belum-selesai" };
      if (t.diklaim) return { galat: "sudah" };
      return { biaya: {}, tambah: hadiahKe(t.hadiah), event: { id: e.id, tingkat: a.tingkat } };
    }
  }
}
