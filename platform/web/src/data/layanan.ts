// Pintu ke server game: soal, penilaian, hadiah. Kunci jawaban tidak pernah sampai ke HP.
import type { HasilJawab, SoalTampil } from "../../../server/inti";
import type { Dompet } from "../../../server/gudang";
import type { Aksi, GalatAksi } from "../../../server/aksi";
import type { ProfilGame } from "../../../server/profilGame";

export type { Aksi, Dompet, GalatAksi, HasilJawab, ProfilGame, SoalTampil };

export interface Layanan {
  soalBaru(simpul: string, mode: "latihan" | "langkah"): Promise<SoalTampil>;
  jawab(soalId: string, isi: { teks?: string; langkah?: string[] }, detik: number): Promise<HasilJawab>;
  diagnostikMulai(jalur: string): Promise<SoalTampil & { nomor: number }>;
  dompet(): Promise<Dompet>;
  /** Keadaan game siswa (gelar, kerajaan, Titah, …), diturunkan server. */
  profil(): Promise<ProfilGame>;
  /** Aksi game (bangun, pakai, klaim, …); galat 400 dilempar sebagai GalatLayanan berkode `galat`. Hasil: profil baru. */
  aksi(a: Aksi): Promise<ProfilGame>;
}

/** Tambahan khusus mode demo (server palsu di browser). */
export interface LayananDemo extends Layanan {
  /** Contoh jawaban pola salah untuk soal ini (dipakai E2E demo). */
  contohPola(soalId: string): Promise<string | null>;
  /** Kunci jawaban soal ini (hanya untuk uji E2E demo). */
  kunci(soalId: string): Promise<string | null>;
  /** Jumlah baris jawaban yang direkam untuk pengguna demo. */
  jumlahJawaban(): number;
  /** Tambah material dompet pengguna demo (hanya untuk uji E2E demo). */
  beriMaterial(isi: Partial<Record<import("../../../server/hadiah").Material, number>>): Promise<void>;
}
