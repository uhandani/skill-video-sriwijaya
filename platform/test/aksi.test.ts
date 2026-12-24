import { describe, expect, it } from "vitest";
import { bacaAksi, rencanaAksi, type Aksi } from "../server/aksi";
import { dompetKosong, type Dompet } from "../server/gudang";
import { susunProfil, titahHari, type JawabanBenar, type MilikGame } from "../server/profilGame";

const HARI = "2026-12-23"; // di luar Event Kartini (2027-04-14 … 2027-04-28)
const HARI_EVENT = "2027-04-15";
const milikKosong = (): MilikGame => ({ bangunan: [], avatar: { pakaian: null, bingkai: null }, titahDiklaim: [], eventDiklaim: [] });
const benar = (n: number, tanggal: string, x: Partial<JawabanBenar> = {}): JawabanBenar[] =>
  Array.from({ length: n }, () => ({ simpul: "J07-07", templatId: "T-J07-07-A", mode: "latihan", dibuat: `${tanggal}T05:00:00.000Z`, ...x }));
const profil = (x: { dompet?: Partial<Dompet>; milik?: Partial<MilikGame>; benar?: JawabanBenar[]; tanggal?: string } = {}) =>
  susunProfil({
    siswaId: "s1", tanggal: x.tanggal ?? HARI, dompet: { ...dompetKosong(), ...x.dompet }, status: {},
    benar: x.benar ?? [], milik: { ...milikKosong(), ...x.milik },
  });
const rencana = (a: Aksi, p = profil(), tanggal = HARI) => rencanaAksi(a, p, tanggal);

describe("rencanaAksi — bangun", () => {
  it("lumbung dengan dompet {bata:20,kayu:15} → biaya tepat, level 1 di petak itu", () => {
    expect(rencana({ jenis: "bangun", bangunan: "lumbung", petak: 4 }, profil({ dompet: { bata: 20, kayu: 15 } }))).toEqual({
      biaya: { bata: 20, kayu: 15 }, tambah: {}, bangunan: { id: "lumbung", level: 1, petak: 4 },
    });
  });

  it("bata 19 → material-kurang", () => {
    expect(rencana({ jenis: "bangun", bangunan: "lumbung", petak: 0 }, profil({ dompet: { bata: 19, kayu: 15 } })))
      .toEqual({ galat: "material-kurang" });
  });

  it("keraton tanpa gelar → syarat-belum", () => {
    expect(rencana({ jenis: "bangun", bangunan: "keraton", petak: 0 }, profil({ dompet: { emas: 999, songket: 999 } })))
      .toEqual({ galat: "syarat-belum" });
  });

  it("petak 9 / -1 / bukan bulat → petak-tidak-sah", () => {
    const p = profil({ dompet: { bata: 99, kayu: 99 } });
    for (const petak of [9, -1, 1.5]) expect(rencana({ jenis: "bangun", bangunan: "lumbung", petak }, p)).toEqual({ galat: "petak-tidak-sah" });
  });

  it("bangun dua kali → sudah-dibangun; petak dipakai bangunan lain → petak-terisi", () => {
    const p = profil({ dompet: { bata: 99, kayu: 99 }, milik: { bangunan: [{ id: "lumbung", level: 1, petak: 0 }] } });
    expect(rencana({ jenis: "bangun", bangunan: "lumbung", petak: 1 }, p)).toEqual({ galat: "sudah-dibangun" });
    expect(rencana({ jenis: "bangun", bangunan: "pendopo", petak: 0 }, p)).toEqual({ galat: "petak-terisi" });
  });

  it("bangunan tak dikenal", () => {
    expect(rencana({ jenis: "bangun", bangunan: "menara", petak: 0 })).toEqual({ galat: "bangunan-tak-dikenal" });
  });
});

describe("rencanaAksi — naikkan", () => {
  it("level 1 → 2 memakai biaya level[1], petak tetap", () => {
    const p = profil({ dompet: { bata: 45, kayu: 35 }, milik: { bangunan: [{ id: "lumbung", level: 1, petak: 3 }] } });
    expect(rencana({ jenis: "naikkan", bangunan: "lumbung" }, p)).toEqual({
      biaya: { bata: 45, kayu: 35 }, tambah: {}, bangunan: { id: "lumbung", level: 2, petak: 3 },
    });
  });

  it("level 3 → level-maks; belum dibangun → belum-dibangun", () => {
    const p = profil({ dompet: { bata: 999, kayu: 999, rempah: 999 }, milik: { bangunan: [{ id: "lumbung", level: 3, petak: 0 }] } });
    expect(rencana({ jenis: "naikkan", bangunan: "lumbung" }, p)).toEqual({ galat: "level-maks" });
    expect(rencana({ jenis: "naikkan", bangunan: "pendopo" }, p)).toEqual({ galat: "belum-dibangun" });
  });

  it("syarat level berikut (pendopo level 3 butuh gelar bekel) → syarat-belum", () => {
    const p = profil({ dompet: { bata: 999, kayu: 999, emas: 999 }, milik: { bangunan: [{ id: "pendopo", level: 2, petak: 0 }] } });
    expect(rencana({ jenis: "naikkan", bangunan: "pendopo" }, p)).toEqual({ galat: "syarat-belum" });
  });
});

describe("rencanaAksi — pakai", () => {
  it("kebaya-kartini sebelum event → terkunci; pakaian tak dikenal → terkunci", () => {
    expect(rencana({ jenis: "pakai", pakaian: "kebaya-kartini" })).toEqual({ galat: "terkunci" });
    expect(rencana({ jenis: "pakai", pakaian: "jubah-ajaib" })).toEqual({ galat: "terkunci" });
  });

  it("bingkai terbuka → hanya avatar berubah", () => {
    expect(rencana({ jenis: "pakai", bingkai: "bingkai-kayu" })).toEqual({ biaya: {}, tambah: {}, avatar: { bingkai: "bingkai-kayu" } });
  });
});

describe("rencanaAksi — klaim titah", () => {
  const [tBenar] = titahHari("s1", HARI);

  it("belum selesai → belum-selesai; bukan titah hari ini → titah-tak-dikenal", () => {
    expect(rencana({ jenis: "klaim-titah", titah: tBenar.id })).toEqual({ galat: "belum-selesai" });
    expect(rencana({ jenis: "klaim-titah", titah: "titah-palsu" })).toEqual({ galat: "titah-tak-dikenal" });
  });

  it("selesai → tambah = hadiah; sudah diklaim → sudah", () => {
    const p = profil({ benar: benar(tBenar.target, HARI) });
    const r = rencana({ jenis: "klaim-titah", titah: tBenar.id }, p);
    expect(r).toEqual({ biaya: {}, tambah: { xp: tBenar.hadiah.xp ?? 0, ...tBenar.hadiah.material }, titah: { tanggal: HARI, id: tBenar.id } });
    const q = profil({ benar: benar(tBenar.target, HARI), milik: { titahDiklaim: [tBenar.id] } });
    expect(rencana({ jenis: "klaim-titah", titah: tBenar.id }, q)).toEqual({ galat: "sudah" });
  });
});

describe("rencanaAksi — klaim event", () => {
  it("di luar tanggal → event-tidak-aktif; tak dikenal → event-tak-dikenal", () => {
    const p = profil({ benar: benar(40, "2027-04-15") });
    expect(rencana({ jenis: "klaim-event", event: "kartini", tingkat: 0 }, p)).toEqual({ galat: "event-tidak-aktif" });
    expect(rencana({ jenis: "klaim-event", event: "lebaran", tingkat: 0 }, p)).toEqual({ galat: "event-tak-dikenal" });
  });

  it("dalam tanggal: belum tercapai → belum-selesai; tercapai → hadiah; sudah diklaim → sudah", () => {
    const p = profil({ tanggal: HARI_EVENT, benar: benar(5, HARI_EVENT) });
    expect(rencana({ jenis: "klaim-event", event: "kartini", tingkat: 1 }, p, HARI_EVENT)).toEqual({ galat: "belum-selesai" });
    expect(rencana({ jenis: "klaim-event", event: "kartini", tingkat: 0 }, p, HARI_EVENT)).toEqual({
      biaya: {}, tambah: { xp: 50, bata: 15 }, event: { id: "kartini", tingkat: 0 },
    });
    expect(rencana({ jenis: "klaim-event", event: "kartini", tingkat: 9 }, p, HARI_EVENT)).toEqual({ galat: "aksi-tidak-sah" });
    const q = profil({ tanggal: HARI_EVENT, benar: benar(5, HARI_EVENT), milik: { eventDiklaim: [{ event: "kartini", tingkat: 0 }] } });
    expect(rencana({ jenis: "klaim-event", event: "kartini", tingkat: 0 }, q, HARI_EVENT)).toEqual({ galat: "sudah" });
  });
});

describe("bacaAksi", () => {
  it("bentuk salah → aksi-tidak-sah", () => {
    for (const x of [
      { jenis: "x" }, null, "bangun", [], { jenis: "bangun", bangunan: "lumbung" }, { jenis: "bangun", bangunan: 3, petak: 0 },
      { jenis: "naikkan" }, { jenis: "pakai" }, { jenis: "pakai", pakaian: 5 }, { jenis: "klaim-titah" },
      { jenis: "klaim-event", event: "kartini" }, { jenis: "klaim-event", event: "kartini", tingkat: -1 },
      { jenis: "klaim-event", event: "kartini", tingkat: 0.5 }, { jenis: "bangun", bangunan: "a".repeat(200), petak: 0 },
    ]) expect(bacaAksi(x)).toEqual({ galat: "aksi-tidak-sah" });
  });

  it("bentuk sah → hanya kunci yang dikenal", () => {
    expect(bacaAksi({ jenis: "bangun", bangunan: "lumbung", petak: 2, lain: 1 })).toEqual({ jenis: "bangun", bangunan: "lumbung", petak: 2 });
    expect(bacaAksi({ jenis: "naikkan", bangunan: "lumbung" })).toEqual({ jenis: "naikkan", bangunan: "lumbung" });
    expect(bacaAksi({ jenis: "pakai", bingkai: "bingkai-kayu" })).toEqual({ jenis: "pakai", bingkai: "bingkai-kayu" });
    expect(bacaAksi({ jenis: "klaim-titah", titah: "benar-5" })).toEqual({ jenis: "klaim-titah", titah: "benar-5" });
    expect(bacaAksi({ jenis: "klaim-event", event: "kartini", tingkat: 0 })).toEqual({ jenis: "klaim-event", event: "kartini", tingkat: 0 });
  });
});
