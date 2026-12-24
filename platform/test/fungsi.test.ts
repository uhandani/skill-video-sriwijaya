import { describe, expect, it } from "vitest";
import { SEMUA_TEMPLAT } from "../konten/templat";
import { keTeks } from "../src/pecahan";
import { buatSoal } from "../src/templat";
import { tangani, type DepsFungsi } from "../server/fungsi";
import { buatGudangSupabase, type KlienDb } from "../server/gudangSupabase";
import { gudangMemori } from "../server/gudangMemori";

const ORIGIN = "https://udcation.vercel.app";
const AWAL = Date.parse("2026-11-29T03:00:00Z");

function siapkan(kelas: string | null = "kelas-1") {
  const g = gudangMemori();
  let jam = AWAL;
  let n = 0;
  const deps: DepsFungsi = {
    ambilPengguna: async (t) => (t === "token-1" ? { id: "siswa-1" } : t === "token-2" ? { id: "siswa-2" } : null),
    gudang: g,
    kelasId: async () => kelas,
    opsiInti: { sekarang: () => jam, acak: () => 0.123456, idBaru: () => `id-${++n}` },
  };
  const panggil = (metode: string, jalur: string, opsi: { token?: string; body?: unknown; mentah?: string; origin?: string } = {}) => {
    const h: Record<string, string> = {};
    if (opsi.token) h.authorization = `Bearer ${opsi.token}`;
    if (opsi.origin) h.origin = opsi.origin;
    const body = opsi.mentah ?? (opsi.body === undefined ? undefined : JSON.stringify(opsi.body));
    return tangani(new Request(`https://x.supabase.co/functions/v1/udcation${jalur}`, { method: metode, headers: h, body }), deps);
  };
  return { g, deps, panggil, maju: (ms: number) => { jam += ms; } };
}

describe("tangani: gerbang", () => {
  it("tanpa token → 401", async () => {
    const { panggil } = siapkan();
    expect((await panggil("POST", "/soal", { body: { simpul: "J07-01", mode: "latihan" } })).status).toBe(401);
    expect((await panggil("GET", "/dompet")).status).toBe(401);
  });
  it("token tak sah → 401", async () => {
    const { panggil } = siapkan();
    expect((await panggil("GET", "/dompet", { token: "palsu" })).status).toBe(401);
  });
  it("rute tak dikenal → 404", async () => {
    const { panggil } = siapkan();
    expect((await panggil("GET", "/tak-ada", { token: "token-1" })).status).toBe(404);
    expect((await panggil("GET", "/soal", { token: "token-1" })).status).toBe(404);
  });
  it("OPTIONS → 204 + CORS, tanpa perlu token", async () => {
    const { panggil } = siapkan();
    const r = await panggil("OPTIONS", "/soal", { origin: ORIGIN });
    expect(r.status).toBe(204);
    expect(r.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect(r.headers.get("access-control-allow-headers")).toBe("authorization, content-type, apikey, x-client-info");
    expect(r.headers.get("access-control-allow-methods")).toContain("POST");
  });
  it("origin localhost diizinkan; origin lain tanpa allow-origin", async () => {
    const { panggil } = siapkan();
    const a = await panggil("OPTIONS", "/soal", { origin: "http://localhost:5173" });
    expect(a.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
    const b = await panggil("OPTIONS", "/soal", { origin: "https://jahat.example" });
    expect(b.status).toBe(204);
    expect(b.headers.get("access-control-allow-origin")).toBeNull();
    const c = await panggil("GET", "/dompet", { origin: "https://jahat.example" });
    expect(c.status).toBe(401);
    expect(c.headers.get("access-control-allow-origin")).toBeNull();
  });
  it("tanggapan galat juga membawa CORS", async () => {
    const { panggil } = siapkan();
    const r = await panggil("GET", "/dompet", { origin: ORIGIN });
    expect(r.status).toBe(401);
    expect(r.headers.get("access-control-allow-origin")).toBe(ORIGIN);
  });
});

describe("tangani: soal & jawab", () => {
  it("soal → 200 {soalId, teks, simpul} tanpa kunci", async () => {
    const { panggil } = siapkan();
    const r = await panggil("POST", "/soal", { token: "token-1", body: { simpul: "J07-01", mode: "latihan" } });
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(Object.keys(j).sort()).toEqual(["simpul", "soalId", "teks"]);
  });
  it("galat inti → 400 {galat}", async () => {
    const { panggil } = siapkan();
    const r = await panggil("POST", "/soal", { token: "token-1", body: { simpul: "tak-ada", mode: "latihan" } });
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ galat: "simpul-tak-dikenal" });
  });
  it("pengguna tanpa kelas (guru) → 400 bukan-siswa", async () => {
    const { panggil } = siapkan(null);
    const r = await panggil("POST", "/soal", { token: "token-1", body: { simpul: "J07-01", mode: "latihan" } });
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ galat: "bukan-siswa" });
  });
  it("validasi: mode salah, soalId kosong, JSON rusak → 400", async () => {
    const { panggil } = siapkan();
    const a = await panggil("POST", "/soal", { token: "token-1", body: { simpul: "J07-01", mode: "diagnostik" } });
    expect(a.status).toBe(400);
    const b = await panggil("POST", "/jawab", { token: "token-1", body: { teks: "1", detik: 3 } });
    expect(b.status).toBe(400);
    const c = await panggil("POST", "/soal", { token: "token-1", mentah: "{rusak" });
    expect(c.status).toBe(400);
    expect(await c.json()).toHaveProperty("galat");
    const d = await panggil("POST", "/jawab", { token: "token-1", body: { soalId: "x", langkah: "bukan-array", detik: 3 } });
    expect(d.status).toBe(400);
  });
  it("jawab soal milik orang lain → 400 bukan-milikmu", async () => {
    const { panggil } = siapkan();
    const s = await (await panggil("POST", "/soal", { token: "token-1", body: { simpul: "J07-01", mode: "latihan" } })).json();
    const r = await panggil("POST", "/jawab", { token: "token-2", body: { soalId: s.soalId, teks: "1", detik: 5 } });
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ galat: "bukan-milikmu" });
  });

  it("soal → jawab benar → dompet; kirim ulang soalId tidak membayar dua kali", async () => {
    const { g, panggil, maju } = siapkan();
    const s = await (await panggil("POST", "/soal", { token: "token-1", body: { simpul: "J07-01", mode: "latihan" } })).json();
    const rec = (await g.ambilSoal(s.soalId))!;
    const kunci = buatSoal(SEMUA_TEMPLAT.find((t) => t.id === rec.templatId)!, rec.seed).kunci;
    const teks = kunci.jenis === "bilangan" ? keTeks(kunci.nilai) : kunci.teks;
    maju(10_000);
    const r1 = await panggil("POST", "/jawab", { token: "token-1", body: { soalId: s.soalId, teks, detik: 8 } });
    expect(r1.status).toBe(200);
    const h1 = await r1.json();
    expect(h1.status).toBe("benar");
    expect(h1.hadiah.xp).toBeGreaterThan(0);

    const d1 = await (await panggil("GET", "/dompet", { token: "token-1" })).json();
    expect(d1.xp).toBe(h1.hadiah.xp);
    expect(d1.xp).toBe(h1.dompet.xp);

    maju(10_000);
    const r2 = await panggil("POST", "/jawab", { token: "token-1", body: { soalId: s.soalId, teks, detik: 8 } });
    expect(r2.status).toBe(200);
    expect(await r2.json()).toEqual(h1);
    const d2 = await (await panggil("GET", "/dompet", { token: "token-1" })).json();
    expect(d2).toEqual(d1);
  });

  it("jawab dengan soalId bukan UUID (gudang Supabase) → 400 tidak-ada, bukan 500", async () => {
    const klien = {
      from() { throw new Error("klien tak boleh dipanggil"); },
      rpc() { throw new Error("klien tak boleh dipanggil"); },
    } as unknown as KlienDb;
    const { deps, panggil } = siapkan();
    deps.gudang = buatGudangSupabase(klien);
    const r = await panggil("POST", "/jawab", { token: "token-1", body: { soalId: "abc", teks: "1", detik: 3 } });
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ galat: "tidak-ada" });
  });

  it("dompet siswa baru → nol", async () => {
    const { panggil } = siapkan();
    const r = await panggil("GET", "/dompet", { token: "token-2" });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ xp: 0, bintang: 0, bata: 0, kayu: 0, emas: 0, rempah: 0, songket: 0, apiObor: 0, terakhirBelajar: null });
  });

  it("diagnostik → 200 {soalId, teks, simpul, nomor}", async () => {
    const { panggil } = siapkan();
    const r = await panggil("POST", "/diagnostik", { token: "token-1", body: { jalur: "J07" } });
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.nomor).toBe(1);
    expect(typeof j.soalId).toBe("string");
    const bad = await panggil("POST", "/diagnostik", { token: "token-1", body: { jalur: "J99" } });
    expect(bad.status).toBe(400);
  });

  it("galat tak terduga dari gudang → 500 tanpa membocorkan pesan", async () => {
    const { deps, panggil } = siapkan();
    deps.gudang = { ...deps.gudang, simpanSoal: async () => { throw new Error("rahasia-db"); } };
    const r = await panggil("POST", "/soal", { token: "token-1", body: { simpul: "J07-01", mode: "latihan" } });
    expect(r.status).toBe(500);
    expect(JSON.stringify(await r.json())).not.toContain("rahasia-db");
  });
});

describe("gudangSupabase", () => {
  type Panggilan = { tabel?: string; rantai: [string, unknown[]][] };
  function klienPalsu(balas: { data: unknown; error: { message: string } | null }) {
    const log: Panggilan[] = [];
    const rpcLog: [string, unknown][] = [];
    const buatKueri = (p: Panggilan): unknown =>
      new Proxy({}, {
        get(_t, nama: string) {
          if (nama === "then") return (res: (v: unknown) => unknown) => Promise.resolve(balas).then(res);
          return (...a: unknown[]) => { p.rantai.push([nama, a]); return buatKueri(p); };
        },
      });
    const klien = {
      from(tabel: string) { const p: Panggilan = { tabel, rantai: [] }; log.push(p); return buatKueri(p); },
      rpc(nama: string, args: unknown) { rpcLog.push([nama, args]); return Promise.resolve(balas); },
    } as unknown as KlienDb;
    return { klien, log, rpcLog };
  }
  const permintaan = {
    soalId: "s1", siswaId: "u1", kelasId: "k1",
    baris: { siswaId: "u1", kelasId: "k1", mode: "latihan", simpul: "J07-01", templatId: "t", seed: 5, teksJawaban: "1", status: "benar", polaId: null, detik: 3, dibuat: "2026-11-29T03:00:00.000Z" },
    hasil: {}, dompetBaru: {}, status: [],
  } as never;

  it("rekam memanggil rpc rekam_jawaban dengan {p}", async () => {
    const { klien, rpcLog } = klienPalsu({ data: "ok", error: null });
    expect(await buatGudangSupabase(klien).rekam(permintaan)).toBe("ok");
    expect(rpcLog).toEqual([["rekam_jawaban", { p: permintaan }]]);
  });
  it("rekam meneruskan 'sudah-dijawab'", async () => {
    const { klien } = klienPalsu({ data: "sudah-dijawab", error: null });
    expect(await buatGudangSupabase(klien).rekam(permintaan)).toBe("sudah-dijawab");
  });
  it("galat Supabase dilempar, bukan ditelan", async () => {
    const { klien } = klienPalsu({ data: null, error: { message: "boom" } });
    const g = buatGudangSupabase(klien);
    await expect(g.rekam(permintaan)).rejects.toThrow(/boom/);
    await expect(g.ambilSoal("11111111-1111-4111-8111-111111111111")).rejects.toThrow(/boom/);
    await expect(g.dompet("u1")).rejects.toThrow(/boom/);
  });
  it("ambilSoal: id bukan UUID → null tanpa memanggil klien", async () => {
    const { klien, log, rpcLog } = klienPalsu({ data: null, error: { message: "invalid input syntax for type uuid" } });
    const g = buatGudangSupabase(klien);
    for (const id of ["abc", "", "1; drop table soal_aktif", "id-1"]) expect(await g.ambilSoal(id)).toBeNull();
    expect(log).toEqual([]);
    expect(rpcLog).toEqual([]);
  });
  it("hasil rekam tak dikenal dilempar", async () => {
    const { klien } = klienPalsu({ data: "aneh", error: null });
    await expect(buatGudangSupabase(klien).rekam(permintaan)).rejects.toThrow();
  });
  it("simpanSoal memetakan camelCase → snake_case", async () => {
    const { klien, log } = klienPalsu({ data: null, error: null });
    await buatGudangSupabase(klien).simpanSoal({
      id: "s1", siswaId: "u1", templatId: "t", seed: 5, simpul: "J07-01", mode: "latihan", sesiId: null, dibuat: AWAL, hasil: null,
    });
    expect(log[0].tabel).toBe("soal_aktif");
    expect(log[0].rantai[0]).toEqual(["insert", [{
      id: "s1", siswa_id: "u1", templat_id: "t", seed: 5, simpul: "J07-01", mode: "latihan", sesi_id: null,
      dibuat: new Date(AWAL).toISOString(), hasil: null,
    }]]);
  });
  it("dompet: baris kosong → dompetKosong; baris ada → camelCase", async () => {
    expect((await buatGudangSupabase(klienPalsu({ data: null, error: null }).klien).dompet("u1")).xp).toBe(0);
    const d = await buatGudangSupabase(klienPalsu({
      data: { xp: 5, bintang: 1, bata: 2, kayu: 3, emas: 4, rempah: 5, songket: 6, api_obor: 7, terakhir_belajar: "2026-11-29" }, error: null,
    }).klien).dompet("u1");
    expect(d).toEqual({ xp: 5, bintang: 1, bata: 2, kayu: 3, emas: 4, rempah: 5, songket: 6, apiObor: 7, terakhirBelajar: "2026-11-29" });
  });
});

describe("tangani: profil & aksi", () => {
  const bangun = { jenis: "bangun", bangunan: "lumbung", petak: 0 };

  it("GET /profil dan POST /aksi tanpa token → 401", async () => {
    const { panggil } = siapkan();
    expect((await panggil("GET", "/profil")).status).toBe(401);
    expect((await panggil("POST", "/aksi", { body: bangun })).status).toBe(401);
  });
  it("metode salah → 404", async () => {
    const { panggil } = siapkan();
    expect((await panggil("POST", "/profil", { token: "token-1", body: {} })).status).toBe(404);
    expect((await panggil("GET", "/aksi", { token: "token-1" })).status).toBe(404);
  });
  it("GET /profil → 200 ProfilGame", async () => {
    const { panggil } = siapkan();
    const r = await panggil("GET", "/profil", { token: "token-1" });
    expect(r.status).toBe(200);
    expect((await r.json()).gelar.id).toBe("cantrik");
  });
  it("GET /profil: tanggal dari klien diabaikan, server pakai jamnya sendiri", async () => {
    const { g, panggil } = siapkan();
    const tanggal: string[] = [];
    const asli = g.milikGame;
    g.milikGame = (s, t) => { tanggal.push(t); return asli(s, t); };
    expect((await panggil("GET", "/profil?tanggal=2000-01-01", { token: "token-1" })).status).toBe(200);
    expect(tanggal).toEqual(["2026-11-29"]);
  });
  it("aksi dengan dompet kosong → 400 material-kurang", async () => {
    const { panggil } = siapkan();
    const r = await panggil("POST", "/aksi", { token: "token-1", body: bangun });
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ galat: "material-kurang" });
  });
  it("aksi berhasil → 200 {profil}; diulang → sudah-dibangun", async () => {
    const { g, panggil } = siapkan();
    g.isiDompet("siswa-1", { xp: 100, bintang: 100, bata: 100, kayu: 100, emas: 100, rempah: 100, songket: 100 });
    const r = await panggil("POST", "/aksi", { token: "token-1", body: bangun });
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(Object.keys(j)).toEqual(["profil"]);
    expect(j.profil.bangunan).toEqual([{ id: "lumbung", level: 1, petak: 0 }]);
    const lagi = await panggil("POST", "/aksi", { token: "token-1", body: bangun });
    expect(await lagi.json()).toEqual({ galat: "sudah-dibangun" });
  });
  it("body bukan aksi → 400 aksi-tidak-sah; JSON rusak → 400 json-rusak", async () => {
    const { panggil } = siapkan();
    const a = await panggil("POST", "/aksi", { token: "token-1", body: { apa: 1 } });
    expect(a.status).toBe(400);
    expect(await a.json()).toEqual({ galat: "aksi-tidak-sah" });
    const b = await panggil("POST", "/aksi", { token: "token-1", mentah: "{rusak" });
    expect(await b.json()).toEqual({ galat: "json-rusak" });
  });
  it("aksi oleh non-siswa → 400 bukan-siswa", async () => {
    const { panggil } = siapkan(null);
    const r = await panggil("POST", "/aksi", { token: "token-1", body: bangun });
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ galat: "bukan-siswa" });
  });
});

describe("gudangSupabase: game", () => {
  type Balas = { data: unknown; error: { message: string } | null };
  function klienTabel(tabel: Record<string, unknown>, rpcBalas: Balas = { data: "ok", error: null }, galatDb: string | null = null) {
    const log: { tabel: string; rantai: [string, unknown[]][] }[] = [];
    const rpcLog: [string, unknown][] = [];
    const klien = {
      from(nama: string) {
        const p = { tabel: nama, rantai: [] as [string, unknown[]][] };
        log.push(p);
        const balas: Balas = galatDb ? { data: null, error: { message: galatDb } } : { data: tabel[nama] ?? null, error: null };
        const q: unknown = new Proxy({}, {
          get(_t, m: string) {
            if (m === "then") return (res: (v: unknown) => unknown) => Promise.resolve(balas).then(res);
            return (...a: unknown[]) => { p.rantai.push([m, a]); return q; };
          },
        });
        return q;
      },
      rpc(nama: string, args: unknown) { rpcLog.push([nama, args]); return Promise.resolve(rpcBalas); },
    } as unknown as KlienDb;
    return { g: buatGudangSupabase(klien), log, rpcLog };
  }
  const perubahan = { biaya: { bata: 2 }, tambah: {}, bangunan: { id: "lumbung", level: 1, petak: 0 } };

  it("terapkanAksi memanggil rpc terapkan_aksi dengan {p: {siswaId, perubahan}}", async () => {
    const { g, rpcLog } = klienTabel({});
    expect(await g.terapkanAksi("u1", perubahan)).toBe("ok");
    expect(rpcLog).toEqual([["terapkan_aksi", { p: { siswaId: "u1", perubahan } }]]);
  });
  it("terapkanAksi meneruskan 4 hasil sah; lainnya & galat DB dilempar", async () => {
    for (const h of ["ok", "kurang", "sudah", "petak-terisi"])
      expect(await klienTabel({}, { data: h, error: null }).g.terapkanAksi("u1", perubahan)).toBe(h);
    for (const h of ["aneh", "sudah-dijawab", null])
      await expect(klienTabel({}, { data: h, error: null }).g.terapkanAksi("u1", perubahan)).rejects.toThrow(/terapkanAksi/);
    await expect(klienTabel({}, { data: null, error: { message: "boom" } }).g.terapkanAksi("u1", perubahan)).rejects.toThrow(/boom/);
  });
  it("statusSemua: baris status_simpul → peta simpul → status, milik siswa itu", async () => {
    const { g, log } = klienTabel({ status_simpul: [{ simpul: "J07-01", status: "kuasai" }, { simpul: "J07-02", status: "rapuh" }] });
    expect(await g.statusSemua("u1")).toEqual({ "J07-01": "kuasai", "J07-02": "rapuh" });
    expect(log[0].rantai).toEqual([["select", ["simpul, status"]], ["eq", ["siswa_id", "u1"]]]);
  });
  it("jawabanBenar: hanya status benar, 5000 terbaru, dikembalikan urut lama → baru", async () => {
    const { g, log } = klienTabel({ jawaban: [
      { simpul: "J07-02", templat_id: "b", mode: "langkah", dibuat: "2026-11-29T04:00:00+00:00" },
      { simpul: "J07-01", templat_id: "a", mode: "latihan", dibuat: "2026-11-29T03:00:00+00:00" },
    ] });
    expect(await g.jawabanBenar("u1")).toEqual([
      { simpul: "J07-01", templatId: "a", mode: "latihan", dibuat: "2026-11-29T03:00:00.000Z" },
      { simpul: "J07-02", templatId: "b", mode: "langkah", dibuat: "2026-11-29T04:00:00.000Z" },
    ]);
    expect(log[0].rantai).toEqual([
      ["select", ["simpul, templat_id, mode, dibuat"]], ["eq", ["siswa_id", "u1"]], ["eq", ["status", "benar"]],
      ["order", ["dibuat", { ascending: false }]], ["order", ["id", { ascending: false }]], ["range", [0, 999]],
    ]);
  });
  /** Meniru "Max rows" Supabase: tiap tanggapan paling banyak 1000 baris. `baris` sudah urut terbaru dulu. */
  function klienBerbatas(baris: unknown[]) {
    const halaman: [number, number][] = [];
    const klien = {
      from() {
        let dari = 0;
        let sampai = Infinity;
        const q: unknown = new Proxy({}, {
          get(_t, m: string) {
            if (m === "then") return (res: (v: unknown) => unknown) =>
              Promise.resolve({ data: baris.slice(dari, Math.min(sampai + 1, dari + 1000)), error: null }).then(res);
            return (...a: unknown[]) => {
              if (m === "range") { [dari, sampai] = a as [number, number]; halaman.push([dari, sampai]); }
              return q;
            };
          },
        });
        return q;
      },
    } as unknown as KlienDb;
    return { g: buatGudangSupabase(klien), halaman };
  }
  const jawabanKe = (n: number) => Array.from({ length: n }, (_, i) => ({
    simpul: "J07-01", templat_id: `t${n - 1 - i}`, mode: "latihan", dibuat: new Date(AWAL + (n - 1 - i) * 1000).toISOString(),
  }));

  it("jawabanBenar: 2500 baris dengan batas 1000 per tanggapan → semua kembali, urut lama → baru", async () => {
    const { g, halaman } = klienBerbatas(jawabanKe(2500));
    const d = await g.jawabanBenar("u1");
    expect(d.map((j) => j.templatId)).toEqual(Array.from({ length: 2500 }, (_, i) => `t${i}`));
    expect(halaman).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });
  it("jawabanBenar: berhenti di 5000 terbaru", async () => {
    const { g, halaman } = klienBerbatas(jawabanKe(6200));
    const d = await g.jawabanBenar("u1");
    expect(d).toHaveLength(5000);
    expect([d[0].templatId, d.at(-1)!.templatId]).toEqual(["t1200", "t6199"]);
    expect(halaman).toHaveLength(5);
  });
  it("milikGame: 4 tabel, titah disaring tanggal", async () => {
    const { g, log } = klienTabel({
      bangunan_milik: [{ bangunan: "lumbung", level: 2, petak: 4 }],
      avatar: { pakaian: "p1", bingkai: null },
      titah_klaim: [{ titah: "t1" }],
      event_klaim: [{ event: "kartini", tingkat: 0 }],
    });
    expect(await g.milikGame("u1", "2026-11-29")).toEqual({
      bangunan: [{ id: "lumbung", level: 2, petak: 4 }], avatar: { pakaian: "p1", bingkai: null },
      titahDiklaim: ["t1"], eventDiklaim: [{ event: "kartini", tingkat: 0 }],
    });
    for (const q of log) expect(q.rantai).toContainEqual(["eq", ["siswa_id", "u1"]]);
    expect(log.find((q) => q.tabel === "titah_klaim")!.rantai).toContainEqual(["eq", ["tanggal", "2026-11-29"]]);
  });
  it("milikGame siswa baru → kosong; galat DB dilempar", async () => {
    expect(await klienTabel({}).g.milikGame("u1", "2026-11-29")).toEqual({
      bangunan: [], avatar: { pakaian: null, bingkai: null }, titahDiklaim: [], eventDiklaim: [],
    });
    const rusak = klienTabel({}, undefined, "boom").g;
    await expect(rusak.milikGame("u1", "2026-11-29")).rejects.toThrow(/boom/);
    await expect(rusak.statusSemua("u1")).rejects.toThrow(/boom/);
    await expect(rusak.jawabanBenar("u1")).rejects.toThrow(/boom/);
  });
});
