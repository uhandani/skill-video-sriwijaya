// Keadaan game yang DITURUNKAN dari data yang sudah ada (status simpul, jawaban benar, dompet, pilihan siswa).
// Tidak ada yang disimpan di sini. Murni (tanpa Node built-in): aman untuk browser & Deno.
import petaJson from "../konten/peta.json";
import { simpulJalur, type Peta, type Status } from "../src/peta";
import type { Dompet, ModeSoal } from "./gudang";
import { ID_PETI, kerajaanJalur, konten, type Gelar, type IsiPeti, type JenisTitah, type Syarat, type TingkatEvent, type Titah } from "./kontenGame";
import { hash, isiPeti } from "./peti";
import { tanggalWIB } from "./tanggal";
import { tingkatTemplat } from "./templatTingkat";

export type JawabanBenar = { simpul: string; templatId: string; mode: ModeSoal; dibuat: string }; // dibuat ISO
export type MilikGame = {
  bangunan: { id: string; level: number; petak: number }[];
  avatar: { pakaian: string | null; bingkai: string | null };
  titahDiklaim: string[]; // id titah yang diklaim pada `tanggal`
  eventDiklaim: { event: string; tingkat: number }[]; // tingkat = indeks 0-based
};
export type KerajaanSaya = { id: string; nama: string; jalur: string[]; simpulKuasai: number; simpulTotal: number; menyala: boolean; dikuasai: boolean };
export type PeninggalanSaya = { id: string; nama: string; kerajaan: string; keping: number; perlu: number; utuh: boolean; fakta: string; sumber: string; konon: boolean };
export type TitahSaya = { id: string; teks: string; jenis: JenisTitah; kemajuan: number; target: number; selesai: boolean; diklaim: boolean; hadiah: Titah["hadiah"] };
export type EventSaya = { id: string; nama: string; mulai: string; selesai: string; aktif: boolean; poin: number; tingkat: (TingkatEvent & { tercapai: boolean; diklaim: boolean })[] };
/** Peti harian: siap bila cukup Titah selesai hari itu; `isi` baru diisi setelah dibuka. */
export type PetiSaya = { selesai: number; perlu: number; siap: boolean; dibuka: boolean; isi: IsiPeti | null };
export type ProfilGame = {
  dompet: Dompet; gelar: Gelar; gelarBerikut: Gelar | null; kerajaan: KerajaanSaya[]; peninggalan: PeninggalanSaya[];
  tokoh: { id: string; terbuka: boolean }[]; pakaian: { id: string; terbuka: boolean }[]; bingkai: { id: string; terbuka: boolean }[];
  bangunan: MilikGame["bangunan"]; avatar: MilikGame["avatar"]; titah: TitahSaya[]; peti: PetiSaya; event: EventSaya[]; kemakmuran: number;
};

export const TINGKAT_KEPING = 4; // jawaban benar pada templat setingkat ini ke atas memberi 1 keping
const PETA = petaJson as Peta;
const JALUR_SIMPUL = new Map(PETA.simpul.map((s) => [s.id, s.jalur]));
const JENIS_TITAH: readonly JenisTitah[] = ["benar", "simpul", "langkah"];

export function gelarDari(xp: number): { gelar: Gelar; berikut: Gelar | null } {
  const daftar = konten().gelar; // xpMin naik, dimulai dari 0 (dijamin validator)
  let i = 0;
  while (i + 1 < daftar.length && xp >= daftar[i + 1].xpMin) i++;
  return { gelar: daftar[i], berikut: daftar[i + 1] ?? null };
}

/** Titah hari itu: tepat 1 per jenis, urut benar, simpul, langkah. Deterministik. */
export function titahHari(siswaId: string, tanggal: string): Titah[] {
  const h = hash(`${siswaId}|${tanggal}`);
  return JENIS_TITAH.map((jenis, i) => {
    const daftar = konten().titah.filter((t) => t.jenis === jenis);
    return daftar[(h + i) % daftar.length];
  });
}

/** kerajaanId → jumlah keping (belum dibatasi kebutuhan peninggalan). */
export function kepingDari(jawaban: JawabanBenar[]): Record<string, number> {
  const keping: Record<string, number> = {};
  for (const j of jawaban) {
    if ((tingkatTemplat(j.templatId) ?? 0) < TINGKAT_KEPING) continue;
    const k = kerajaanJalur(JALUR_SIMPUL.get(j.simpul) ?? "");
    if (k) keping[k.id] = (keping[k.id] ?? 0) + 1;
  }
  return keping;
}

/** Semua kunci syarat harus terpenuhi; null = bebas. */
export function syaratTerpenuhi(s: Syarat, p: Pick<ProfilGame, "gelar" | "kerajaan" | "event">): boolean {
  if (s === null) return true;
  const kerajaan = (id: string) => p.kerajaan.find((k) => k.id === id);
  const peringkat = (id: string) => konten().gelar.findIndex((g) => g.id === id);
  return (
    (s.kerajaan === undefined || !!kerajaan(s.kerajaan)?.menyala) &&
    (s.dikuasai === undefined || !!kerajaan(s.dikuasai)?.dikuasai) &&
    (s.gelar === undefined || peringkat(p.gelar.id) >= peringkat(s.gelar)) &&
    (s.event === undefined || !!p.event.find((e) => e.id === s.event)?.tingkat.at(-1)?.diklaim)
  );
}

export function susunProfil(i: {
  siswaId: string; tanggal: string; dompet: Dompet; status: Record<string, Status>; benar: JawabanBenar[]; milik: MilikGame;
}): ProfilGame {
  const k = konten();
  const { gelar, berikut } = gelarDari(i.dompet.xp);

  const kerajaan: KerajaanSaya[] = k.kerajaan.map(({ id, nama, jalur }) => {
    const simpul = jalur.flatMap((j) => simpulJalur(PETA, j));
    const simpulKuasai = simpul.filter((s) => i.status[s.id] === "kuasai").length;
    return {
      id, nama, jalur, simpulKuasai, simpulTotal: simpul.length,
      menyala: simpulKuasai > 0 && simpulKuasai * 2 >= simpul.length,
      dikuasai: simpul.length > 0 && simpulKuasai === simpul.length,
    };
  });

  const keping = kepingDari(i.benar);
  const peninggalan: PeninggalanSaya[] = k.kerajaan.flatMap((x) => {
    let sisa = keping[x.id] ?? 0; // peninggalan diisi berurutan; kelebihan dibuang
    return x.peninggalan.map((p) => {
      const isi = Math.min(sisa, p.keping);
      sisa -= isi;
      return {
        id: p.id, nama: p.nama, kerajaan: x.id, keping: isi, perlu: p.keping, utuh: isi === p.keping,
        fakta: p.fakta, sumber: p.sumber, konon: p.konon,
      };
    });
  });

  // Tanggal WIB tiap jawaban, dipakai Titah (hari ini) dan event (rentang).
  const bertanggal = i.benar.map((j) => ({ ...j, tanggal: tanggalWIB(Date.parse(j.dibuat)) }));

  const hariIni = bertanggal.filter((j) => j.tanggal === i.tanggal);
  const kemajuan: Record<JenisTitah, number> = {
    benar: hariIni.length,
    simpul: new Set(hariIni.map((j) => j.simpul)).size,
    langkah: hariIni.filter((j) => j.mode === "langkah").length,
  };
  const titah: TitahSaya[] = titahHari(i.siswaId, i.tanggal).map((t) => ({
    id: t.id, teks: t.teks, jenis: t.jenis, target: t.target, hadiah: t.hadiah,
    kemajuan: kemajuan[t.jenis], selesai: kemajuan[t.jenis] >= t.target, diklaim: i.milik.titahDiklaim.includes(t.id),
  }));

  const titahSelesai = titah.filter((t) => t.selesai).length;
  const dibuka = i.milik.titahDiklaim.includes(ID_PETI);
  const peti: PetiSaya = {
    selesai: Math.min(titahSelesai, k.peti.titahPerlu), perlu: k.peti.titahPerlu, siap: titahSelesai >= k.peti.titahPerlu,
    dibuka, isi: dibuka ? isiPeti(i.siswaId, i.tanggal) : null,
  };

  const event: EventSaya[] = k.event.map((e) => {
    const poin = bertanggal.filter((j) =>
      j.tanggal >= e.mulai && j.tanggal <= e.selesai && e.jalur.includes(JALUR_SIMPUL.get(j.simpul) ?? "")).length;
    return {
      id: e.id, nama: e.nama, mulai: e.mulai, selesai: e.selesai, poin,
      aktif: e.mulai <= i.tanggal && i.tanggal <= e.selesai,
      tingkat: e.tingkat.map((t, n) => ({
        ...t, tercapai: poin >= t.poin, diklaim: i.milik.eventDiklaim.some((x) => x.event === e.id && x.tingkat === n),
      })),
    };
  });

  const dasar = { gelar, kerajaan, event };
  const buka = (daftar: { id: string; syarat: Syarat }[]) => daftar.map((x) => ({ id: x.id, terbuka: syaratTerpenuhi(x.syarat, dasar) }));
  const tokoh = buka(k.tokoh.map((t) => {
    const dijaga = k.kerajaan.find((x) => x.tokoh === t.id);
    return dijaga ? { id: t.id, syarat: { dikuasai: dijaga.id } } : t;
  }));

  const kemakmuran =
    i.milik.bangunan.reduce((n, b) => n + b.level, 0) * 10 +
    tokoh.filter((t) => t.terbuka).length * 5 +
    peninggalan.filter((p) => p.utuh).length * 20;

  return {
    dompet: i.dompet, gelar, gelarBerikut: berikut, kerajaan, peninggalan, tokoh,
    pakaian: buka(k.pakaian), bingkai: buka(k.bingkai),
    bangunan: i.milik.bangunan, avatar: i.milik.avatar, titah, peti, event, kemakmuran,
  };
}
