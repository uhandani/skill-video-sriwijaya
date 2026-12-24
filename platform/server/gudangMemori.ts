// Gudang di memori: untuk tes & mode demo di browser. Salinan dalam (structuredClone) meniru basis data.
import type { Status } from "../src/peta";
import {
  dompetKosong, type BarisJawabanServer, type Dompet, type Gudang, type NilaiKelas, type Penghitung, type SoalAktif, type SumberStatus,
} from "./gudang";
import type { MilikGame } from "./profilGame";

const salin = <T>(x: T): T => structuredClone(x);

export type GudangMemori = Gudang & {
  /** Untuk tes/demo: status simpul siswa beserta sumbernya. */
  statusSiswa(siswaId: string): Record<string, { status: Status; sumber: SumberStatus }>;
  /** Untuk tes/demo: baris jawaban siswa, urut lama → baru. */
  jawabanSiswa(siswaId: string): (BarisJawabanServer & { id: string })[];
  /** Untuk tes/demo: timpa sebagian isi dompet siswa. */
  isiDompet(siswaId: string, d: Partial<Dompet>): void;
  /** Daftarkan siswa sebagai anggota kelas (nama untuk klasemen). */
  catatSiswa(s: { siswaId: string; nama: string; kelasId: string }): void;
  /** Khusus demo/tes: teman sekelas contoh dengan nilai tetap. */
  tambahTeman(kelasId: string, t: NilaiKelas): void;
};

type MilikTersimpan = {
  bangunan: MilikGame["bangunan"]; avatar: MilikGame["avatar"];
  titah: { tanggal: string; id: string }[]; event: MilikGame["eventDiklaim"];
};
const milikKosong = (): MilikTersimpan => ({ bangunan: [], avatar: { pakaian: null, bingkai: null }, titah: [], event: [] });

export function gudangMemori(): GudangMemori {
  const soal = new Map<string, SoalAktif>();
  const jawaban: (BarisJawabanServer & { id: string })[] = [];
  const dompet = new Map<string, Dompet>();
  const status = new Map<string, Record<string, { status: Status; sumber: SumberStatus }>>();
  const sesi = new Map<string, { id: string; siswaId: string; jalur: string; state: unknown; selesai: boolean }>();
  const milik = new Map<string, MilikTersimpan>();
  const anggota = new Map<string, { nama: string; kelasId: string }>();
  const teman: (NilaiKelas & { kelasId: string })[] = [];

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
        .map((j) => ({ benar: j.status === "benar", detik: j.detik, polaId: j.polaId, dibuat: j.dibuat }));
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
    async statusSemua(siswaId) {
      return Object.fromEntries(Object.entries(status.get(siswaId) ?? {}).map(([simpul, x]) => [simpul, x.status]));
    },
    async jawabanBenar(siswaId) {
      return jawaban
        .filter((j) => j.siswaId === siswaId && j.status === "benar")
        .map((j) => ({ simpul: j.simpul, templatId: j.templatId, mode: j.mode, dibuat: j.dibuat }));
    },
    async milikGame(siswaId, tanggal) {
      const m = milik.get(siswaId) ?? milikKosong();
      return salin({
        bangunan: m.bangunan, avatar: m.avatar,
        titahDiklaim: m.titah.filter((t) => t.tanggal === tanggal).map((t) => t.id), eventDiklaim: m.event,
      });
    },
    async klasemenKelas(kelasId, sejak, kunciDuel) {
      const awal = Date.parse(sejak);
      const saya = [...anggota].filter(([, a]) => a.kelasId === kelasId).map(([siswaId, a]) => ({
        siswaId, nama: a.nama,
        xp: [...soal.values()].filter((s) => s.siswaId === siswaId && s.dibuat >= awal).reduce((n, s) => n + (s.hasil?.hadiah.xp ?? 0), 0),
        duel: [...sesi.values()].filter((s) => s.siswaId === siswaId && s.jalur === kunciDuel)
          .reduce((n, s) => Math.max(n, Number((s.state as { skor?: number }).skor ?? 0)), 0),
      }));
      return salin([...saya, ...teman.filter((t) => t.kelasId === kelasId).map(({ kelasId: _, ...t }) => t)]);
    },
    catatSiswa(s) { anggota.set(s.siswaId, { nama: s.nama, kelasId: s.kelasId }); },
    tambahTeman(kelasId, t) { teman.push({ ...t, kelasId }); },
    async terapkanAksi(siswaId, p) {
      // Satu utas JS: tidak ada await di antara cek & tulis → atomik. Semua cek dulu, baru ubah.
      const m = milik.get(siswaId) ?? milikKosong();
      const d = dompet.get(siswaId) ?? dompetKosong();
      if (p.titah && m.titah.some((t) => t.tanggal === p.titah!.tanggal && t.id === p.titah!.id)) return "sudah";
      if (p.event && m.event.some((e) => e.event === p.event!.id && e.tingkat === p.event!.tingkat)) return "sudah";
      const b = p.bangunan;
      if (b) {
        const ada = m.bangunan.find((x) => x.id === b.id);
        if (b.level === 1 ? !!ada : ada?.level !== b.level - 1) return "sudah";
        if (m.bangunan.some((x) => x.id !== b.id && x.petak === b.petak)) return "petak-terisi";
      }
      const biaya = Object.entries(p.biaya) as [Penghitung, number][];
      if (biaya.some(([k, n]) => d[k] < n)) return "kurang";

      const baru: Dompet = { ...d };
      for (const [k, n] of biaya) baru[k] -= n;
      for (const [k, n] of Object.entries(p.tambah) as [Penghitung, number][]) baru[k] += n;
      dompet.set(siswaId, baru);
      if (b) m.bangunan = [...m.bangunan.filter((x) => x.id !== b.id), { ...b }];
      if (p.avatar) m.avatar = { ...m.avatar, ...p.avatar };
      if (p.titah) m.titah.push({ ...p.titah });
      if (p.event) m.event.push({ event: p.event.id, tingkat: p.event.tingkat });
      milik.set(siswaId, m);
      return "ok";
    },
    isiDompet(siswaId, isi) { dompet.set(siswaId, { ...(dompet.get(siswaId) ?? dompetKosong()), ...salin(isi) }); },
    statusSiswa(siswaId) { return salin(status.get(siswaId) ?? {}); },
    jawabanSiswa(siswaId) { return salin(jawaban.filter((j) => j.siswaId === siswaId)); },
  };
}
