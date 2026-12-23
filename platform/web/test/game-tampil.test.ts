import { describe, expect, it } from "vitest";
import { SEMUA_TEMPLAT } from "../../konten/templat";
import { JALUR_UJI } from "../src/konten";
import { adaSoal, kemajuanGelar, kemajuanTitah, namaKerajaan } from "../src/game/tampil";

describe("tampilan game", () => {
  it("JALUR_UJI = jalur yang punya templat soal (dasar 'Segera hadir')", () => {
    expect(new Set(SEMUA_TEMPLAT.map((t) => t.simpul.slice(0, 3)))).toEqual(new Set(JALUR_UJI));
    expect(adaSoal("J07")).toBe(true);
    expect(adaSoal("J01")).toBe(false);
  });

  it("kemajuan titah dibatasi target", () => {
    expect(kemajuanTitah({ kemajuan: 7, target: 5 })).toEqual({ n: 5, target: 5, persen: 100 });
    expect(kemajuanTitah({ kemajuan: 2, target: 5 })).toEqual({ n: 2, target: 5, persen: 40 });
  });

  it("bilah XP ke gelar berikut", () => {
    const cantrik = { id: "cantrik", nama: "Cantrik", xpMin: 0 }, jajar = { id: "jajar", nama: "Jajar", xpMin: 200 };
    expect(kemajuanGelar(50, cantrik, jajar)).toEqual({ n: 50, target: 200, persen: 25 });
    expect(kemajuanGelar(999, jajar, null)).toBeNull();
  });

  it("nama kerajaan dari id; id tak dikenal tetap tampil", () => {
    expect(namaKerajaan("sriwijaya")).toBe("Sriwijaya");
    expect(namaKerajaan("entah")).toBe("entah");
  });
});
