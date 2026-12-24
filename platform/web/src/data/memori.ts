import { buatKodeKelas } from "./kode";
import { gudangMemori, type GudangMemori } from "../../../server/gudangMemori";
import type { BarisJawaban, Data, Kelas, Pengguna } from "./tipe";

export { buatKodeKelas };

type KelasM = Kelas & { guruId: string };

/** Teman sekelas CONTOH untuk klasemen mode demo (bukan orang sungguhan; layar memberi label "contoh"). */
export const TEMAN_CONTOH = [
  { siswaId: "contoh-1", nama: "Ayu Contoh", xp: 420, duel: 1180 },
  { siswaId: "contoh-2", nama: "Bima Contoh", xp: 260, duel: 860 },
  { siswaId: "contoh-3", nama: "Citra Contoh", xp: 150, duel: 540 },
  { siswaId: "contoh-4", nama: "Dimas Contoh", xp: 70, duel: 320 },
  { siswaId: "contoh-5", nama: "Eka Contoh", xp: 25, duel: 100 },
];

/**
 * Data di memori: untuk tes & mode demo (?demo=1). Aturan akses meniru RLS Supabase.
 * Jawaban & status dibaca dari `gudang` (gudangMemori yang ditulis server palsu layananDemo).
 */
export function dataMemori(
  awal: { pengguna?: Pengguna; guruDiizinkan?: string[]; temanContoh?: boolean; kelasAwal?: { nama: string; kode: string; guruId: string }[] } = {},
  gudang: GudangMemori = gudangMemori(),
) {
  const guru = new Set((awal.guruDiizinkan ?? []).map((e) => e.toLowerCase()));
  const profil = new Map<string, Pengguna>();
  const kelas: KelasM[] = (awal.kelasAwal ?? []).map((k, i) => ({ id: `k-awal-${i + 1}`, aktif: true, ...k }));
  const anggota = new Map<string, string>(); // siswaId → kelasId
  let kini: Pengguna | null = null;
  if (awal.temanContoh) for (const k of kelas) for (const t of TEMAN_CONTOH) gudang.tambahTeman(k.id, t);

  const masuk = (p: Omit<Pengguna, "peran">) => {
    const peran = guru.has(p.email.toLowerCase()) ? "guru" : "siswa";
    kini = { ...p, peran };
    profil.set(p.id, kini);
  };
  if (awal.pengguna) masuk(awal.pengguna);

  const saya = () => { if (!kini) throw new Error("belum masuk"); return kini; };
  const milikGuru = (kelasId: string) => {
    const k = kelas.find((x) => x.id === kelasId);
    if (!k || k.guruId !== saya().id) throw new Error("bukan kelas Anda");
    return k;
  };
  const tanpaGuru = ({ guruId: _, ...k }: KelasM): Kelas => k;
  const siswaDi = (kelasId: string) => [...anggota].filter(([, k]) => k === kelasId).map(([s]) => s);
  const jawabanDari = (siswaId: string): BarisJawaban[] => gudang.jawabanSiswa(siswaId);

  const d: Data & { _masukSebagai(p: Omit<Pengguna, "peran">): void } = {
    _masukSebagai: masuk,
    async pengguna() { return kini; },
    async masukGoogle() { masuk({ id: "demo-siswa", nama: "Siswa Demo", email: "demo@udcation.id" }); },
    async keluar() { kini = null; },
    async kelasSaya() {
      const id = anggota.get(saya().id);
      const k = kelas.find((x) => x.id === id);
      return k ? tanpaGuru(k) : null;
    },
    async gabungKelas(kode) {
      const k = kelas.find((x) => x.kode === kode.trim().toUpperCase());
      if (!k) return { ok: false, alasan: "tidak-ada" };
      if (!k.aktif) return { ok: false, alasan: "nonaktif" };
      if (anggota.has(saya().id)) return { ok: false, alasan: "sudah-punya-kelas" };
      anggota.set(saya().id, k.id);
      gudang.catatSiswa({ siswaId: saya().id, nama: saya().nama, kelasId: k.id });
      return { ok: true, kelas: tanpaGuru(k) };
    },
    async statusSaya() {
      return Object.fromEntries(Object.entries(gudang.statusSiswa(saya().id)).map(([simpul, x]) => [simpul, x.status]));
    },
    async riwayatSaya() { return jawabanDari(saya().id); },
    async buatKelas(nama) {
      if (saya().peran !== "guru") throw new Error("hanya guru");
      const k: KelasM = { id: `k${kelas.length + 1}`, nama, kode: buatKodeKelas(), aktif: true, guruId: saya().id };
      kelas.push(k);
      return tanpaGuru(k);
    },
    async kelasGuru() { return kelas.filter((k) => k.guruId === saya().id).map(tanpaGuru); },
    async aturAktif(id, aktif) { milikGuru(id).aktif = aktif; },
    async siswaKelas(id) {
      milikGuru(id);
      return siswaDi(id).map((s) => profil.get(s)!).filter(Boolean);
    },
    async jawabanKelas(id) {
      milikGuru(id);
      return siswaDi(id).flatMap(jawabanDari).filter((j) => j.kelasId === id).sort((a, b) => a.dibuat.localeCompare(b.dibuat));
    },
    async statusKelas(id) {
      milikGuru(id);
      return siswaDi(id).flatMap((siswaId) => Object.entries(gudang.statusSiswa(siswaId)).map(([simpul, x]) => ({ siswaId, simpul, status: x.status })));
    },
  };
  return d;
}
