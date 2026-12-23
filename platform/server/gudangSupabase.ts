// Gudang di Supabase (Postgres): dipakai Edge Function dengan klien service_role.
// Murni: tidak mengimpor supabase-js dan tidak menyentuh Deno. Klien disuntikkan (lihat entriFungsi.ts).
import type { Status } from "../src/peta";
import { dompetKosong, type Dompet, type Gudang, type SoalAktif } from "./gudang";

export type GalatDb = { message: string };
/** Bentuk minimal kueri Supabase yang dipakai di sini (SupabaseClient memenuhinya secara struktural). */
export interface Kueri extends PromiseLike<{ data: unknown; error: GalatDb | null }> {
  select(kolom?: string): Kueri;
  insert(nilai: unknown): Kueri;
  upsert(nilai: unknown, opsi?: { onConflict?: string }): Kueri;
  eq(kolom: string, nilai: unknown): Kueri;
  neq(kolom: string, nilai: unknown): Kueri;
  order(kolom: string, opsi?: { ascending?: boolean }): Kueri;
  limit(n: number): Kueri;
  maybeSingle(): Kueri;
}
export interface KlienDb {
  from(tabel: string): Kueri;
  rpc(nama: string, args: unknown): PromiseLike<{ data: unknown; error: GalatDb | null }>;
}

export type GudangSupabase = Gudang & {
  /** Kelas siswa (tabel `anggota`); null bila bukan anggota kelas mana pun (mis. guru). */
  kelasId(siswaId: string): Promise<string | null>;
};

type Baris = Record<string, unknown>;

// Kolom uuid: nilai non-UUID dari klien ditolak PostgREST (jadi 500). Anggap "tidak ada" tanpa menyentuh DB.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function buatGudangSupabase(klien: KlienDb): GudangSupabase {
  /** Tunggu kueri; lempar bila Supabase melapor galat (tidak pernah ditelan). */
  async function jalankan(konteks: string, k: PromiseLike<{ data: unknown; error: GalatDb | null }>): Promise<unknown> {
    const { data, error } = await k;
    if (error) throw new Error(`${konteks}: ${error.message}`);
    return data;
  }
  const satu = async (konteks: string, k: Kueri): Promise<Baris | null> => ((await jalankan(konteks, k.maybeSingle())) as Baris | null) ?? null;

  return {
    async simpanSoal(s) {
      await jalankan("simpanSoal", klien.from("soal_aktif").insert({
        id: s.id, siswa_id: s.siswaId, templat_id: s.templatId, seed: s.seed, simpul: s.simpul, mode: s.mode,
        sesi_id: s.sesiId, dibuat: new Date(s.dibuat).toISOString(), hasil: s.hasil,
      }));
    },
    async ambilSoal(id) {
      if (!UUID.test(id)) return null;
      const b = await satu("ambilSoal", klien.from("soal_aktif").select("*").eq("id", id));
      if (!b) return null;
      return {
        id: b.id, siswaId: b.siswa_id, templatId: b.templat_id, seed: Number(b.seed), simpul: b.simpul, mode: b.mode,
        sesiId: (b.sesi_id as string | null) ?? null, dibuat: Date.parse(b.dibuat as string), hasil: (b.hasil as SoalAktif["hasil"]) ?? null,
      } as SoalAktif;
    },
    async jawabanTerakhir(siswaId) {
      const d = (await jalankan("jawabanTerakhir",
        klien.from("jawaban").select("dibuat").eq("siswa_id", siswaId).order("dibuat", { ascending: false }).limit(1))) as Baris[] | null;
      return d && d.length ? Date.parse(d[0].dibuat as string) : null;
    },
    async riwayatSimpul(siswaId, simpul, n) {
      const d = ((await jalankan("riwayatSimpul",
        klien.from("jawaban").select("status, pola_id, detik, dibuat").eq("siswa_id", siswaId).eq("simpul", simpul)
          .neq("mode", "diagnostik").neq("status", "tak-terbaca").order("dibuat", { ascending: false }).limit(n))) as Baris[] | null) ?? [];
      return d.reverse().map((r) => ({ benar: r.status === "benar", detik: Number(r.detik), polaId: (r.pola_id as string | null) ?? null }));
    },
    async statusSimpul(siswaId, simpul) {
      const b = await satu("statusSimpul", klien.from("status_simpul").select("status").eq("siswa_id", siswaId).eq("simpul", simpul));
      return b ? (b.status as Status) : null;
    },
    async dompet(siswaId) {
      const b = await satu("dompet", klien.from("dompet").select("*").eq("siswa_id", siswaId));
      if (!b) return dompetKosong();
      const n = (x: unknown) => Number(x ?? 0);
      const d: Dompet = {
        xp: n(b.xp), bintang: n(b.bintang), bata: n(b.bata), kayu: n(b.kayu), emas: n(b.emas), rempah: n(b.rempah),
        songket: n(b.songket), apiObor: n(b.api_obor), terakhirBelajar: (b.terakhir_belajar as string | null) ?? null,
      };
      return d;
    },
    async sesi(siswaId, jalur) {
      const d = (await jalankan("sesi",
        klien.from("sesi_diagnostik").select("id, state").eq("siswa_id", siswaId).eq("jalur", jalur).eq("selesai", false)
          .order("diperbarui", { ascending: false }).limit(1))) as Baris[] | null;
      return d && d.length ? { id: d[0].id as string, state: d[0].state } : null;
    },
    async simpanSesi(id, siswaId, jalur, state, selesai) {
      await jalankan("simpanSesi", klien.from("sesi_diagnostik").upsert(
        { id, siswa_id: siswaId, jalur, state, selesai, diperbarui: new Date().toISOString() }, { onConflict: "id" }));
    },
    async rekam(r) {
      const data = await jalankan("rekam", klien.rpc("rekam_jawaban", { p: r }) as PromiseLike<{ data: unknown; error: GalatDb | null }>);
      if (data !== "ok" && data !== "sudah-dijawab") throw new Error(`rekam: hasil rpc tak dikenal (${JSON.stringify(data)})`);
      return data;
    },
    // Aksi game: diimplementasikan di Task 5 (tabel milik game + RPC terapkan_aksi).
    async statusSemua() { throw new Error("belum diimplementasikan"); },
    async jawabanBenar() { throw new Error("belum diimplementasikan"); },
    async milikGame() { throw new Error("belum diimplementasikan"); },
    async terapkanAksi() { throw new Error("belum diimplementasikan"); },
    async kelasId(siswaId) {
      const b = await satu("kelasId", klien.from("anggota").select("kelas_id").eq("siswa_id", siswaId));
      return b ? (b.kelas_id as string) : null;
    },
  };
}
