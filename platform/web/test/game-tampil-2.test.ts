import { describe, expect, it } from "vitest";
import { konten } from "../../server/kontenGame";
import { pesanGalat, rincianBiaya, statusEvent, syaratTokoh, teksHadiah, teksJadwal, teksSyarat, teksTanggal } from "../src/game/tampil";

describe("tampilan game — layar Task 7", () => {
  it("syarat dalam kalimat, null = bebas", () => {
    expect(teksSyarat(null)).toBeNull();
    expect(teksSyarat({ gelar: "jajar" })).toBe("Capai gelar Jajar");
    expect(teksSyarat({ kerajaan: "sriwijaya" })).toBe("Nyalakan Sriwijaya");
    expect(teksSyarat({ dikuasai: "majapahit" })).toBe("Kuasai Majapahit");
    expect(teksSyarat({ event: "kartini" })).toBe("Tuntaskan Event Hari Kartini");
    expect(teksSyarat({ gelar: "bekel", kerajaan: "kutai" })).toBe("Nyalakan Kutai · Capai gelar Bekel");
  });

  it("syarat tokoh penjaga = kerajaannya dikuasai; tokoh lain memakai syarat JSON", () => {
    const t = (id: string) => konten().tokoh.find((x) => x.id === id)!;
    expect(syaratTokoh(t("mulawarman"))).toEqual({ dikuasai: "kutai" });
    expect(syaratTokoh(t("kartini"))).toEqual({ event: "kartini" });
  });

  it("biaya: cukup/kurang per material, urut MATERIAL", () => {
    const d = { bata: 20, kayu: 10, emas: 0, rempah: 0, songket: 0 };
    expect(rincianBiaya({ kayu: 15, bata: 20 }, d).map((x) => [x.id, x.perlu, x.punya, x.cukup]))
      .toEqual([["bata", 20, 20, true], ["kayu", 15, 10, false]]);
  });

  it("galat aksi → pesan ramah; syarat-belum menjelaskan syaratnya", () => {
    expect(pesanGalat("material-kurang")).toBe("Material belum cukup — ayo latihan lagi!");
    expect(pesanGalat("syarat-belum", { gelar: "jajar" })).toContain("Capai gelar Jajar");
    expect(pesanGalat("syarat-belum")).toMatch(/Syarat belum terpenuhi/);
    for (const k of ["petak-terisi", "sudah-dibangun", "level-maks", "terkunci", "event-tidak-aktif", "sudah"])
      expect(pesanGalat(k)).not.toBe(pesanGalat("kode-lain"));
    expect(pesanGalat("kode-lain")).toMatch(/Coba lagi/);
  });

  it("jadwal & tanggal Indonesia", () => {
    expect(teksJadwal("2027-04-14", "2027-04-28")).toBe("14–28 April 2027");
    expect(teksJadwal("2027-03-28", "2027-04-05")).toBe("28 Maret – 5 April 2027");
    expect(teksJadwal("2026-12-30", "2027-01-02")).toBe("30 Desember 2026 – 2 Januari 2027");
    expect(teksTanggal("2027-04-14")).toBe("14 April 2027");
  });

  it("status event: aktif dari server, selain itu belum/selesai menurut tanggal", () => {
    const e = { mulai: "2027-04-14", selesai: "2027-04-28" };
    expect(statusEvent({ ...e, aktif: true }, "2027-04-20")).toBe("aktif");
    expect(statusEvent({ ...e, aktif: false }, "2026-12-23")).toBe("belum");
    expect(statusEvent({ ...e, aktif: false }, "2027-05-01")).toBe("selesai");
    // Tanggal ponsel di dalam rentang/hari terakhir tapi server bilang tidak aktif → netral, bukan "selesai".
    expect(statusEvent({ ...e, aktif: false }, "2027-04-20")).toBe("belum");
    expect(statusEvent({ ...e, aktif: false }, "2027-04-28")).toBe("belum");
    expect(statusEvent({ ...e, aktif: false }, "2027-04-29")).toBe("selesai");
  });

  it("teks hadiah", () => {
    expect(teksHadiah({ xp: 50, material: { bata: 15 } })).toBe("+50 XP +15 🧱");
    expect(teksHadiah({ material: { emas: 15, rempah: 15 } })).toBe("+15 🪙 +15 🌶️");
  });
});
