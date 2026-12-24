// Layanan mode demo (/?demo=1): logika server yang sama (buatInti) berjalan di browser atas gudangMemori.
// Dimuat hanya lewat import() dinamis supaya templat & kunci tidak masuk chunk utama produksi.
import { buatInti, type Galat } from "../../../server/inti";
import type { GalatAksi } from "../../../server/aksi";
import type { Material } from "../../../server/hadiah";
import type { GudangMemori } from "../../../server/gudangMemori";
import { contohPolaSoal, kunciSoal } from "../penilai";
import { GalatLayanan } from "../sinyal";
import type { LayananDemo } from "./layanan";

export function layananDemo(gudang: GudangMemori, siapa: () => Promise<{ id: string; kelasId: string } | null>): LayananDemo {
  // Demo tanpa batas jeda 2 detik antarjawaban (E2E & coba-coba menjawab cepat); aturan lain sama dengan server.
  const inti = buatInti({ ...gudang, jawabanTerakhir: async () => null });
  let terakhir: string | null = null;

  async function siswa() {
    const s = await siapa();
    if (!s) throw new GalatLayanan(401, "belum-masuk");
    terakhir = s.id;
    return s;
  }
  // Galat inti / aksi → 400 {galat} seperti server.
  function hasil<T extends object>(x: T): Exclude<T, { galat: string }> {
    if ("galat" in x) throw new GalatLayanan(400, (x as Galat | { galat: GalatAksi }).galat);
    return x as Exclude<T, { galat: string }>;
  }

  const l: LayananDemo = {
    async soalBaru(simpul, mode) { return hasil(await inti.soalBaru(await siswa(), simpul, mode)); },
    async jawab(soalId, isi, detik) { return hasil(await inti.jawab(await siswa(), soalId, isi, detik)); },
    async diagnostikMulai(jalur) { return hasil(await inti.diagnostikMulai(await siswa(), jalur)); },
    async duelMulai() { return hasil(await inti.duelMulai(await siswa())); },
    async klasemen() { return hasil(await inti.klasemen(await siswa())); },
    async dompet() { return gudang.dompet((await siswa()).id); },
    async profil() { return inti.profil(await siswa()); },
    async aksi(a) { return hasil(await inti.aksi(await siswa(), a)).profil; },
    async contohPola(soalId) {
      const s = await gudang.ambilSoal(soalId);
      return s ? contohPolaSoal(s.templatId, s.seed) : null;
    },
    async kunci(soalId) {
      const s = await gudang.ambilSoal(soalId);
      return s ? kunciSoal(s.templatId, s.seed) : null;
    },
    jumlahJawaban() { return terakhir ? gudang.jawabanSiswa(terakhir).length : 0; },
    async beriMaterial(isi) {
      const { id } = await siswa();
      const d = await gudang.dompet(id);
      const tambah = Object.fromEntries((Object.entries(isi) as [Material, number][]).map(([m, n]) => [m, d[m] + n]));
      gudang.isiDompet(id, tambah);
    },
  };
  // Kait uji E2E demo — hanya di chunk demo ini, tidak di chunk utama produksi.
  (globalThis as { __udcationDemo?: unknown }).__udcationDemo = {
    jumlahJawaban: () => l.jumlahJawaban(), kunci: (id: string) => l.kunci(id),
    beriMaterial: (isi: Partial<Record<Material, number>>) => l.beriMaterial(isi),
  };
  return l;
}
