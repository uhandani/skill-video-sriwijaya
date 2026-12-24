import { describe, expect, it } from "vitest";
import { SEMUA_TEMPLAT } from "../konten/templat";
import { keTeks } from "../src/pecahan";
import { buatSoal, type Jawaban, type Soal } from "../src/templat";
import { buatInti, type Galat, type HasilJawab } from "../server/inti";
import { gudangMemori } from "../server/gudangMemori";
import { kerajaanJalur } from "../server/kontenGame";
import { persamaanSoal } from "../server/latihan";
import { titahHari, type ProfilGame } from "../server/profilGame";

const SISWA = { id: "siswa-1", kelasId: "kelas-1" };
const LAIN = { id: "siswa-2", kelasId: "kelas-1" };
const AWAL = Date.parse("2026-11-29T03:00:00Z"); // 10.00 WIB

const teksJawaban = (j: Jawaban) => (j.jenis === "bilangan" ? keTeks(j.nilai) : j.teks);

function siapkan(acak = () => 0.123456) {
  const g = gudangMemori();
  let jam = AWAL;
  let n = 0;
  const inti = buatInti(g, { sekarang: () => jam, acak, idBaru: () => `id-${++n}` });
  const maju = (ms: number) => { jam += ms; };
  /** Soal lengkap (dengan kunci) dibangun ulang dari templatId + seed yang tersimpan di gudang. */
  const soalLengkap = async (soalId: string): Promise<Soal> => {
    const s = await g.ambilSoal(soalId);
    if (!s) throw new Error("soal tidak ada");
    return buatSoal(SEMUA_TEMPLAT.find((t) => t.id === s.templatId)!, s.seed);
  };
  const kunci = async (soalId: string) => teksJawaban((await soalLengkap(soalId)).kunci);
  const polaPertama = async (soalId: string) => {
    const s = await soalLengkap(soalId);
    return { teks: teksJawaban(s.pola[0].jawaban), id: s.pola[0].id };
  };
  const tingkatSoal = async (soalId: string) => {
    const id = (await soalLengkap(soalId)).templatId;
    return SEMUA_TEMPLAT.find((t) => t.id === id)!.tingkat;
  };
  return { g, inti, maju, kunci, polaPertama, soalLengkap, tingkatSoal };
}

function hasil(x: HasilJawab | Galat): HasilJawab {
  if ("galat" in x) throw new Error(`galat: ${x.galat}`);
  return x;
}
function soalOk<T>(x: T | Galat): T {
  if (x && typeof x === "object" && "galat" in x) throw new Error(`galat: ${(x as Galat).galat}`);
  return x as T;
}

describe("soalBaru", () => {
  it("mengembalikan teks tanpa kunci & pola", async () => {
    const { inti } = siapkan();
    const s = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    expect(Object.keys(s).sort()).toEqual(["simpul", "soalId", "teks"]);
    expect(s.simpul).toBe("J07-01");
    expect(s.teks.length).toBeGreaterThan(5);
    const json = JSON.stringify(s);
    expect(json).not.toContain("kunci");
    expect(json).not.toContain("pola");
  });

  it("simpul tak dikenal", async () => {
    const { inti } = siapkan();
    expect(await inti.soalBaru(SISWA, "J99-01", "latihan")).toEqual({ galat: "simpul-tak-dikenal" });
    // simpul ada di peta tapi belum punya templat
    expect(await inti.soalBaru(SISWA, "J01-01", "latihan")).toEqual({ galat: "simpul-tak-dikenal" });
  });

  it("bukan siswa (tanpa kelas)", async () => {
    const { inti } = siapkan();
    expect(await inti.soalBaru({ id: "guru-1", kelasId: "" }, "J07-01", "latihan")).toEqual({ galat: "bukan-siswa" });
  });
});

describe("jawab", () => {
  it("benar → hadiah sesuai aturan & dompet bertambah; hasil tanpa kunci", async () => {
    const { g, inti, maju, kunci, tingkatSoal } = siapkan();
    const s = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    const tingkat = await tingkatSoal(s.soalId);
    maju(5000);
    const h = hasil(await inti.jawab(SISWA, s.soalId, { teks: await kunci(s.soalId) }, 5));
    expect(h.status).toBe("benar");
    expect(h.hadiah).toEqual({ xp: 10 * tingkat, bintang: 1, material: { bata: 2 + tingkat } });
    expect(h.dompet).toMatchObject({ xp: 10 * tingkat, bintang: 1, bata: 2 + tingkat, apiObor: 1, terakhirBelajar: "2026-11-29" });
    expect(await g.dompet(SISWA.id)).toEqual(h.dompet);
    expect(h).toMatchObject({ polaId: null, umpan: null, jatuhDi: null, lancar: false, remedi: false, berikut: null, ringkasan: null });
    const json = JSON.stringify(h);
    expect(json).not.toContain("kunci");
    expect(json).not.toContain('"pola"');
  });

  it("kirim ulang soalId sama → hasil identik, dompet tidak bertambah lagi", async () => {
    const { g, inti, maju, kunci } = siapkan();
    const s = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    maju(5000);
    const k = await kunci(s.soalId);
    const h1 = hasil(await inti.jawab(SISWA, s.soalId, { teks: k }, 5));
    const dompet1 = await g.dompet(SISWA.id);
    maju(500); // meski < 2 detik, kirim ulang tetap dapat hasil tersimpan
    const h2 = hasil(await inti.jawab(SISWA, s.soalId, { teks: "jawaban lain" }, 5));
    expect(h2).toEqual(h1);
    expect(await g.dompet(SISWA.id)).toEqual(dompet1);
  });

  it("soal siswa lain → bukan-milikmu; soal tak ada → tidak-ada", async () => {
    const { inti, maju } = siapkan();
    const s = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    maju(5000);
    expect(await inti.jawab(LAIN, s.soalId, { teks: "1" }, 5)).toEqual({ galat: "bukan-milikmu" });
    expect(await inti.jawab(SISWA, "tidak-ada-id", { teks: "1" }, 5)).toEqual({ galat: "tidak-ada" });
  });

  it("> 30 menit → kedaluwarsa", async () => {
    const { inti, maju, kunci } = siapkan();
    const s = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    maju(30 * 60_000 + 1);
    expect(await inti.jawab(SISWA, s.soalId, { teks: await kunci(s.soalId) }, 5)).toEqual({ galat: "kedaluwarsa" });
  });

  it("jawaban < 2 detik setelah jawaban sebelumnya → terlalu-cepat", async () => {
    const { inti, maju, kunci } = siapkan();
    const a = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    const b = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    maju(5000);
    hasil(await inti.jawab(SISWA, a.soalId, { teks: await kunci(a.soalId) }, 5));
    maju(1999);
    expect(await inti.jawab(SISWA, b.soalId, { teks: await kunci(b.soalId) }, 5)).toEqual({ galat: "terlalu-cepat" });
    maju(1);
    expect(hasil(await inti.jawab(SISWA, b.soalId, { teks: await kunci(b.soalId) }, 5)).status).toBe("benar");
  });

  it("pola salah → umpan; lalu benar di simpul sama → bonus belajar dari salah (+5 XP)", async () => {
    const { inti, maju, kunci, polaPertama, tingkatSoal } = siapkan();
    const a = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    maju(5000);
    const p = await polaPertama(a.soalId);
    const h1 = hasil(await inti.jawab(SISWA, a.soalId, { teks: p.teks }, 5));
    expect(h1).toMatchObject({ status: "pola", polaId: p.id, hadiah: { xp: 0, bintang: 0, material: {} } });
    expect(h1.umpan?.sebut.length).toBeGreaterThan(0);
    expect(JSON.stringify(h1)).not.toContain("kunci");

    const b = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    const tingkat = await tingkatSoal(b.soalId);
    maju(5000);
    const h2 = hasil(await inti.jawab(SISWA, b.soalId, { teks: await kunci(b.soalId) }, 5));
    expect(h2.hadiah.xp).toBe(10 * tingkat + 5);

    // benar lagi (sebelumnya benar) → tanpa bonus
    const c = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    maju(5000);
    expect(hasil(await inti.jawab(SISWA, c.soalId, { teks: await kunci(c.soalId) }, 5)).hadiah.xp).toBe(10 * tingkat);
  });

  it("tak terbaca di latihan → soal tetap terbuka (boleh diperbaiki), tanpa hadiah", async () => {
    const { g, inti, maju, kunci } = siapkan();
    const s = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    maju(5000);
    const h = hasil(await inti.jawab(SISWA, s.soalId, { teks: "@@" }, 5));
    expect(h.status).toBe("tak-terbaca");
    expect((await g.ambilSoal(s.soalId))!.hasil).toBeNull();
    maju(3000);
    expect(hasil(await inti.jawab(SISWA, s.soalId, { teks: await kunci(s.soalId) }, 8)).status).toBe("benar");
  });

  it("10 benar cepat → lancar & status kuasai direkam; bonus lancar hanya sekali", async () => {
    const { g, inti, maju, kunci, tingkatSoal } = siapkan();
    let terakhir: HasilJawab | null = null;
    let tingkat = 0;
    for (let i = 0; i < 10; i++) {
      const s = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
      tingkat = await tingkatSoal(s.soalId);
      maju(3000);
      terakhir = hasil(await inti.jawab(SISWA, s.soalId, { teks: await kunci(s.soalId) }, 5));
      if (i < 9) expect(terakhir.lancar).toBe(false);
    }
    expect(terakhir!.lancar).toBe(true);
    expect(terakhir!).toMatchObject({ combo: 10, sakti: true });
    expect(terakhir!.hadiah.xp).toBe(10 * tingkat * 2 + 50); // Mode Sakti hanya menggandakan XP dasar soal
    expect(terakhir!.hadiah.material.bata).toBe(2 + tingkat + 20);
    expect(g.statusSiswa(SISWA.id)).toEqual({ "J07-01": { status: "kuasai", sumber: "latihan" } });

    const s = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    maju(3000);
    const h11 = hasil(await inti.jawab(SISWA, s.soalId, { teks: await kunci(s.soalId) }, 5));
    expect(h11.lancar).toBe(true);
    expect(h11.hadiah.xp).toBe(10 * tingkat * 2); // tanpa +50 lagi
  });

  it("2 pola sama dalam 5 jawaban → remedi", async () => {
    const { inti, maju, polaPertama } = siapkan(() => 0.5); // acak tetap → templat sama
    const a = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    maju(3000);
    const h1 = hasil(await inti.jawab(SISWA, a.soalId, { teks: (await polaPertama(a.soalId)).teks }, 5));
    expect(h1.remedi).toBe(false);
    const b = soalOk(await inti.soalBaru(SISWA, "J07-01", "latihan"));
    maju(3000);
    const h2 = hasil(await inti.jawab(SISWA, b.soalId, { teks: (await polaPertama(b.soalId)).teks }, 5));
    expect(h2.polaId).toBe(h1.polaId);
    expect(h2.remedi).toBe(true);
  });

  it("gabungan 20 langkah × 500 karakter dipotong ke 500 (batas kolom teks_jawaban)", async () => {
    const { g, inti, maju } = siapkan();
    const s = soalOk(await inti.soalBaru(SISWA, "J12-02", "langkah"));
    maju(5000);
    hasil(await inti.jawab(SISWA, s.soalId, { langkah: Array(20).fill("x = 1".padEnd(500, "1")) }, 5));
    const [baris] = g.jawabanSiswa(SISWA.id);
    expect(baris.mode).toBe("langkah");
    expect(baris.teksJawaban.length).toBeLessThanOrEqual(500);
  });

  it("mode langkah dinilai per langkah (cekLangkah)", async () => {
    const { g, inti, maju, kunci, soalLengkap } = siapkan();
    const s = soalOk(await inti.soalBaru(SISWA, "J12-02", "langkah"));
    expect(persamaanSoal(s.teks)).not.toBeNull();
    maju(3000);
    const salah = Number(await kunci(s.soalId)) + 1000;
    const h1 = hasil(await inti.jawab(SISWA, s.soalId, { langkah: [`x = ${salah}`] }, 9));
    expect(h1.status).not.toBe("benar");
    expect(h1.jatuhDi).toBe(0);

    const t = soalOk(await inti.soalBaru(SISWA, "J12-02", "langkah"));
    maju(3000);
    const h2 = hasil(await inti.jawab(SISWA, t.soalId, { langkah: [`x = ${await kunci(t.soalId)}`] }, 9));
    expect(h2).toMatchObject({ status: "benar", jatuhDi: null });
    expect((await g.ambilSoal(t.soalId))!.mode).toBe("langkah");
    expect(g.jawabanSiswa(SISWA.id).map((b) => b.mode)).toEqual(["langkah", "langkah"]);
    expect((await soalLengkap(t.soalId)).simpul).toBe("J12-02");
  });
});

describe("diagnostik", () => {
  it("mulai → jawab berantai sampai selesai; ringkasan & status direkam sumber diagnostik", async () => {
    const { g, inti, maju, kunci } = siapkan();
    let s = soalOk(await inti.diagnostikMulai(SISWA, "J07"));
    expect(s.nomor).toBe(1);
    expect(JSON.stringify(s)).not.toContain("kunci");
    let h: HasilJawab | null = null;
    for (let i = 0; i < 30; i++) {
      maju(3000);
      h = hasil(await inti.jawab(SISWA, s.soalId, { teks: await kunci(s.soalId) }, 5));
      if (!h.berikut) break;
      expect(h.ringkasan).toBeNull();
      s = { ...h.berikut, nomor: s.nomor + 1 };
    }
    expect(h!.berikut).toBeNull();
    expect(h!.ringkasan).not.toBeNull();
    expect(Object.values(h!.ringkasan!).every((x) => x === "kuasai")).toBe(true);
    expect(Object.keys(h!.ringkasan!).length).toBe(7);
    const st = g.statusSiswa(SISWA.id);
    expect(Object.keys(st).length).toBe(7);
    expect(Object.values(st).every((x) => x.sumber === "diagnostik" && x.status === "kuasai")).toBe(true);
    expect(await g.sesi(SISWA.id, "J07")).toBeNull(); // sesi selesai
    // mulai lagi setelah selesai → sesi baru dari nomor 1
    expect(soalOk(await inti.diagnostikMulai(SISWA, "J07")).nomor).toBe(1);
  });

  it("mulai lagi di tengah → lanjut sesi yang sama (nomor bertambah)", async () => {
    const { g, inti, maju, kunci } = siapkan();
    const s1 = soalOk(await inti.diagnostikMulai(SISWA, "J07"));
    const sesi1 = await g.sesi(SISWA.id, "J07");
    // dibuka lagi sebelum menjawab → soal yang sama
    expect(soalOk(await inti.diagnostikMulai(SISWA, "J07"))).toEqual(s1);
    maju(3000);
    const h = hasil(await inti.jawab(SISWA, s1.soalId, { teks: await kunci(s1.soalId) }, 5));
    const s2 = soalOk(await inti.diagnostikMulai(SISWA, "J07"));
    expect(s2.nomor).toBe(2);
    expect(s2.soalId).toBe(h.berikut!.soalId);
    expect((await g.ambilSoal(s2.soalId))!.sesiId).toBe(sesi1!.id);
    expect((await g.sesi(SISWA.id, "J07"))!.id).toBe(sesi1!.id);
  });

  it("soal diagnostik kedaluwarsa saat dibuka lagi → soal baru, nomor sama", async () => {
    const { inti, maju } = siapkan();
    const s1 = soalOk(await inti.diagnostikMulai(SISWA, "J07"));
    maju(31 * 60_000);
    const s2 = soalOk(await inti.diagnostikMulai(SISWA, "J07"));
    expect(s2.nomor).toBe(1);
    expect(s2.soalId).not.toBe(s1.soalId);
    expect(s2.simpul).toBe(s1.simpul);
  });

  it("putus setelah jawaban direkam tetapi sebelum sesi disimpan → dibuka lagi tetap lanjut", async () => {
    const g = gudangMemori();
    let jam = AWAL, n = 0, putus = false;
    const rapuh = { ...g, simpanSesi: async (...a: Parameters<typeof g.simpanSesi>) => {
      if (putus) { putus = false; throw new Error("sinyal putus"); }
      return g.simpanSesi(...a);
    } };
    const inti = buatInti(rapuh, { sekarang: () => jam, acak: () => 0.3, idBaru: () => `id-${++n}` });
    const s1 = soalOk(await inti.diagnostikMulai(SISWA, "J07"));
    const s = (await g.ambilSoal(s1.soalId))!;
    const k = buatSoal(SEMUA_TEMPLAT.find((t) => t.id === s.templatId)!, s.seed).kunci;
    jam += 3000;
    putus = true;
    await expect(inti.jawab(SISWA, s1.soalId, { teks: teksJawaban(k) }, 5)).rejects.toThrow("sinyal putus");
    // kirim ulang → hasil tersimpan
    const h = hasil(await inti.jawab(SISWA, s1.soalId, { teks: "apa saja" }, 5));
    expect(h.status).toBe("benar");
    const s2 = soalOk(await inti.diagnostikMulai(SISWA, "J07"));
    expect(s2).toMatchObject({ soalId: h.berikut!.soalId, nomor: 2 });
  });

  it("putus setelah rekam (simpanSesi gagal) → kirim ulang lalu jawab berikut.soalId tetap diterima", async () => {
    const g = gudangMemori();
    let jam = AWAL, n = 0, putus = false;
    const rapuh = { ...g, simpanSesi: async (...a: Parameters<typeof g.simpanSesi>) => {
      if (putus) { putus = false; throw new Error("sinyal putus"); }
      return g.simpanSesi(...a);
    } };
    const inti = buatInti(rapuh, { sekarang: () => jam, acak: () => 0.3, idBaru: () => `id-${++n}` });
    const kunciDari = async (id: string) => {
      const s = (await g.ambilSoal(id))!;
      return teksJawaban(buatSoal(SEMUA_TEMPLAT.find((t) => t.id === s.templatId)!, s.seed).kunci);
    };
    const s1 = soalOk(await inti.diagnostikMulai(SISWA, "J07"));
    jam += 3000;
    putus = true;
    await expect(inti.jawab(SISWA, s1.soalId, { teks: await kunciDari(s1.soalId) }, 5)).rejects.toThrow("sinyal putus");
    const h1 = hasil(await inti.jawab(SISWA, s1.soalId, { teks: "apa saja" }, 5)); // kirim ulang
    expect(h1.berikut).not.toBeNull();
    jam += 3000;
    const h2 = hasil(await inti.jawab(SISWA, h1.berikut!.soalId, { teks: await kunciDari(h1.berikut!.soalId) }, 5));
    expect(h2.status).toBe("benar");
    // sesi maju dua langkah: dibuka lagi → soal berikut dari h2, nomor 3
    const s3 = soalOk(await inti.diagnostikMulai(SISWA, "J07"));
    expect(s3).toMatchObject({ soalId: h2.berikut!.soalId, nomor: 3 });
  });

  it("jalur tak dikenal / tanpa templat", async () => {
    const { inti } = siapkan();
    expect(await inti.diagnostikMulai(SISWA, "J99")).toEqual({ galat: "simpul-tak-dikenal" });
    expect(await inti.diagnostikMulai(SISWA, "J01")).toEqual({ galat: "simpul-tak-dikenal" });
  });
});

describe("keping & aksi game", () => {
  const HARI = "2026-11-29"; // tanggal WIB dari AWAL

  /** Jawab benar satu soal latihan di simpul itu (maju 3 detik dulu supaya tidak terlalu-cepat). */
  async function jawabBenar(t: ReturnType<typeof siapkan>, simpul: string) {
    const s = soalOk(await t.inti.soalBaru(SISWA, simpul, "latihan"));
    t.maju(3000);
    return hasil(await t.inti.jawab(SISWA, s.soalId, { teks: await t.kunci(s.soalId) }, 3));
  }
  /** Jawab benar J07-07 (bata) & J12-07 (kayu) bergantian sampai cukup untuk lumbung (bata 20, kayu 15). */
  async function kumpulkanLumbung(t: ReturnType<typeof siapkan>) {
    for (let i = 0; i < 40; i++) {
      const d = await t.g.dompet(SISWA.id);
      if (d.bata >= 20 && d.kayu >= 15) return d;
      await jawabBenar(t, d.bata < 20 ? "J07-07" : "J12-07");
    }
    throw new Error("material tidak terkumpul");
  }
  function profilOk(x: { profil: ProfilGame } | { galat: string }): { profil: ProfilGame } {
    if ("galat" in x) throw new Error(`galat: ${x.galat}`);
    return x;
  }

  it("jawab benar T-J07-07-A (tingkat 4) → kepingKerajaan sriwijaya; tingkat < 4 → null", async () => {
    const t = siapkan();
    await t.g.simpanSoal({ id: "soal-a", siswaId: SISWA.id, templatId: "T-J07-07-A", seed: 7, simpul: "J07-07", mode: "latihan", sesiId: null, dibuat: AWAL, hasil: null });
    t.maju(3000);
    const h = hasil(await t.inti.jawab(SISWA, "soal-a", { teks: await t.kunci("soal-a") }, 3));
    expect(h.status).toBe("benar");
    expect(h.kepingKerajaan).toBe("sriwijaya");

    const ringan = await jawabBenar(t, "J07-01"); // J07-01 tingkat 1–2
    expect(ringan.kepingKerajaan).toBeNull();
    const salah = soalOk(await t.inti.soalBaru(SISWA, "J07-07", "latihan"));
    t.maju(3000);
    expect(hasil(await t.inti.jawab(SISWA, salah.soalId, { teks: "999999" }, 3)).kepingKerajaan).toBeNull();
  });

  it("keping kerajaan sudah penuh → jawaban benar berikutnya kepingKerajaan null", async () => {
    const t = siapkan();
    const perlu = kerajaanJalur("J07")!.peninggalan.reduce((n, p) => n + p.keping, 0);
    const jawabA = async (i: number) => {
      const id = `soal-penuh-${i}`;
      await t.g.simpanSoal({ id, siswaId: SISWA.id, templatId: "T-J07-07-A", seed: i + 1, simpul: "J07-07", mode: "latihan", sesiId: null, dibuat: AWAL, hasil: null });
      t.maju(3000);
      return hasil(await t.inti.jawab(SISWA, id, { teks: await t.kunci(id) }, 3));
    };
    for (let i = 0; i < perlu - 1; i++) expect((await jawabA(i)).kepingKerajaan).toBe("sriwijaya");
    expect((await jawabA(perlu - 1)).kepingKerajaan).toBe("sriwijaya"); // keping terakhir yang dibutuhkan
    const lebih = await jawabA(perlu);
    expect(lebih.status).toBe("benar");
    expect(lebih.kepingKerajaan).toBeNull();
    const p = await t.inti.profil(SISWA);
    expect(p.peninggalan.filter((x) => x.kerajaan === "sriwijaya").every((x) => x.utuh)).toBe(true);
  });

  it("profil memuat keping dari jawaban benar", async () => {
    const t = siapkan();
    await jawabBenar(t, "J07-07");
    const p = await t.inti.profil(SISWA);
    expect(p.peninggalan.filter((x) => x.kerajaan === "sriwijaya").reduce((n, x) => n + x.keping, 0)).toBe(1);
    expect(p.dompet).toEqual(await t.g.dompet(SISWA.id));
  });

  it("jawab benar sampai bata cukup → aksi bangun → profil memuat bangunan, dompet berkurang", async () => {
    const t = siapkan();
    const d = await kumpulkanLumbung(t);
    const r = profilOk(await t.inti.aksi(SISWA, { jenis: "bangun", bangunan: "lumbung", petak: 4 }));
    expect(r.profil.bangunan).toEqual([{ id: "lumbung", level: 1, petak: 4 }]);
    expect(r.profil.dompet).toMatchObject({ bata: d.bata - 20, kayu: d.kayu - 15, xp: d.xp });
    expect(await t.g.dompet(SISWA.id)).toEqual(r.profil.dompet);
    // ketuk ganda → sudah-dibangun, dompet tetap
    expect(await t.inti.aksi(SISWA, { jenis: "bangun", bangunan: "lumbung", petak: 4 })).toEqual({ galat: "sudah-dibangun" });
    expect(await t.g.dompet(SISWA.id)).toEqual(r.profil.dompet);
  });

  it("material kurang → material-kurang, dompet tidak berubah; body salah → aksi-tidak-sah; bukan siswa", async () => {
    const t = siapkan();
    await jawabBenar(t, "J07-07");
    const sebelum = await t.g.dompet(SISWA.id);
    expect(await t.inti.aksi(SISWA, { jenis: "bangun", bangunan: "lumbung", petak: 0 })).toEqual({ galat: "material-kurang" });
    expect(await t.g.dompet(SISWA.id)).toEqual(sebelum);
    expect(await t.inti.aksi(SISWA, { jenis: "x" })).toEqual({ galat: "aksi-tidak-sah" });
    expect(await t.inti.aksi({ id: "guru-1", kelasId: "" }, { jenis: "naikkan", bangunan: "lumbung" })).toEqual({ galat: "bukan-siswa" });
  });

  it("klaim titah dua kali beruntun → kedua sudah, XP bertambah sekali", async () => {
    const t = siapkan();
    const [titah] = titahHari(SISWA.id, HARI);
    for (let i = 0; i < titah.target; i++) await jawabBenar(t, "J07-01");
    const xp = (await t.g.dompet(SISWA.id)).xp;
    const r = profilOk(await t.inti.aksi(SISWA, { jenis: "klaim-titah", titah: titah.id }));
    expect(r.profil.titah.find((x) => x.id === titah.id)).toMatchObject({ selesai: true, diklaim: true });
    expect(await t.inti.aksi(SISWA, { jenis: "klaim-titah", titah: titah.id })).toEqual({ galat: "sudah" });
    expect((await t.g.dompet(SISWA.id)).xp).toBe(xp + (titah.hadiah.xp ?? 0));
  });

  it("klaim titah serentak (Promise.all) → satu ok, satu sudah; hadiah sekali", async () => {
    const t = siapkan();
    const [titah] = titahHari(SISWA.id, HARI);
    for (let i = 0; i < titah.target; i++) await jawabBenar(t, "J07-01");
    const xp = (await t.g.dompet(SISWA.id)).xp;
    const hasilnya = await Promise.all([1, 2].map(() => t.inti.aksi(SISWA, { jenis: "klaim-titah", titah: titah.id })));
    expect(hasilnya.filter((x) => "profil" in x)).toHaveLength(1);
    expect(hasilnya.filter((x) => "galat" in x)).toEqual([{ galat: "sudah" }]);
    expect((await t.g.dompet(SISWA.id)).xp).toBe(xp + (titah.hadiah.xp ?? 0));
  });

  it("dua aksi bangun serentak, material cukup untuk satu → satu ok, satu galat; dompet tidak negatif", async () => {
    const t = siapkan();
    await kumpulkanLumbung(t);
    const d = await t.g.dompet(SISWA.id);
    expect(d.bata < 40 || d.kayu < 30).toBe(true); // memang hanya cukup untuk satu
    const hasilnya = await Promise.all([
      t.inti.aksi(SISWA, { jenis: "bangun", bangunan: "lumbung", petak: 0 }),
      t.inti.aksi(SISWA, { jenis: "bangun", bangunan: "lumbung", petak: 1 }),
    ]);
    expect(hasilnya.filter((x) => "profil" in x)).toHaveLength(1);
    const g = hasilnya.find((x) => "galat" in x) as { galat: string };
    expect(["material-kurang", "sudah-dibangun"]).toContain(g.galat);
    const akhir = await t.g.dompet(SISWA.id);
    expect(akhir).toMatchObject({ bata: d.bata - 20, kayu: d.kayu - 15 });
    expect(Object.values(akhir).every((v) => typeof v !== "number" || v >= 0)).toBe(true);
    expect((await t.inti.profil(SISWA)).bangunan).toHaveLength(1);
  });

  it("dua bangunan berbeda serentak di petak sama → satu petak-terisi", async () => {
    const t = siapkan();
    for (let i = 0; i < 40 && ((await t.g.dompet(SISWA.id)).bata < 50 || (await t.g.dompet(SISWA.id)).kayu < 45); i++)
      await jawabBenar(t, (await t.g.dompet(SISWA.id)).bata < 50 ? "J07-07" : "J12-07");
    const hasilnya = await Promise.all([
      t.inti.aksi(SISWA, { jenis: "bangun", bangunan: "lumbung", petak: 2 }),
      t.inti.aksi(SISWA, { jenis: "bangun", bangunan: "pendopo", petak: 2 }),
    ]);
    expect(hasilnya.filter((x) => "profil" in x)).toHaveLength(1);
    expect(hasilnya.find((x) => "galat" in x)).toEqual({ galat: "petak-terisi" });
  });

  it("pakai bingkai terbuka → avatar tersimpan", async () => {
    const t = siapkan();
    const r = profilOk(await t.inti.aksi(SISWA, { jenis: "pakai", bingkai: "bingkai-kayu" }));
    expect(r.profil.avatar).toEqual({ pakaian: null, bingkai: "bingkai-kayu" });
    expect(await t.inti.aksi(SISWA, { jenis: "pakai", pakaian: "kebaya-kartini" })).toEqual({ galat: "terkunci" });
  });
});
