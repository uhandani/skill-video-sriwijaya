// Aturan game RPG di server: combo & Mode Sakti, manfaat bangunan, peti harian, duel 60 detik, klasemen kelas.
import { describe, expect, it } from "vitest";
import { SEMUA_TEMPLAT } from "../konten/templat";
import { keTeks } from "../src/pecahan";
import { buatSoal } from "../src/templat";
import { bacaAksi } from "../server/aksi";
import { bacaDuel, catatDuel, duelBaru, duelHabis, kunciDuel, simpulDuel } from "../server/duel";
import { gudangMemori } from "../server/gudangMemori";
import { buatGudangSupabase, type KlienDb } from "../server/gudangSupabase";
import { comboBenar, tambahHadiah } from "../server/hadiah";
import { buatInti, type HasilJawab } from "../server/inti";
import { namaPendek, susunKlasemen } from "../server/klasemen";
import { DUEL, ID_PETI, konten, validasiKonten } from "../server/kontenGame";
import { bonusBangunan } from "../server/manfaat";
import { isiPeti } from "../server/peti";
import { awalHariWIB, seninMinggu } from "../server/tanggal";
import { templatTingkat } from "../server/templatTingkat";

const SISWA = { id: "siswa-1", kelasId: "kelas-1" };
const AWAL = Date.parse("2026-12-23T03:00:00Z"); // Rabu 10.00 WIB

function siapkan(awal = AWAL) {
  const g = gudangMemori();
  g.catatSiswa({ siswaId: SISWA.id, nama: "Siswa Satu", kelasId: SISWA.kelasId });
  let jam = awal, n = 0;
  const inti = buatInti(g, { sekarang: () => jam, acak: () => 0.123456, idBaru: () => `id-${++n}` });
  const maju = (ms: number) => { jam += ms; };
  const ok = <T extends object>(x: T) => {
    if ("galat" in x) throw new Error(`galat: ${String((x as { galat: unknown }).galat)}`);
    return x as Exclude<T, { galat: unknown }>;
  };
  const kunci = async (soalId: string) => {
    const s = (await g.ambilSoal(soalId))!;
    const k = buatSoal(SEMUA_TEMPLAT.find((t) => t.id === s.templatId)!, s.seed).kunci;
    return k.jenis === "bilangan" ? keTeks(k.nilai) : k.teks;
  };
  const tingkat = async (soalId: string) => templatTingkat((await g.ambilSoal(soalId))!.templatId);
  /** Satu soal latihan dijawab benar/salah; jeda 3 detik kecuali diminta lain. */
  const main = async (benar: boolean, jeda = 3000, simpul = "J07-01"): Promise<HasilJawab & { tingkat: number }> => {
    const s = ok(await inti.soalBaru(SISWA, simpul, "latihan"));
    maju(jeda);
    const h = ok(await inti.jawab(SISWA, s.soalId, { teks: benar ? await kunci(s.soalId) : "987654" }, 5));
    return { ...h, tingkat: await tingkat(s.soalId) };
  };
  return { g, inti, maju, ok, kunci, main };
}

describe("combo & Mode Sakti", () => {
  it("benar ke-3 beruntun → sakti, XP dasar ×2; salah memutus combo", async () => {
    const { main } = siapkan();
    const h = [await main(true), await main(true), await main(true), await main(false), await main(true)];
    expect(h.map((x) => x.combo)).toEqual([1, 2, 3, 0, 1]);
    expect(h.map((x) => x.sakti)).toEqual([false, false, true, false, false]);
    expect(h[1].hadiah.xp).toBe(10 * h[1].tingkat);
    expect(h[2].hadiah.xp).toBe(20 * h[2].tingkat);
    expect(h[2].hadiah.material).toEqual(h[1].hadiah.material); // material tidak ikut dikali
    expect(h[3].hadiah.xp).toBe(0);
  });
  it("jeda lebih dari 10 menit memutus combo", async () => {
    const { main, maju } = siapkan();
    await main(true); await main(true);
    maju(10 * 60_000);
    expect((await main(true)).combo).toBe(1);
  });
  it("comboBenar: riwayat kosong 1; waktu rusak dianggap putus", () => {
    expect(comboBenar([], AWAL)).toBe(1);
    expect(comboBenar([{ benar: true, dibuat: "rusak" }], AWAL)).toBe(1);
  });
});

describe("manfaat bangunan", () => {
  it("berlaku untuk setiap jawaban benar, naik per level, dan dilaporkan terpisah", async () => {
    const { g, main } = siapkan();
    const polos = await main(true);
    expect(polos.bonusKerajaan).toBeNull();
    await g.isiDompet(SISWA.id, { bata: 500, kayu: 500 });
    expect(await g.terapkanAksi(SISWA.id, { biaya: {}, tambah: {}, bangunan: { id: "pendopo", level: 1, petak: 0 } })).toBe("ok");
    expect(await g.terapkanAksi(SISWA.id, { biaya: {}, tambah: {}, bangunan: { id: "pasar", level: 1, petak: 1 } })).toBe("ok");
    const h = await main(true);
    expect(h.bonusKerajaan).toEqual({ xp: 2, bintang: 0, material: { rempah: 1 } });
    expect(h.hadiah.xp).toBe(10 * h.tingkat + 2);
    expect(h.hadiah.material.rempah).toBe(1);
    expect((await main(false)).bonusKerajaan).toBeNull(); // salah tidak memberi bonus
  });
  it("level 2 dua kali lipat; lumbung mengikuti material jalur; candi hanya setelah pola salah", () => {
    expect(bonusBangunan([{ id: "pendopo", level: 2 }], { jalur: "J07", belajarDariSalah: false }).xp).toBe(4);
    expect(bonusBangunan([{ id: "lumbung", level: 3 }], { jalur: "J07", belajarDariSalah: false }).material).toEqual({ bata: 3 });
    expect(bonusBangunan([{ id: "candi", level: 1 }], { jalur: "J07", belajarDariSalah: false }).xp).toBe(0);
    expect(bonusBangunan([{ id: "candi", level: 1 }], { jalur: "J07", belajarDariSalah: true }).xp).toBe(5);
    expect(bonusBangunan([{ id: "hantu", level: 1 }], { jalur: "J07", belajarDariSalah: true })).toEqual({ xp: 0, bintang: 0, material: {} });
  });
  it("tambahHadiah menjumlahkan material yang sama", () => {
    expect(tambahHadiah({ xp: 1, bintang: 1, material: { bata: 2 } }, { xp: 2, bintang: 0, material: { bata: 1, emas: 1 } }))
      .toEqual({ xp: 3, bintang: 1, material: { bata: 3, emas: 1 } });
  });
  it("validator menolak manfaat kosong / salah ketik dan peti rusak", () => {
    const k = structuredClone(konten());
    k.bangunan[0].manfaat = {};
    k.bangunan[1].manfaat = { exp: 2 } as never;
    k.peti.titahPerlu = 4;
    k.peti.isi[0].bobot = 0;
    k.titah[0].id = ID_PETI;
    const galat = validasiKonten(k).join("\n");
    for (const t of ["lumbung: manfaat kosong", '"exp"', "titahPerlu", "Peti kayu: bobot", "id dipakai peti harian"]) expect(galat).toContain(t);
  });
});

describe("peti harian", () => {
  it("terkunci sampai cukup Titah; dibuka sekali; isi sama dengan yang dijanjikan server", async () => {
    const { g, inti, main } = siapkan();
    expect(await inti.aksi(SISWA, { jenis: "buka-peti" })).toEqual({ galat: "belum-selesai" });
    // Kerjakan sampai cukup Titah selesai (soal benar + simpul berbeda / langkah).
    for (let i = 0; i < 40 && !(await inti.profil(SISWA)).peti.siap; i++) {
      await main(true, 3000, ["J07-01", "J07-02", "J07-03", "J07-04", "J07-05"][i % 5]);
    }
    const awal = await inti.profil(SISWA);
    expect(awal.peti).toMatchObject({ siap: true, dibuka: false, isi: null });
    const lama = await g.dompet(SISWA.id);
    const h = await inti.aksi(SISWA, { jenis: "buka-peti" });
    if ("galat" in h) throw new Error(h.galat);
    const isi = isiPeti(SISWA.id, "2026-12-23");
    expect(h.profil.peti).toMatchObject({ dibuka: true, isi });
    for (const [m, n] of Object.entries(isi.material)) expect(h.profil.dompet[m as "bata"]).toBe(lama[m as "bata"] + n);
    expect(h.profil.titah.every((t) => !t.diklaim)).toBe(true); // peti tidak menghabiskan hadiah Titah
    expect(await inti.aksi(SISWA, { jenis: "buka-peti" })).toEqual({ galat: "sudah" });
  });
  it("isi tetap untuk siswa + tanggal yang sama, sebarannya mengikuti bobot, dan tidak pernah kosong", () => {
    expect(isiPeti("s1", "2026-12-23")).toEqual(isiPeti("s1", "2026-12-23"));
    const hitung: Record<string, number> = {};
    for (let i = 0; i < 4000; i++) { const p = isiPeti(`s${i % 200}`, `h${i}`); hitung[p.id] = (hitung[p.id] ?? 0) + 1; }
    expect(hitung.kayu / 4000).toBeGreaterThan(0.6);
    expect(hitung.emas / 4000).toBeGreaterThan(0.02);
    expect(hitung.emas / 4000).toBeLessThan(0.09);
    for (const p of konten().peti.isi) expect(Object.values(p.material).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  });
});

describe("duel 60 detik", () => {
  it("skor: 100 + bonus combo sampai batas; salah tidak mengurangi skor", () => {
    let s = duelBaru(0, "a");
    const tambah = [true, true, true, false, true].map((b) => { const r = catatDuel(s, b); s = r.state; return r.tambah; });
    expect(tambah).toEqual([100, 120, 140, 0, 100]);
    expect(s).toMatchObject({ skor: 460, benar: 4, salah: 1, combo: 1, comboMaks: 3 });
    for (let i = 0; i < 20; i++) s = catatDuel(s, true).state;
    expect(catatDuel(s, true).tambah).toBe(DUEL.poinBenar + DUEL.poinCombo * DUEL.comboMaks);
  });
  it("semua simpul duel punya templat dan terbaca cepat; state rusak ditolak", () => {
    for (const s of DUEL.simpul) expect(SEMUA_TEMPLAT.some((t) => t.simpul === s)).toBe(true);
    expect(simpulDuel(DUEL.simpul.length)).toBe(DUEL.simpul[0]);
    expect(bacaDuel({ versi: 1, jenis: "duel" })).toBeNull();
    expect(bacaDuel(null)).toBeNull();
    expect(duelHabis(duelBaru(0, "a"), 60_000)).toBe(false);
    expect(duelHabis(duelBaru(0, "a"), 60_000 + DUEL.toleransiMs + 1)).toBe(true);
  });
  it("jawaban beruntun menambah skor, soal berikut ikut dikirim, lewat 60 detik ditolak tanpa hadiah", async () => {
    const { g, inti, maju, ok, kunci } = siapkan();
    let soal: { soalId: string } = ok(await inti.duelMulai(SISWA));
    const skor: number[] = [];
    for (let i = 0; i < 3; i++) {
      maju(3000);
      const h = ok(await inti.jawab(SISWA, soal.soalId, { teks: await kunci(soal.soalId) }, 3));
      skor.push(h.duel!.skor);
      expect(h.sakti).toBe(i === 2);
      soal = h.berikut!;
    }
    expect(skor).toEqual([100, 220, 360]);
    expect((await g.ambilSoal(soal.soalId))!.simpul).toBe(DUEL.simpul[3]);
    maju(61_000);
    const xp = (await g.dompet(SISWA.id)).xp;
    expect(await inti.jawab(SISWA, soal.soalId, { teks: await kunci(soal.soalId) }, 3)).toEqual({ galat: "waktu-habis" });
    expect((await g.dompet(SISWA.id)).xp).toBe(xp);
    const k = ok(await inti.klasemen(SISWA));
    expect(k.duel).toEqual([{ peringkat: 1, nama: "Siswa S.", nilai: 360, saya: true }]);
  });
  it("duel baru menutup duel lama; skor terbaik yang dipakai; soal duel lama tidak berlaku lagi", async () => {
    const { inti, maju, ok, kunci } = siapkan();
    const a = ok(await inti.duelMulai(SISWA));
    maju(3000);
    const h = ok(await inti.jawab(SISWA, a.soalId, { teks: await kunci(a.soalId) }, 3));
    ok(await inti.duelMulai(SISWA));
    maju(3000);
    expect(await inti.jawab(SISWA, h.berikut!.soalId, { teks: "1" }, 3)).toEqual({ galat: "waktu-habis" });
    expect(ok(await inti.klasemen(SISWA)).duel[0].nilai).toBe(100);
  });
  it("putus sebelum sesi tersimpan → skor dipulihkan dari jawaban terakhir", async () => {
    const { g, maju, ok, kunci } = siapkan();
    let jam = AWAL, n = 100, putus = false;
    const inti = buatInti({ ...g, simpanSesi: async (...a) => { if (putus) { putus = false; throw new Error("putus"); } return g.simpanSesi(...a); } },
      { sekarang: () => jam, acak: () => 0.3, idBaru: () => `x-${++n}` });
    maju(0);
    const a = ok(await inti.duelMulai(SISWA));
    jam += 3000; putus = true;
    await expect(inti.jawab(SISWA, a.soalId, { teks: await kunci(a.soalId) }, 3)).rejects.toThrow("putus");
    const ulang = ok(await inti.jawab(SISWA, a.soalId, { teks: "apa saja" }, 3)); // HP mengirim ulang → hasil tersimpan
    expect(ulang.duel!.skor).toBe(100);
    jam += 3000;
    expect(ok(await inti.jawab(SISWA, ulang.berikut!.soalId, { teks: await kunci(ulang.berikut!.soalId) }, 3)).duel!.skor).toBe(220);
  });
  it("duel yang melewati tengah malam WIB tetap dihitung sampai selesai", async () => {
    const { inti, maju, ok, kunci } = siapkan(Date.parse("2026-12-23T16:59:40Z")); // 23.59.40 WIB
    const a = ok(await inti.duelMulai(SISWA));
    maju(10_000);
    const h1 = ok(await inti.jawab(SISWA, a.soalId, { teks: await kunci(a.soalId) }, 3));
    maju(15_000); // 00.00.05
    const h2 = ok(await inti.jawab(SISWA, h1.berikut!.soalId, { teks: await kunci(h1.berikut!.soalId) }, 3));
    maju(5_000);
    expect(ok(await inti.jawab(SISWA, h2.berikut!.soalId, { teks: await kunci(h2.berikut!.soalId) }, 3)).duel!.skor).toBe(360);
  });
});

describe("klasemen kelas", () => {
  it("minggu dimulai Senin 00.00 WIB", () => {
    expect(seninMinggu("2026-12-23")).toBe("2026-12-21");
    expect(seninMinggu("2026-12-21")).toBe("2026-12-21");
    expect(seninMinggu("2026-12-27")).toBe("2026-12-21");
    expect(awalHariWIB("2026-12-21")).toBe("2026-12-20T17:00:00.000Z");
  });
  it("nama pendek: tanpa nama lengkap", () => {
    expect(namaPendek("Siti Nur Aisyah")).toBe("Siti A.");
    expect(namaPendek("Budi")).toBe("Budi");
    expect(namaPendek("  ")).toBe("Pendekar");
  });
  it("hanya 5 teratas + saya + satu di atas saya; tanpa id siswa", () => {
    const nilai = Array.from({ length: 12 }, (_, i) => ({ siswaId: `s${i}`, nama: `Siswa Ke${i}`, xp: 120 - i * 10, duel: 0 }));
    const k = susunKlasemen(nilai, "s9", "xp");
    expect(k.map((x) => x.peringkat)).toEqual([1, 2, 3, 4, 5, 9, 10]);
    expect(k.find((x) => x.saya)?.peringkat).toBe(10);
    expect(JSON.stringify(k)).not.toContain("s9");
    expect(susunKlasemen(nilai, "s9", "duel")).toHaveLength(1); // nilai 0 orang lain tidak dipajang
  });
  it("XP minggu ini saja, hanya kelas sendiri", async () => {
    const { g, inti, maju, main, ok } = siapkan();
    g.catatSiswa({ siswaId: SISWA.id, nama: "Siswa Satu", kelasId: SISWA.kelasId });
    g.tambahTeman("kelas-1", { siswaId: "t1", nama: "Teman Contoh", xp: 5, duel: 40 });
    g.tambahTeman("kelas-2", { siswaId: "t2", nama: "Kelas Lain", xp: 999, duel: 999 });
    const h = await main(true);
    const k = ok(await inti.klasemen(SISWA));
    expect(k.minggu.map((x) => [x.nama, x.nilai])).toEqual([["Siswa S.", h.hadiah.xp], ["Teman C.", 5]]);
    maju(7 * 86_400_000);
    expect(ok(await inti.klasemen(SISWA)).minggu.find((x) => x.saya)!.nilai).toBe(0);
    expect(await inti.klasemen({ id: "guru", kelasId: "" })).toEqual({ galat: "bukan-siswa" });
  });
  it("gudangSupabase: anggota kelas → nama, skor duel terbaik, XP dijumlah", async () => {
    const tabel: Record<string, unknown> = {
      anggota: [{ siswa_id: "u1", profil: { nama: "A" } }, { siswa_id: "u2", profil: null }],
      sesi_diagnostik: [{ siswa_id: "u1", skor: 100 }, { siswa_id: "u1", skor: 220 }],
      soal_aktif: [{ siswa_id: "u1", xp: 10 }, { siswa_id: "u2", xp: null }, { siswa_id: "u1", xp: 15 }],
    };
    const log: [string, string, unknown[]][] = [];
    const klien = { from(nama: string) {
      const q: unknown = new Proxy({}, { get: (_t, m: string) => m === "then"
        ? (res: (v: unknown) => unknown) => Promise.resolve({ data: tabel[nama], error: null }).then(res)
        : (...a: unknown[]) => { log.push([nama, m, a]); return q; } });
      return q;
    } } as unknown as KlienDb;
    expect(await buatGudangSupabase(klien).klasemenKelas("k1", "2026-12-20T17:00:00.000Z", kunciDuel("2026-12-23"))).toEqual([
      { siswaId: "u1", nama: "A", xp: 25, duel: 220 }, { siswaId: "u2", nama: "", xp: 0, duel: 0 },
    ]);
    expect(log).toContainEqual(["anggota", "eq", ["kelas_id", "k1"]]);
    expect(log).toContainEqual(["soal_aktif", "gte", ["dibuat", "2026-12-20T17:00:00.000Z"]]);
    expect(log).toContainEqual(["sesi_diagnostik", "eq", ["jalur", "DUEL-2026-12-23"]]);
  });
});

describe("aksi buka-peti", () => {
  it("dibaca dari body tanpa isian lain", () => {
    expect(bacaAksi({ jenis: "buka-peti", isi: "emas" })).toEqual({ jenis: "buka-peti" });
  });
});
