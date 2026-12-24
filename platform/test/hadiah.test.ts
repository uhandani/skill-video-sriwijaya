import { describe, expect, it } from "vitest";
import { apiObor, hitungHadiah, materialJalur } from "../server/hadiah";
import { tanggalWIB } from "../server/tanggal";
import peta from "../konten/peta.json";

const dasar = { status: "benar" as const, tingkat: 2, jalur: "J07", belajarDariSalah: false, lancarBaru: false };

describe("hitungHadiah", () => {
  it("benar tingkat 2 J07", () =>
    expect(hitungHadiah(dasar)).toEqual({ xp: 20, bintang: 1, material: { bata: 4 } }));
  it("pola dan tak-dikenal: nol", () => {
    for (const status of ["pola", "tak-dikenal", "tak-terbaca"] as const)
      expect(hitungHadiah({ ...dasar, status })).toEqual({ xp: 0, bintang: 0, material: {} });
  });
  it("belajar dari salah +5 XP", () =>
    expect(hitungHadiah({ ...dasar, belajarDariSalah: true }).xp).toBe(25));
  it("lancar baru +50 XP & +20 material", () => {
    const h = hitungHadiah({ ...dasar, lancarBaru: true });
    expect(h.xp).toBe(70);
    expect(h.material).toEqual({ bata: 24 });
  });
  it("material per jalur", () => {
    expect(materialJalur("J13")).toBe("emas");
    expect(materialJalur("J15")).toBe("songket");
    expect(materialJalur("J09")).toBe("rempah");
    expect(materialJalur("J11")).toBe("kayu");
    expect(hitungHadiah({ ...dasar, jalur: "J13" }).material).toEqual({ emas: 4 });
  });
  it("tiap jalur di peta punya material", () => {
    for (const j of peta.jalur) expect(() => materialJalur(j.id)).not.toThrow();
  });
  it("jalur tak dikenal melempar", () => expect(() => materialJalur("J99")).toThrow());
});

describe("tanggalWIB", () => {
  it("batas hari pukul 17:00 UTC", () => {
    expect(tanggalWIB(Date.parse("2026-11-29T16:59:00Z"))).toBe("2026-11-29");
    expect(tanggalWIB(Date.parse("2026-11-29T17:00:00Z"))).toBe("2026-11-30");
  });
});

describe("apiObor", () => {
  it("jeda 1 hari kosong: lanjut", () =>
    expect(apiObor({ nilai: 5, terakhir: "2026-11-27" }, "2026-11-29")).toEqual({ nilai: 6, terakhir: "2026-11-29" }));
  it("jeda 3 hari kosong: mulai lagi", () =>
    expect(apiObor({ nilai: 5, terakhir: "2026-11-25" }, "2026-11-29")).toEqual({ nilai: 1, terakhir: "2026-11-29" }));
  it("jeda 2 hari kosong: masih menyala", () =>
    expect(apiObor({ nilai: 5, terakhir: "2026-11-26" }, "2026-11-29").nilai).toBe(6));
  it("hari berurutan", () =>
    expect(apiObor({ nilai: 5, terakhir: "2026-11-28" }, "2026-11-29").nilai).toBe(6));
  it("hari sama: tetap", () =>
    expect(apiObor({ nilai: 5, terakhir: "2026-11-29" }, "2026-11-29")).toEqual({ nilai: 5, terakhir: "2026-11-29" }));
  it("belum pernah: 1", () =>
    expect(apiObor({ nilai: 0, terakhir: null }, "2026-11-29")).toEqual({ nilai: 1, terakhir: "2026-11-29" }));
  it("lintas bulan", () =>
    expect(apiObor({ nilai: 3, terakhir: "2026-11-30" }, "2026-12-02").nilai).toBe(4));
});
