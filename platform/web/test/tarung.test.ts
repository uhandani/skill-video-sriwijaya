import { describe, expect, it } from "vitest";
import jurus from "../../konten/game/jurus.json";
import polaSalah from "../../konten/pola-salah.json";
import { batasKritis, HP, jurusPola, PERISAI_MAKS, RUSAK, serang, tarungBaru, type Tarung } from "../src/game/tarung";

const benar = { status: "benar", polaId: null }, pola = { status: "pola", polaId: "PEC-JUMLAH-LURUS" }, asing = { status: "tak-dikenal", polaId: null };
const T = 15; // target detik → batas kritis 9

describe("aturan tarung", () => {
  it("benar cepat = kritis + perisai; benar lambat = serangan biasa", () => {
    expect(batasKritis(T)).toBe(9);
    const k = serang(tarungBaru(), { ...benar, combo: 1 }, 9, T);
    expect(k).toMatchObject({ bos: HP - RUSAK.kritis, perisai: 2, combo: 1, aksi: { jenis: "kritis", rusak: 35, n: 1 } });
    const s = serang(k, { ...benar, combo: 2 }, 9.1, T);
    expect(s).toMatchObject({ bos: 45, perisai: 2, aksi: { jenis: "serang", rusak: 20, n: 2 } });
  });
  it("pola salah: perisai menahan dulu, lalu HP kena; bos mengeluarkan jurus pola itu", () => {
    const a = serang(tarungBaru(), pola, 5, T);
    expect(a).toMatchObject({ aku: HP, perisai: 0, tangkis: true, combo: 0, aksi: { jenis: "tertahan", jurus: jurus.pola["PEC-JUMLAH-LURUS"] } });
    expect(serang(a, pola, 5, T)).toMatchObject({ aku: HP - RUSAK.bosPola, aksi: { jenis: "kena", rusak: 24 } });
  });
  it("Tangkis Balik: benar setelah pola salah = setengah serangan, sekali saja", () => {
    const t = serang(serang(tarungBaru(), pola, 5, T), benar, 5, T);
    expect(t).toMatchObject({ bos: HP - 18, tangkis: false, aksi: { jenis: "tangkis" } });
    expect(serang(t, benar, 5, T).aksi!.jenis).toBe("kritis");
  });
  it("salah tak dikenal: jurus biasa, tanpa kesempatan tangkis", () => {
    const t = serang({ ...tarungBaru(), perisai: 0 }, asing, 5, T);
    expect(t).toMatchObject({ aku: HP - RUSAK.bosBiasa, tangkis: false });
    expect(jurus.biasa).toContainEqual(t.aksi!.jurus);
  });
  it("Mode Sakti mengikuti server dan memperbesar serangan; salah memadamkannya", () => {
    const t = serang(tarungBaru(), { ...benar, combo: 3, sakti: true }, 5, T);
    expect(t).toMatchObject({ sakti: true, combo: 3, aksi: { rusak: 49 } });
    expect(serang(t, pola, 5, T)).toMatchObject({ sakti: false, combo: 0 });
  });
  it("bos tumbang → ronde baru; HP siswa habis → pulih separuh (tidak pernah kalah total)", () => {
    const m = serang({ ...tarungBaru(), bos: 10, aku: 50 }, benar, 5, T);
    expect(m).toMatchObject({ bos: HP, ronde: 2, aku: 80, aksi: { menang: true } });
    const k = serang({ ...tarungBaru(), aku: 20, perisai: 0 }, pola, 5, T);
    expect(k).toMatchObject({ aku: 50, aksi: { tumbang: true } });
  });
  it("tak terbaca tidak mengubah apa pun; perisai tidak melewati batas", () => {
    const t = tarungBaru();
    expect(serang(t, { status: "tak-terbaca", polaId: null }, 5, T)).toBe(t);
    let x: Tarung = t;
    for (let i = 0; i < 6; i++) x = serang(x, benar, 1, T);
    expect(x.perisai).toBe(PERISAI_MAKS);
  });
});

describe("jurus.json", () => {
  it("tiap pola di katalog punya jurus sendiri, tanpa jurus yatim", () => {
    expect(Object.keys(jurus.pola).sort()).toEqual(polaSalah.map((p) => p.id).sort());
  });
  it("dialog singkat (≤ 95 huruf) dan tidak ada yang kembar", () => {
    const d = Object.values(jurus.pola).map((j) => j.dialog);
    expect(Math.max(...d.map((x) => x.length))).toBeLessThanOrEqual(95);
    expect(new Set(d).size).toBe(d.length);
  });
  it("pola tak dikenal → jurus biasa bergiliran", () => {
    expect(jurusPola("TIDAK-ADA", 1)).toEqual(jurus.biasa[1]);
    expect(jurusPola(null, jurus.biasa.length)).toEqual(jurus.biasa[0]);
  });
});
