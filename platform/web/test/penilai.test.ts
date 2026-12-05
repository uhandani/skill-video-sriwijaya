import { describe, expect, it } from "vitest";
import { JALUR_UJI, modulSimpul, simpulJalur, umpanPola } from "../src/konten";
import { contohPolaSoal } from "../src/penilai";
import { SEMUA_TEMPLAT } from "../../konten/templat";
import { buatSoal } from "../../src/templat";
import { cekJawaban } from "../../src/cek";

describe("konten", () => {
  it("tiap simpul jalur uji punya templat (server bisa menerbitkan soal)", () => {
    for (const j of JALUR_UJI) for (const s of simpulJalur(j)) expect(SEMUA_TEMPLAT.some((t) => t.simpul === s.id), s.id).toBe(true);
  });
  it("umpan pola dikenal", () => {
    expect(umpanPola("PEC-JUMLAH-LURUS")?.sebut.length).toBeGreaterThan(0);
    expect(umpanPola("TIDAK-ADA")).toBeUndefined();
  });
  it("modul dimuat", async () => {
    expect(await modulSimpul("J12-04")).toMatch(/Dua langkah/);
    expect(await modulSimpul("J99-01")).toBeNull();
  });
});

describe("penilai (khusus demo)", () => {
  it("contohPolaSoal dinilai sebagai pola salah", () => {
    const t = SEMUA_TEMPLAT.find((x) => x.id === "T-J07-02-A")!;
    for (const seed of [1, 2, 3]) {
      const teks = contohPolaSoal(t.id, seed);
      if (teks === null) continue;
      expect(cekJawaban(buatSoal(t, seed), teks).status).toBe("pola");
    }
  });
  it("templat tak dikenal → null", () => expect(contohPolaSoal("T-X", 1)).toBeNull());
});
