import { describe, expect, it } from "vitest";
import { konten } from "../../server/kontenGame";
import { adaGambar, gambarPakaian, gambarPeninggalan, gambarTokoh } from "../src/game/gambar";

const beda = (nama: string[]) => new Set(nama).size === nama.length;

describe("gambar pixel untuk isi game", () => {
  it("setiap tokoh punya gambar sendiri, tidak ada lagi yang memakai mahkota", () => {
    const nama = konten().tokoh.map((t) => gambarTokoh(t.id));
    expect(nama).not.toContain("mahkota");
    expect(nama.filter((n) => !adaGambar(n))).toEqual([]);
    expect(beda(nama)).toBe(true);
  });

  it("setiap pakaian adat punya gambar sendiri, berbeda dari sosok netral", () => {
    const nama = konten().pakaian.map((p) => gambarPakaian(p.id));
    expect(nama).not.toContain(gambarPakaian(null));
    expect(nama.filter((n) => !adaGambar(n))).toEqual([]);
    expect(beda(nama)).toBe(true);
  });

  it("setiap peninggalan punya gambar sendiri", () => {
    const nama = konten().kerajaan.flatMap((k) => k.peninggalan.map((p) => gambarPeninggalan(p.id)));
    expect(nama).toHaveLength(12);
    expect(nama.filter((n) => !adaGambar(n))).toEqual([]);
    expect(beda(nama)).toBe(true);
  });

  it("id yang tidak dikenal memakai cadangan, bukan gambar kosong", () => {
    expect([gambarTokoh("x"), gambarPakaian("x"), gambarPeninggalan("x")].every(adaGambar)).toBe(true);
  });
});
