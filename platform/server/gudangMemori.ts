// Gudang di memori: untuk tes & mode demo di browser. Salinan dalam (structuredClone) meniru basis data.
import type { Status } from "../src/peta";
import { dompetKosong, type BarisJawabanServer, type Dompet, type Gudang, type SoalAktif, type SumberStatus } from "./gudang";

const salin = <T>(x: T): T => structuredClone(x);

export type GudangMemori = Gudang & {
  /** Untuk tes/demo: status simpul siswa beserta sumbernya. */
  statusSiswa(siswaId: string): Record<string, { status: Status; sumber: SumberStatus }>;
  /** Untuk tes/demo: baris jawaban siswa, urut lama → baru. */
  jawabanSiswa(siswaId: string): (BarisJawabanServer & { id: string })[];
};

export function gudangMemori(): GudangMemori {
  const soal = new Map<string, SoalAktif>();
  const jawaban: (BarisJawabanServer & { id: string })[] = [];
  const dompet = new Map<string, Dompet>();
  const status = new Map<string, Record<string, { status: Status; sumber: SumberStatus }>>();
  const sesi = new Map<string, { id: string; siswaId: string; jalur: string; state: unknown; selesai: boolean }>();

  return {
    async simpanSoal(s) { soal.set(s.id, salin(s)); },
    async ambilSoal(id) { const s = soal.get(id); return s ? salin(s) : null; },
    async jawabanTerakhir(siswaId) {
      const milik = jawaban.filter((j) => j.siswaId === siswaId);
      return milik.length ? Date.parse(milik[milik.length - 1].dibuat) : null;
    },
    async riwayatSimpul(siswaId, simpul, n) {
      return jawaban
        .filter((j) => j.siswaId === siswaId && j.simpul === simpul && j.mode !== "diagnostik" && j.status !== "tak-terbaca")
        .slice(-n)
        .map((j) => ({ benar: j.status === "benar", detik: j.detik, polaId: j.polaId }));
    },
    async statusSimpul(siswaId, simpul) { return status.get(siswaId)?.[simpul]?.status ?? null; },
    async dompet(siswaId) { return salin(dompet.get(siswaId) ?? dompetKosong()); },
    async sesi(siswaId, jalur) {
      const s = [...sesi.values()].find((x) => x.siswaId === siswaId && x.jalur === jalur && !x.selesai);
      return s ? { id: s.id, state: salin(s.state) } : null;
    },
    async simpanSesi(id, siswaId, jalur, state, selesai) { sesi.set(id, { id, siswaId, jalur, state: salin(state), selesai }); },
    async rekam(r) {
      // Satu utas JS: tidak ada await di antara cek & tulis → atomik.
      const s = soal.get(r.soalId);
      if (!s || s.hasil !== null) return "sudah-dijawab";
      s.hasil = salin(r.hasil);
      jawaban.push({ ...salin(r.baris), id: r.soalId });
      dompet.set(r.siswaId, salin(r.dompetBaru));
      const st = status.get(r.siswaId) ?? {};
      for (const x of r.status) st[x.simpul] = { status: x.status, sumber: x.sumber };
      status.set(r.siswaId, st);
      return "ok";
    },
    statusSiswa(siswaId) { return salin(status.get(siswaId) ?? {}); },
    jawabanSiswa(siswaId) { return salin(jawaban.filter((j) => j.siswaId === siswaId)); },
  };
}
