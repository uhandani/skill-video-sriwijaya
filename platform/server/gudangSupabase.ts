// Gudang di Supabase (Postgres): dipakai Edge Function dengan klien service_role.
// Murni: tidak mengimpor supabase-js dan tidak menyentuh Deno. Klien disuntikkan (lihat entriFungsi.ts).
import type { Status } from "../src/peta";
import { dompetKosong, type Dompet, type Gudang, type ModeSoal, type SoalAktif } from "./gudang";

export type GalatDb = { message: string };
/** Bentuk minimal kueri Supabase yang dipakai di sini (SupabaseClient memenuhinya secara struktural). */
export interface Kueri extends PromiseLike<{ data: unknown; error: GalatDb | null }> {
  select(kolom?: string): Kueri;
  insert(nilai: unknown): Kueri;
  upsert(nilai: unknown, opsi?: { onConflict?: string }): Kueri;
  eq(kolom: string, nilai: unknown): Kueri;
  gte(kolom: string, nilai: unknown): Kueri;
  in(kolom: string, nilai: unknown[]): Kueri;
  neq(kolom: string, nilai: unknown): Kueri;
  order(kolom: string, opsi?: { ascending?: boolean }): Kueri;
  limit(n: number): Kueri;
  range(dari: number, sampai: number): Kueri;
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
const MAKS_JAWABAN = 5000;
const MAKS_KLASEMEN = 10_000; // soal sekelas per minggu; lebih dari ini yang terlama tidak dihitung
const HALAMAN = 1000; // "Max rows" bawaan Supabase: kueri lebih besar dipotong diam-diam.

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

  const banyak = async (konteks: string, k: Kueri): Promise<Baris[]> => ((await jalankan(konteks, k)) as Baris[] | null) ?? [];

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
      return d.reverse().map((r) => ({ benar: r.status === "benar", detik: Number(r.detik), polaId: (r.pola_id as string | null) ?? null, dibuat: r.dibuat as string }));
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
    async statusSemua(siswaId) {
      const d = await banyak("statusSemua", klien.from("status_simpul").select("simpul, status").eq("siswa_id", siswaId));
      return Object.fromEntries(d.map((r) => [r.simpul as string, r.status as Status]));
    },
    async jawabanBenar(siswaId) {
      // Diambil dari yang terbaru supaya batas tidak membuang jawaban hari ini (Titah), lalu dibalik: lama → baru.
      const d: Baris[] = [];
      while (d.length < MAKS_JAWABAN) {
        // `id` sebagai kunci urut kedua supaya batas halaman stabil bila `dibuat` sama.
        const h = await banyak("jawabanBenar", klien.from("jawaban").select("simpul, templat_id, mode, dibuat")
          .eq("siswa_id", siswaId).eq("status", "benar").order("dibuat", { ascending: false }).order("id", { ascending: false })
          .range(d.length, Math.min(d.length + HALAMAN, MAKS_JAWABAN) - 1));
        d.push(...h);
        if (h.length < HALAMAN) break;
      }
      return d.reverse().map((r) => ({
        simpul: r.simpul as string, templatId: r.templat_id as string, mode: r.mode as ModeSoal,
        dibuat: new Date(r.dibuat as string).toISOString(),
      }));
    },
    async milikGame(siswaId, tanggal) {
      const [bangunan, avatar, titah, event] = await Promise.all([
        banyak("milikGame.bangunan", klien.from("bangunan_milik").select("bangunan, level, petak").eq("siswa_id", siswaId)),
        satu("milikGame.avatar", klien.from("avatar").select("pakaian, bingkai").eq("siswa_id", siswaId)),
        banyak("milikGame.titah", klien.from("titah_klaim").select("titah").eq("siswa_id", siswaId).eq("tanggal", tanggal)),
        banyak("milikGame.event", klien.from("event_klaim").select("event, tingkat").eq("siswa_id", siswaId)),
      ]);
      return {
        bangunan: bangunan.map((r) => ({ id: r.bangunan as string, level: Number(r.level), petak: Number(r.petak) })),
        avatar: { pakaian: (avatar?.pakaian as string | null) ?? null, bingkai: (avatar?.bingkai as string | null) ?? null },
        titahDiklaim: titah.map((r) => r.titah as string),
        eventDiklaim: event.map((r) => ({ event: r.event as string, tingkat: Number(r.tingkat) })),
      };
    },
    async klasemenKelas(kelasId, sejak, kunciDuel) {
      const a = await banyak("klasemen.anggota", klien.from("anggota").select("siswa_id, profil(nama)").eq("kelas_id", kelasId));
      const nilai = new Map(a.map((r) => [r.siswa_id as string, {
        siswaId: r.siswa_id as string, nama: ((r.profil as { nama?: string } | null)?.nama) ?? "", xp: 0, duel: 0,
      }]));
      const id = [...nilai.keys()];
      if (!id.length) return [];
      const duel = await banyak("klasemen.duel",
        klien.from("sesi_diagnostik").select("siswa_id, skor:state->skor").in("siswa_id", id).eq("jalur", kunciDuel));
      for (const r of duel) {
        const n = nilai.get(r.siswa_id as string);
        if (n) n.duel = Math.max(n.duel, Number(r.skor ?? 0));
      }
      for (let dari = 0; dari < MAKS_KLASEMEN; dari += HALAMAN) {
        const h = await banyak("klasemen.xp", klien.from("soal_aktif").select("siswa_id, xp:hasil->hadiah->xp")
          .in("siswa_id", id).gte("dibuat", sejak).order("dibuat", { ascending: false }).order("id", { ascending: false })
          .range(dari, dari + HALAMAN - 1));
        for (const r of h) { const n = nilai.get(r.siswa_id as string); if (n) n.xp += Number(r.xp ?? 0); }
        if (h.length < HALAMAN) break;
      }
      return [...nilai.values()];
    },
    async terapkanAksi(siswaId, perubahan) {
      const data = await jalankan("terapkanAksi", klien.rpc("terapkan_aksi", { p: { siswaId, perubahan } }));
      if (data !== "ok" && data !== "kurang" && data !== "sudah" && data !== "petak-terisi")
        throw new Error(`terapkanAksi: hasil rpc tak dikenal (${JSON.stringify(data)})`);
      return data;
    },
    async kelasId(siswaId) {
      const b = await satu("kelasId", klien.from("anggota").select("kelas_id").eq("siswa_id", siswaId));
      return b ? (b.kelas_id as string) : null;
    },
  };
}
