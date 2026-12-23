import { describe, expect, it } from "vitest";
import peta from "../konten/peta.json";
import { PETAK, kerajaanJalur, konten, validasiKonten } from "../server/kontenGame";

const k = konten();
const unik = (ids: string[]) => new Set(ids).size === ids.length;
const salinan = () => structuredClone(konten());

describe("isi game", () => {
  it("sah menurut validator", () => {
    expect(validasiKonten(k)).toEqual([]);
    expect(PETAK).toBe(9);
  });

  it("jumlah dan id persis Babak 1", () => {
    expect(k.kerajaan.map((x) => x.id)).toEqual(["kutai", "tarumanagara", "sriwijaya", "mataram-kuno", "singhasari", "majapahit"]);
    expect(k.kerajaan.flatMap((x) => x.peninggalan)).toHaveLength(12);
    expect(k.tokoh).toHaveLength(11);
    expect(k.bangunan.map((x) => x.id)).toEqual(["lumbung", "pendopo", "pasar", "pelabuhan", "candi", "keraton"]);
    expect(k.bangunan.every((x) => x.level.length === 3)).toBe(true);
    expect(k.pakaian).toHaveLength(6);
    expect(k.pakaian.filter((x) => x.syarat === null)).toHaveLength(2);
    expect(k.bingkai).toHaveLength(3);
    expect(k.gelar.map((x) => [x.id, x.xpMin])).toEqual([
      ["cantrik", 0], ["jajar", 200], ["bekel", 600], ["demang", 1500], ["tumenggung", 3500], ["patih", 7000], ["mahapatih", 12000],
    ]);
    for (const jenis of ["benar", "simpul", "langkah"]) expect(k.titah.filter((t) => t.jenis === jenis).length).toBeGreaterThanOrEqual(3);
  });

  it("id unik per jenis", () => {
    for (const daftar of [k.kerajaan, k.kerajaan.flatMap((x) => x.peninggalan), k.tokoh, k.bangunan, k.pakaian, k.bingkai, k.gelar, k.titah, k.event]) {
      expect(unik(daftar.map((x) => x.id))).toBe(true);
    }
  });

  it("semua rujukan sah", () => {
    const ada = (d: { id: string }[], id: string) => d.some((x) => x.id === id);
    for (const x of k.kerajaan) expect(ada(k.tokoh, x.tokoh)).toBe(true);
    const syarat = [...k.tokoh, ...k.pakaian, ...k.bingkai, ...k.bangunan.flatMap((b) => b.level)].map((x) => x.syarat);
    for (const s of syarat) {
      if (s?.kerajaan) expect(ada(k.kerajaan, s.kerajaan)).toBe(true);
      if (s?.dikuasai) expect(ada(k.kerajaan, s.dikuasai)).toBe(true);
      if (s?.gelar) expect(ada(k.gelar, s.gelar)).toBe(true);
      if (s?.event) expect(ada(k.event, s.event)).toBe(true);
    }
    for (const t of k.event.flatMap((e) => e.tingkat)) {
      if (t.pakaian) expect(ada(k.pakaian, t.pakaian)).toBe(true);
      if (t.tokoh) expect(ada(k.tokoh, t.tokoh)).toBe(true);
    }
  });

  it("jalur ada di peta dan dimiliki paling banyak satu kerajaan", () => {
    const jalurPeta = peta.jalur.map((j) => j.id);
    const semua = k.kerajaan.flatMap((x) => x.jalur);
    for (const j of [...semua, ...k.event.flatMap((e) => e.jalur)]) expect(jalurPeta).toContain(j);
    expect(unik(semua)).toBe(true);
  });

  it("biaya, keping, sumber, tanggal dan gelar masuk akal", () => {
    const material = ["bata", "kayu", "emas", "rempah", "songket"];
    for (const l of k.bangunan.flatMap((b) => b.level)) {
      expect(Object.keys(l.biaya).length).toBeGreaterThan(0);
      for (const [m, n] of Object.entries(l.biaya)) {
        expect(material).toContain(m);
        expect(n).toBeGreaterThan(0);
      }
    }
    for (const p of k.kerajaan.flatMap((x) => x.peninggalan)) {
      expect(p.keping).toBeGreaterThanOrEqual(1);
      expect(p.keping).toBeLessThanOrEqual(10);
    }
    for (const x of [...k.kerajaan.flatMap((y) => y.peninggalan), ...k.tokoh]) expect(x.sumber.trim()).not.toBe("");
    for (const e of k.event) {
      expect(e.mulai).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.selesai).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.mulai <= e.selesai).toBe(true);
    }
    expect(k.gelar[0].xpMin).toBe(0);
    for (let i = 1; i < k.gelar.length; i++) expect(k.gelar[i].xpMin).toBeGreaterThan(k.gelar[i - 1].xpMin);
  });

  it("kerajaanJalur", () => {
    expect(kerajaanJalur("J07")?.id).toBe("sriwijaya");
    expect(kerajaanJalur("J15")).toBeNull();
  });
});

describe("validator menolak isi rusak", () => {
  const kasus: [string, (s: ReturnType<typeof konten>) => void, string][] = [
    ["tokoh penjaga", (s) => { s.kerajaan[0].tokoh = "tokoh-hantu"; }, "tokoh-hantu"],
    ["id ganda", (s) => { s.tokoh.push(s.tokoh[0]); }, "mulawarman"],
    ["jalur tak ada", (s) => { s.kerajaan[0].jalur = ["J99"]; }, "J99"],
    ["jalur rangkap", (s) => { s.kerajaan[1].jalur.push("J01"); }, "J01"],
    ["syarat", (s) => { s.pakaian[0].syarat = { gelar: "gelar-hantu" }; }, "gelar-hantu"],
    ["biaya nol", (s) => { s.bangunan[0].level[0].biaya = { bata: 0 }; }, "lumbung"],
    ["sumber kosong", (s) => { s.tokoh[0].sumber = " "; }, "mulawarman"],
    ["keping", (s) => { s.kerajaan[0].peninggalan[0].keping = 11; }, "prasasti-yupa"],
    ["tanggal", (s) => { s.event[0].selesai = "2027-02-30"; }, "kartini"],
    ["gelar turun", (s) => { s.gelar[2].xpMin = 100; }, "bekel"],
    ["hadiah event", (s) => { s.event[0].tingkat[2].pakaian = "baju-hantu"; }, "baju-hantu"],
    ["kunci syarat salah ketik", (s) => { s.pakaian[0].syarat = { dikuasa: "kutai" } as never; }, "dikuasa"],
    ["syarat hilang", (s) => { delete (s.bangunan[5].level[0] as Partial<{ syarat: unknown }>).syarat; }, "Bangunan keraton level 1: syarat"],
    ["syarat kosong", (s) => { s.tokoh[0].syarat = {}; }, "Tokoh mulawarman: syarat"],
    ["kerajaan tanpa tokoh", (s) => { delete (s.kerajaan[0] as Partial<{ tokoh: string }>).tokoh; }, "Kerajaan kutai: tokoh"],
    ["tingkat tanpa hadiah", (s) => { delete (s.event[0].tingkat[0] as Partial<{ hadiah: unknown }>).hadiah; }, "Event kartini: hadiah"],
    ["titah tanpa hadiah", (s) => { delete (s.titah[0] as Partial<{ hadiah: unknown }>).hadiah; }, "Titah benar-5: hadiah"],
    ["tingkat kosong", (s) => { s.event[0].tingkat = []; }, "Event kartini: tingkat kosong"],
    ["kunci hadiah salah ketik", (s) => { s.titah[0].hadiah = { materail: { bata: 5 } } as never; }, "materail"],
    ["nama kosong", (s) => { s.gelar[1].nama = " "; }, "gelar jajar: nama"],
    ["teks hilang", (s) => { delete (s.titah[0] as Partial<{ teks: string }>).teks; }, "titah benar-5: teks"],
    ["ikon kosong", (s) => { s.bingkai[0].ikon = ""; }, "bingkai bingkai-kayu: ikon"],
    ["level lebih dari 3", (s) => { s.bangunan[0].level.push(s.bangunan[0].level[0]); }, "Bangunan lumbung: level maksimal 3"],
  ];
  it.each(kasus)("%s", (_nama, rusak, disebut) => {
    const s = salinan();
    rusak(s);
    expect(validasiKonten(s).join("\n")).toContain(disebut);
  });
});
