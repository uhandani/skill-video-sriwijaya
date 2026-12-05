import { describe, expect, it } from "vitest";
import { buatKodeKelas, dataMemori } from "../src/data/memori";
import { gudangMemori } from "../../server/gudangMemori";
import { dompetKosong } from "../../server/gudang";
import type { HasilJawab } from "../../server/inti";

const guru = { id: "g1", nama: "Pak Uhan", email: "guru@sekolah.id" };
const siswa = { id: "s1", nama: "Rina", email: "rina@siswa.id" };

async function siapkan() {
  const g = gudangMemori();
  const d = dataMemori({ guruDiizinkan: ["guru@sekolah.id"] }, g);
  d._masukSebagai(guru);
  const k = await d.buatKelas("XI IPA 2");
  d._masukSebagai(siswa);
  return { d, k, g };
}

/** Meniru server: soal aktif lalu rekam atomik (baris jawaban + status). */
async function rekam(g: ReturnType<typeof gudangMemori>, soalId: string, kelasId: string, status: { simpul: string; status: "kuasai" | "bolong" | "rapuh"; sumber: "latihan" | "diagnostik" }[] = []) {
  if (!(await g.ambilSoal(soalId))) await g.simpanSoal({ id: soalId, siswaId: "s1", templatId: "T-J07-01-A", seed: 1, simpul: "J07-01", mode: "latihan", sesiId: null, dibuat: Date.now(), hasil: null });
  return g.rekam({
    soalId, siswaId: "s1", kelasId, hasil: {} as HasilJawab, dompetBaru: dompetKosong(), status,
    baris: { siswaId: "s1", kelasId, mode: "latihan", simpul: "J07-01", templatId: "T-J07-01-A", seed: 1, teksJawaban: "1/2", status: "benar", polaId: null, detik: 5, dibuat: new Date().toISOString() },
  });
}

describe("dataMemori", () => {
  it("peran dari daftar guru", async () => {
    const { d } = await siapkan();
    expect((await d.pengguna())!.peran).toBe("siswa");
    d._masukSebagai(guru);
    expect((await d.pengguna())!.peran).toBe("guru");
  });
  it("gabung kelas: benar, tidak ada, sudah punya kelas", async () => {
    const { d, k } = await siapkan();
    expect(await d.gabungKelas("ZZZZZZZ")).toEqual({ ok: false, alasan: "tidak-ada" });
    const r = await d.gabungKelas(k.kode.toLowerCase());
    expect(r.ok).toBe(true);
    expect((await d.kelasSaya())!.id).toBe(k.id);
    expect(await d.gabungKelas(k.kode)).toEqual({ ok: false, alasan: "sudah-punya-kelas" });
  });
  it("kelas nonaktif", async () => {
    const { d, k } = await siapkan();
    d._masukSebagai(guru);
    await d.aturAktif(k.id, false);
    d._masukSebagai(siswa);
    expect(await d.gabungKelas(k.kode)).toEqual({ ok: false, alasan: "nonaktif" });
  });
  it("siswa tidak bisa membuat kelas", async () => {
    const { d } = await siapkan();
    await expect(d.buatKelas("X")).rejects.toThrow();
  });
  it("jawaban rekaman server terbaca siswa & guru kelasnya (soal sama tidak dobel)", async () => {
    const { d, k, g } = await siapkan();
    await d.gabungKelas(k.kode);
    expect(await rekam(g, "a", k.id)).toBe("ok");
    expect(await rekam(g, "a", k.id)).toBe("sudah-dijawab");
    expect(await d.riwayatSaya()).toHaveLength(1);
    d._masukSebagai(guru);
    expect(await d.jawabanKelas(k.id)).toHaveLength(1);
    expect((await d.siswaKelas(k.id)).map((s) => s.nama)).toEqual(["Rina"]);
  });
  it("status simpul", async () => {
    const { d, k, g } = await siapkan();
    await d.gabungKelas(k.kode);
    await rekam(g, "a", k.id, [{ simpul: "J07-01", status: "bolong", sumber: "diagnostik" }]);
    await rekam(g, "b", k.id, [{ simpul: "J07-01", status: "kuasai", sumber: "latihan" }]);
    expect(await d.statusSaya()).toEqual({ "J07-01": "kuasai" });
    d._masukSebagai(guru);
    expect(await d.statusKelas(k.id)).toEqual([{ siswaId: "s1", simpul: "J07-01", status: "kuasai" }]);
  });
});

it("buatKodeKelas: 7 karakter tanpa O0I1", () => {
  for (let i = 0; i < 1000; i++) expect(buatKodeKelas()).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{7}$/);
});
