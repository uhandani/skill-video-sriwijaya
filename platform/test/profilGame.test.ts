import { describe, expect, it } from "vitest";
import peta from "../konten/peta.json";
import { SEMUA_TEMPLAT } from "../konten/templat";
import { dompetKosong } from "../server/gudang";
import { konten } from "../server/kontenGame";
import {
  gelarDari, kepingDari, susunProfil, syaratTerpenuhi, titahHari, type JawabanBenar, type MilikGame,
} from "../server/profilGame";
import { simpulJalur, type Peta, type Status } from "../src/peta";

const k = konten();
const PETA = peta as Peta;
const HARI = "2027-04-14";
const kerajaan = (id: string) => k.kerajaan.find((x) => x.id === id)!;
const simpulKerajaan = (id: string) => kerajaan(id).jalur.flatMap((j) => simpulJalur(PETA, j)).map((s) => s.id);
const kuasai = (ids: string[]): Record<string, Status> => Object.fromEntries(ids.map((s) => [s, "kuasai"]));
const milikKosong = (): MilikGame => ({ bangunan: [], avatar: { pakaian: null, bingkai: null }, titahDiklaim: [], eventDiklaim: [] });
/** n jawaban benar; dibuat = tengah hari WIB tanggal HARI bila tidak diisi. */
const benar = (n: number, x: Partial<JawabanBenar> = {}): JawabanBenar[] =>
  Array.from({ length: n }, () => ({ simpul: "J07-07", templatId: "T-J07-07-A", mode: "latihan", dibuat: `${HARI}T05:00:00.000Z`, ...x }));
const profil = (x: Partial<Parameters<typeof susunProfil>[0]> = {}) =>
  susunProfil({ siswaId: "s1", tanggal: HARI, dompet: dompetKosong(), status: {}, benar: [], milik: milikKosong(), ...x });
const terbuka = (daftar: { id: string; terbuka: boolean }[], id: string) => daftar.find((x) => x.id === id)!.terbuka;

describe("gelarDari", () => {
  it("batas bawah, tepat di ambang, dan puncak", () => {
    expect(gelarDari(0)).toMatchObject({ gelar: { id: "cantrik" }, berikut: { id: "jajar" } });
    expect(gelarDari(199).gelar.id).toBe("cantrik");
    expect(gelarDari(200).gelar.id).toBe("jajar");
    expect(gelarDari(12000)).toMatchObject({ gelar: { id: "mahapatih" }, berikut: null });
  });
});

describe("titahHari", () => {
  it("deterministik, satu per jenis, urut benar, simpul, langkah", () => {
    expect(titahHari("s1", HARI)).toEqual(titahHari("s1", HARI));
    expect(titahHari("s1", HARI).map((t) => t.jenis)).toEqual(["benar", "simpul", "langkah"]);
  });

  it("pilihan berganti antar tanggal", () => {
    const pilihan = new Set(Array.from({ length: 30 }, (_, i) =>
      titahHari("s1", `2027-04-${String(i + 1).padStart(2, "0")}`).map((t) => t.id).join()));
    expect(pilihan.size).toBeGreaterThan(1);
  });

  it("memakai FNV-1a 32-bit atas siswaId|tanggal", () => {
    // FNV-1a("s1|2027-04-14") = 0x0fe3c31d, dihitung terpisah.
    const h = 0x0fe3c31d;
    const harap = (["benar", "simpul", "langkah"] as const).map((j, i) => {
      const d = k.titah.filter((t) => t.jenis === j);
      return d[(h + i) % d.length].id;
    });
    expect(titahHari("s1", HARI).map((t) => t.id)).toEqual(harap);
  });
});

describe("kerajaan & tokoh", () => {
  const ids = simpulKerajaan("sriwijaya");
  const ambil = (status: Record<string, Status>) => profil({ status }).kerajaan.find((x) => x.id === "sriwijaya")!;

  it("menyala pada setengah simpul, belum dikuasai", () => {
    const n = Math.ceil(ids.length / 2);
    expect(ambil(kuasai(ids.slice(0, n)))).toMatchObject({ simpulKuasai: n, simpulTotal: ids.length, menyala: true, dikuasai: false });
    expect(ambil(kuasai(ids.slice(0, n - 1))).menyala).toBe(false);
    expect(ambil({}).menyala).toBe(false);
    expect(ambil(Object.fromEntries(ids.map((s) => [s, "rapuh"]))).simpulKuasai).toBe(0);
  });

  it("semua simpul kuasai → dikuasai dan penjaganya terbuka", () => {
    const p = profil({ status: kuasai(ids) });
    expect(p.kerajaan.find((x) => x.id === "sriwijaya")).toMatchObject({ menyala: true, dikuasai: true });
    expect(terbuka(p.tokoh, "balaputradewa")).toBe(true);
    expect(terbuka(p.tokoh, "mulawarman")).toBe(false);
    expect(terbuka(profil().tokoh, "balaputradewa")).toBe(false);
  });

  it("tokoh, pakaian, dan bingkai mengikuti syarat gelar", () => {
    const p = profil({ dompet: { ...dompetKosong(), xp: 600 } });
    expect(terbuka(p.tokoh, "habibie")).toBe(true);
    expect(terbuka(p.tokoh, "ki-hajar")).toBe(false);
    expect(terbuka(p.pakaian, "ulos")).toBe(true); // gelar minimum, bukan persis
    expect(terbuka(p.pakaian, "beskap")).toBe(true);
    expect(terbuka(p.bingkai, "bingkai-emas")).toBe(false);
  });

  it("syarat event baru terpenuhi bila tingkat terakhir diklaim", () => {
    const akhir = k.event[0].tingkat.length - 1;
    const dgn = (tingkat: number) => profil({ milik: { ...milikKosong(), eventDiklaim: [{ event: "kartini", tingkat }] } });
    expect(syaratTerpenuhi({ event: "kartini" }, dgn(akhir - 1))).toBe(false);
    expect(terbuka(dgn(akhir - 1).tokoh, "kartini")).toBe(false);
    expect(terbuka(dgn(akhir).tokoh, "kartini")).toBe(true);
    expect(terbuka(dgn(akhir).pakaian, "kebaya-kartini")).toBe(true);
    expect(dgn(akhir).event[0].tingkat.map((t) => t.diklaim)).toEqual(k.event[0].tingkat.map((_, i) => i === akhir));
  });

  it("syarat kerajaan = menyala; dikuasai = penuh; gabungan harus semua", () => {
    const p = profil({ status: kuasai(ids.slice(0, Math.ceil(ids.length / 2))) });
    expect(syaratTerpenuhi(null, p)).toBe(true);
    expect(syaratTerpenuhi({ kerajaan: "sriwijaya" }, p)).toBe(true);
    expect(syaratTerpenuhi({ dikuasai: "sriwijaya" }, p)).toBe(false);
    expect(syaratTerpenuhi({ kerajaan: "sriwijaya", gelar: "jajar" }, p)).toBe(false);
  });
});

describe("keping peninggalan", () => {
  const [satu, dua] = kerajaan("sriwijaya").peninggalan;
  const milikSriwijaya = (n: number) => profil({ benar: benar(n) }).peninggalan.filter((x) => x.kerajaan === "sriwijaya");

  it("mengisi peninggalan pertama sampai utuh, sisanya ke yang kedua", () => {
    const n = satu.keping + 2;
    expect(kepingDari(benar(n))).toEqual({ sriwijaya: n });
    expect(milikSriwijaya(n)).toMatchObject([
      { id: satu.id, keping: satu.keping, perlu: satu.keping, utuh: true },
      { id: dua.id, keping: 2, perlu: dua.keping, utuh: false },
    ]);
  });

  it("kelebihan dibuang", () => {
    expect(milikSriwijaya(satu.keping + dua.keping + 5).map((x) => x.keping)).toEqual([satu.keping, dua.keping]);
  });

  it("semua mode dihitung; tingkat < 4 dan templat tak dikenal tidak", () => {
    expect(kepingDari([...benar(1, { mode: "diagnostik" }), ...benar(1, { mode: "langkah" })])).toEqual({ sriwijaya: 2 });
    const mudah = SEMUA_TEMPLAT.find((t) => t.tingkat < 4 && t.simpul.startsWith("J07"))!;
    expect(kepingDari(benar(3, { templatId: mudah.id, simpul: mudah.simpul }))).toEqual({});
    expect(kepingDari(benar(1, { templatId: "T-TIDAK-ADA" }))).toEqual({});
  });
});

describe("titah harian", () => {
  // 16.59Z = 23.59 WIB tanggal HARI; 17.01Z = 00.01 WIB hari berikutnya.
  const jawaban = [...benar(1, { dibuat: `${HARI}T16:59:00.000Z` }), ...benar(2, { mode: "langkah", dibuat: `${HARI}T17:01:00.000Z` })];
  const kemajuan = (tanggal: string) => profil({ tanggal, benar: jawaban }).titah.map((t) => t.kemajuan);

  it("berganti pada 00.00 WIB", () => {
    expect(kemajuan(HARI)).toEqual([1, 1, 0]);
    expect(kemajuan("2027-04-15")).toEqual([2, 1, 2]);
    expect(kemajuan("2027-04-16")).toEqual([0, 0, 0]);
  });

  it("simpul dihitung berbeda; selesai bila kemajuan >= target", () => {
    const p = profil({ benar: [...benar(20), ...benar(1, { simpul: "J07-01", mode: "langkah" })] });
    expect(p.titah.map((t) => t.kemajuan)).toEqual([21, 2, 1]);
    for (const t of p.titah) expect(t.selesai).toBe(t.kemajuan >= t.target);
    expect(p.titah[0].selesai).toBe(true);
  });

  it("diklaim mengikuti milik.titahDiklaim", () => {
    const id = titahHari("s1", HARI)[1].id;
    const p = profil({ milik: { ...milikKosong(), titahDiklaim: [id] } });
    expect(p.titah.map((t) => t.diklaim)).toEqual([false, true, false]);
  });
});

describe("event", () => {
  const ev = k.event[0];
  const ambil = (tanggal: string, jawaban: JawabanBenar[] = []) => profil({ tanggal, benar: jawaban }).event[0];

  it("aktif hanya dalam rentang tanggal", () => {
    expect(ambil("2027-04-13").aktif).toBe(false);
    expect(ambil("2027-04-14").aktif).toBe(true);
    expect(ambil("2027-04-28").aktif).toBe(true);
    expect(ambil("2027-04-29").aktif).toBe(false);
  });

  it("poin hanya dari jalur event dalam rentang tanggal WIB", () => {
    const jawaban = [
      ...benar(5), // J07, dalam rentang
      ...benar(3, { simpul: "J01-01" }), // bukan jalur event
      ...benar(2, { dibuat: "2027-04-13T16:59:00.000Z" }), // 13 April WIB
      ...benar(1, { dibuat: "2027-04-13T17:01:00.000Z" }), // 14 April WIB
      ...benar(4, { dibuat: "2027-04-28T17:01:00.000Z" }), // 29 April WIB
    ];
    const e = ambil("2027-04-30", jawaban);
    expect(e.poin).toBe(6);
    expect(e.tingkat.map((t) => t.tercapai)).toEqual(ev.tingkat.map((t) => 6 >= t.poin));
  });
});

describe("profil", () => {
  it("kemakmuran = level bangunan × 10 + tokoh × 5 + peninggalan utuh × 20", () => {
    const perlu = kerajaan("sriwijaya").peninggalan.reduce((n, p) => n + p.keping, 0);
    const bangunan = [{ id: "lumbung", level: 2, petak: 0 }, { id: "pendopo", level: 1, petak: 4 }];
    const p = profil({ status: kuasai(simpulKerajaan("sriwijaya")), benar: benar(perlu), milik: { ...milikKosong(), bangunan } });
    expect(p.kemakmuran).toBe(3 * 10 + 1 * 5 + 2 * 20);
    expect(p.bangunan).toEqual(bangunan);
    expect(profil().kemakmuran).toBe(0);
  });
});
