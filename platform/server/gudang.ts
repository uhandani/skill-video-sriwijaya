// Antarmuka penyimpanan server. Implementasi: gudangMemori (tes & mode demo), gudangSupabase (Edge Function).
import type { HasilCek } from "../src/cek";
import type { Status } from "../src/peta";
import type { Material } from "./hadiah";
import type { HasilJawab } from "./inti";
import type { JawabanBenar, MilikGame } from "./profilGame";

export type ModeSoal = "diagnostik" | "latihan" | "langkah";
export type SumberStatus = "diagnostik" | "latihan";

export type SoalAktif = {
  id: string; siswaId: string; templatId: string; seed: number; simpul: string; mode: ModeSoal;
  sesiId: string | null; dibuat: number; hasil: HasilJawab | null;
};

export type Dompet = {
  xp: number; bintang: number; bata: number; kayu: number; emas: number; rempah: number; songket: number;
  apiObor: number; terakhirBelajar: string | null;
};

export const dompetKosong = (): Dompet => ({
  xp: 0, bintang: 0, bata: 0, kayu: 0, emas: 0, rempah: 0, songket: 0, apiObor: 0, terakhirBelajar: null,
});

/** Satu baris tabel `jawaban` (id baris = soalId). `dibuat` ISO 8601. */
export type BarisJawabanServer = {
  siswaId: string; kelasId: string; mode: ModeSoal; simpul: string; templatId: string; seed: number;
  teksJawaban: string; status: HasilCek["status"]; polaId: string | null; detik: number; dibuat: string;
};

/** Penghitung dompet yang boleh dikurangi/ditambah aksi game. */
export type Penghitung = "xp" | "bintang" | Material;
/** Perubahan satu aksi game, ditulis atomik oleh `terapkanAksi`. */
export type PerubahanAksi = {
  biaya: Partial<Record<Penghitung, number>>; tambah: Partial<Record<Penghitung, number>>;
  bangunan?: { id: string; level: number; petak: number }; avatar?: { pakaian?: string; bingkai?: string };
  titah?: { tanggal: string; id: string }; event?: { id: string; tingkat: number };
};

export type CatatanRiwayat = { benar: boolean; detik: number; polaId: string | null; dibuat: string }; // dibuat ISO

/** Satu siswa di klasemen kelas: XP dari menjawab soal sejak awal minggu & skor Duel terbaik hari itu. */
export type NilaiKelas = { siswaId: string; nama: string; xp: number; duel: number };

export interface Gudang {
  simpanSoal(s: SoalAktif): Promise<void>;
  ambilSoal(id: string): Promise<SoalAktif | null>;
  /** ms waktu jawaban terakhir siswa (semua mode); null bila belum pernah. */
  jawabanTerakhir(siswaId: string): Promise<number | null>;
  /** n jawaban latihan/langkah terakhir (BUKAN diagnostik) di simpul ini, urut lama → baru. */
  riwayatSimpul(siswaId: string, simpul: string, n: number): Promise<CatatanRiwayat[]>;
  /** Status simpul yang sudah direkam; null bila belum ada. */
  statusSimpul(siswaId: string, simpul: string): Promise<Status | null>;
  /** Dompet siswa; dompetKosong() bila belum ada. */
  dompet(siswaId: string): Promise<Dompet>;
  /** Sesi diagnostik yang BELUM selesai untuk jalur ini; null bila tidak ada. */
  sesi(siswaId: string, jalur: string): Promise<{ id: string; state: unknown } | null>;
  simpanSesi(id: string, siswaId: string, jalur: string, state: unknown, selesai: boolean): Promise<void>;
  /**
   * Atomik: tandai soal dijawab (hanya bila `hasil` masih null), simpan baris jawaban, timpa dompet,
   * upsert status simpul. Soal sudah punya hasil → tidak mengubah apa pun, kembalikan "sudah-dijawab".
   */
  rekam(r: {
    soalId: string; siswaId: string; kelasId: string; baris: BarisJawabanServer; hasil: HasilJawab; dompetBaru: Dompet;
    status: { simpul: string; status: Status; sumber: SumberStatus }[];
  }): Promise<"ok" | "sudah-dijawab">;
  /** Semua status simpul siswa yang sudah direkam (simpul → status). */
  statusSemua(siswaId: string): Promise<Record<string, Status>>;
  /** Semua jawaban benar siswa (semua mode), urut lama → baru. */
  jawabanBenar(siswaId: string): Promise<JawabanBenar[]>;
  /** Pilihan game siswa; `titahDiklaim` hanya untuk `tanggal` (WIB). */
  milikGame(siswaId: string, tanggal: string): Promise<MilikGame>;
  /** Nilai semua anggota kelas: XP soal yang terbit sejak `sejak` (ISO), skor tertinggi sesi berjalur `kunciDuel`. */
  klasemenKelas(kelasId: string, sejak: string, kunciDuel: string): Promise<NilaiKelas[]>;
  /**
   * Atomik: cek ulang lalu tulis satu aksi game. Tidak mengubah apa pun bila hasilnya bukan "ok".
   * - "sudah": klaim titah/event yang sama sudah ada, bangunan sudah dibangun (level 1), atau sudah dinaikkan ke level itu.
   * - "petak-terisi": petak dipakai bangunan lain.
   * - "kurang": dompet saat ini tidak cukup untuk `biaya`.
   */
  terapkanAksi(siswaId: string, p: PerubahanAksi): Promise<"ok" | "kurang" | "sudah" | "petak-terisi">;
}
