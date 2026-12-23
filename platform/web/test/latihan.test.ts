import { describe, expect, it } from "vitest";
import { simpulLatihanBerikut, tujuanMain } from "../src/latihan";
import { JALUR_UJI, simpulJalur } from "../src/konten";
import { sudahLancar, type CatatanLatihan } from "../../server/latihan";

const c = (benar: boolean, detik = 10, simpul = "J07-01"): CatatanLatihan => ({ simpul, benar, detik });

describe("sudahLancar", () => {
  it("10 benar cepat", () => expect(sudahLancar(Array(10).fill(c(true)), "J07-01", 15)).toBe(true));
  it("9/10 masih lancar", () => expect(sudahLancar([c(false), ...Array(9).fill(c(true))], "J07-01", 15)).toBe(true));
  it("8/10 belum", () => expect(sudahLancar([c(false), c(false), ...Array(8).fill(c(true))], "J07-01", 15)).toBe(false));
  it("terlalu lambat", () => expect(sudahLancar(Array(10).fill(c(true, 15)), "J07-01", 15)).toBe(false));
  it("kurang dari 10", () => expect(sudahLancar(Array(9).fill(c(true)), "J07-01", 15)).toBe(false));
  it("kosong", () => expect(sudahLancar([], "J07-01", 15)).toBe(false));
  it("hanya simpul itu yang dihitung, 10 terakhir", () => {
    const r = [...Array(5).fill(c(false)), ...Array(10).fill(c(true)), ...Array(3).fill(c(false, 10, "J07-02"))];
    expect(sudahLancar(r, "J07-01", 15)).toBe(true);
  });
});

describe("simpulLatihanBerikut", () => {
  it("simpul terendah yang belum kuasai", () =>
    expect(simpulLatihanBerikut("J07", { "J07-01": "kuasai", "J07-02": "rapuh", "J07-03": "bolong" })).toBe("J07-02"));
  it("simpul tanpa status dianggap belum kuasai", () => expect(simpulLatihanBerikut("J07", { "J07-01": "kuasai" })).toBe("J07-02"));
  it("semua kuasai", () => {
    const st = Object.fromEntries(["01", "02", "03", "04", "05", "06", "07"].map((n) => [`J07-${n}`, "kuasai" as const]));
    expect(simpulLatihanBerikut("J07", st)).toBeNull();
  });
});

describe("tujuanMain", () => {
  const tuntas = (j: string) => Object.fromEntries(simpulJalur(j).map((s) => [s.id, "kuasai" as const]));
  it("belum pernah tes → tes jalur pertama", () => expect(tujuanMain({})).toEqual({ ke: "/tes/J07", jalur: "J07" }));
  it("sudah tes → simpul berikut", () => expect(tujuanMain({ "J07-01": "kuasai", "J07-02": "bolong" }).ke).toBe("/latihan/J07-02"));
  it("jalur tuntas → jalur berikutnya", () => expect(tujuanMain(tuntas("J07")).ke).toBe("/tes/J12"));
  it("semua tuntas → peta", () => expect(tujuanMain(Object.assign({}, ...JALUR_UJI.map(tuntas)))).toEqual({ ke: "/peta", jalur: null }));
});
