import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BATAS_KELUAR_MS, GalatDitinggalkan, GalatLayanan, buatKendali, denganSinyal, layananBersinyal, sekaliCoba } from "../src/sinyal";
import { layananServer } from "../src/data/layananServer";
import type { Layanan, ProfilGame } from "../src/data/layanan";

beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.useRealTimers(); delete (globalThis as { __udcationPutus?: boolean }).__udcationPutus; });

describe("denganSinyal", () => {
  it("gagal 2× lalu berhasil → hasil dikembalikan; saatPutus(true) lalu saatPutus(false)", async () => {
    let n = 0;
    const fn = vi.fn(async () => { if (++n <= 2) throw new TypeError("Failed to fetch"); return "ok"; });
    const putus: boolean[] = [];
    const p = denganSinyal(fn, (b) => putus.push(b));
    await vi.advanceTimersByTimeAsync(0);
    expect(putus).toEqual([true]);
    await vi.advanceTimersByTimeAsync(1000); // jeda 1s → percobaan ke-2 gagal
    expect(fn).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1999);
    expect(fn).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1); // jeda 2s → percobaan ke-3 berhasil
    await expect(p).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(3);
    expect(putus).toEqual([true, false]);
  });

  it("berhasil langsung → saatPutus tidak dipanggil", async () => {
    const saat = vi.fn();
    await expect(denganSinyal(async () => 7, saat)).resolves.toBe(7);
    expect(saat).not.toHaveBeenCalled();
  });

  it("fn menggantung > batas (8000 ms) → dianggap putus & diulang", async () => {
    let n = 0;
    const fn = vi.fn(() => (++n === 1 ? new Promise<string>(() => {}) : Promise.resolve("lanjut")));
    const putus: boolean[] = [];
    const p = denganSinyal(fn, (b) => putus.push(b));
    await vi.advanceTimersByTimeAsync(7999);
    expect(putus).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(putus).toEqual([true]);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(p).resolves.toBe("lanjut");
    expect(fn).toHaveBeenCalledTimes(2);
    expect(putus).toEqual([true, false]);
  });

  it("jeda 1s, 2s, 4s, 8s lalu tetap 8s", async () => {
    const waktu: number[] = [];
    const awal = Date.now();
    let n = 0;
    const p = denganSinyal(async () => { waktu.push(Date.now() - awal); if (++n < 7) throw new Error("putus"); return n; }, () => {});
    await vi.advanceTimersByTimeAsync(40_000);
    await expect(p).resolves.toBe(7);
    expect(waktu).toEqual([0, 1000, 3000, 7000, 15000, 23000, 31000]);
  });

  it("galat HTTP 400 ({galat}) tidak diulang — dilempar", async () => {
    const fn = vi.fn(async () => { throw new GalatLayanan(400, "kedaluwarsa"); });
    const saat = vi.fn();
    await expect(denganSinyal(fn, saat)).rejects.toMatchObject({ status: 400, galat: "kedaluwarsa" });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(saat).not.toHaveBeenCalled();
  });

  it("401 dilempar; galat pasti setelah putus tetap menutup penjaga (saatPutus(false))", async () => {
    let n = 0;
    const fn = vi.fn(async () => { if (++n === 1) throw new Error("putus"); throw new GalatLayanan(401, "belum-masuk"); });
    const putus: boolean[] = [];
    const p = denganSinyal(fn, (b) => putus.push(b));
    const cek = expect(p).rejects.toMatchObject({ status: 401 });
    await vi.advanceTimersByTimeAsync(1000);
    await cek;
    expect(putus).toEqual([true, false]);
  });
});

describe("layananBersinyal", () => {
  const dasar = (): Layanan => ({
    soalBaru: vi.fn(async (simpul: string) => ({ soalId: "s1", teks: "1/2 + 1/3 = ?", simpul })),
    jawab: vi.fn(async () => { throw new Error("tak dipakai"); }),
    diagnostikMulai: vi.fn(async () => ({ soalId: "d1", teks: "?", simpul: "J07-01", nomor: 1 })),
    duelMulai: vi.fn(async () => { throw new Error("tidak dipakai"); }),
    klasemen: vi.fn(async () => ({ minggu: [], duel: [], mulaiMinggu: "2026-12-21" })),
    dompet: vi.fn(async () => ({ xp: 5, bintang: 1, bata: 3, kayu: 0, emas: 0, rempah: 0, songket: 0, apiObor: 1, terakhirBelajar: null })),
    profil: vi.fn(async () => ({ kemakmuran: 7 }) as unknown as ProfilGame),
    aksi: vi.fn(async () => ({ kemakmuran: 8 }) as unknown as ProfilGame),
  });

  it("window.__udcationPutus = true → perilaku putus sampai dimatikan", async () => {
    const l = dasar();
    const putus: boolean[] = [];
    (globalThis as { __udcationPutus?: boolean }).__udcationPutus = true;
    const p = layananBersinyal(l, (b) => putus.push(b)).dompet();
    await vi.advanceTimersByTimeAsync(3000);
    expect(l.dompet).not.toHaveBeenCalled();
    expect(putus).toEqual([true]);
    (globalThis as { __udcationPutus?: boolean }).__udcationPutus = false;
    await vi.advanceTimersByTimeAsync(4000);
    await expect(p).resolves.toMatchObject({ xp: 5, bata: 3 });
    expect(putus).toEqual([true, false]);
  });

  it("meneruskan argumen", async () => {
    const l = dasar();
    await expect(layananBersinyal(l, () => {}).soalBaru("J07-02", "latihan")).resolves.toMatchObject({ simpul: "J07-02" });
    expect(l.soalBaru).toHaveBeenCalledWith("J07-02", "latihan");
  });

  it("profil & aksi lewat penjaga, argumen aksi diteruskan", async () => {
    const l = dasar();
    const j = layananBersinyal(l, () => {});
    await expect(j.profil()).resolves.toMatchObject({ kemakmuran: 7 });
    await expect(j.aksi({ jenis: "klaim-titah", titah: "benar-5" })).resolves.toMatchObject({ kemakmuran: 8 });
    expect(l.aksi).toHaveBeenCalledWith({ jenis: "klaim-titah", titah: "benar-5" });
  });
});

describe("jalan keluar saat putus lama", () => {
  const selaluPutus = () => vi.fn(async (): Promise<string> => { throw new TypeError("Failed to fetch"); });

  it("saatMenyerah(true) setelah BATAS_KELUAR_MS, ulang otomatis tetap jalan; false saat tersambung", async () => {
    let sambung = false;
    const fn = vi.fn(async () => { if (!sambung) throw new Error("putus"); return "ok"; });
    const menyerah: boolean[] = [];
    const p = denganSinyal(fn, () => {}, { saatMenyerah: (b) => menyerah.push(b) });
    await vi.advanceTimersByTimeAsync(BATAS_KELUAR_MS - 1);
    expect(menyerah).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(menyerah).toEqual([true]);
    const n = fn.mock.calls.length;
    await vi.advanceTimersByTimeAsync(8000);
    expect(fn.mock.calls.length).toBe(n + 1);
    sambung = true;
    await vi.advanceTimersByTimeAsync(8000);
    await expect(p).resolves.toBe("ok");
    expect(menyerah).toEqual([true, false]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cobaLagi() memotong jeda", async () => {
    const fn = selaluPutus();
    const kendali = buatKendali();
    const p = denganSinyal(fn, () => {}, { kendali });
    const cek = expect(p).rejects.toBeInstanceOf(GalatDitinggalkan);
    await vi.advanceTimersByTimeAsync(BATAS_KELUAR_MS);
    const n = fn.mock.calls.length;
    kendali.cobaLagi();
    await vi.advanceTimersByTimeAsync(0);
    expect(fn.mock.calls.length).toBe(n + 1);
    kendali.tinggalkan();
    await cek;
  });

  it.each([
    ["saat jeda", selaluPutus()],
    ["saat percobaan menggantung", vi.fn().mockRejectedValueOnce(new Error("putus")).mockImplementation(() => new Promise<string>(() => {}))],
  ])("tinggalkan() %s menolak panggilan, menutup penjaga, dan membersihkan timer", async (_, fn) => {
    const kendali = buatKendali();
    const putus: boolean[] = [], menyerah: boolean[] = [];
    const p = denganSinyal(fn, (b) => putus.push(b), { kendali, saatMenyerah: (b) => menyerah.push(b) });
    const cek = expect(p).rejects.toBeInstanceOf(GalatDitinggalkan);
    await vi.advanceTimersByTimeAsync(BATAS_KELUAR_MS + 500);
    kendali.tinggalkan();
    await cek;
    expect(putus).toEqual([true, false]);
    expect(menyerah).toEqual([true, false]);
    expect(vi.getTimerCount()).toBe(0);
    const n = fn.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fn.mock.calls.length).toBe(n);
  });
});

describe("layananServer di balik penjaga sinyal", () => {
  const server = (...balasan: Response[]) => {
    const ambil = vi.fn(async () => balasan.shift()!);
    return { ambil, l: layananServer("https://x.test", "anon", async () => "t", ambil as unknown as typeof fetch) };
  };

  it("200 bukan JSON → dilempar, tidak diulang", async () => {
    const { ambil, l } = server(new Response("<html>portal wifi</html>", { status: 200 }));
    const saat = vi.fn();
    await expect(denganSinyal(() => l.dompet(), saat)).rejects.toMatchObject({ name: "GalatLayanan", status: 200, galat: "balasan-tak-sah" });
    expect(ambil).toHaveBeenCalledTimes(1);
    expect(saat).not.toHaveBeenCalled();
  });

  it.each([408, 429])("%i dianggap putus & diulang", async (status) => {
    const { ambil, l } = server(new Response("", { status }), Response.json({ xp: 1 }));
    const putus: boolean[] = [];
    const p = denganSinyal(() => l.dompet(), (b) => putus.push(b));
    await vi.advanceTimersByTimeAsync(1000);
    await expect(p).resolves.toEqual({ xp: 1 });
    expect(ambil).toHaveBeenCalledTimes(2);
    expect(putus).toEqual([true, false]);
  });

  it("profil: GET /profil", async () => {
    const { ambil, l } = server(Response.json({ kemakmuran: 3 }));
    await expect(l.profil()).resolves.toEqual({ kemakmuran: 3 });
    expect(ambil).toHaveBeenCalledWith("https://x.test/functions/v1/udcation/profil", expect.objectContaining({ method: "GET" }));
  });

  it("aksi: POST /aksi dengan body aksi, hasil = profil baru", async () => {
    const { ambil, l } = server(Response.json({ profil: { kemakmuran: 9 } }));
    await expect(l.aksi({ jenis: "klaim-titah", titah: "benar-5" })).resolves.toEqual({ kemakmuran: 9 });
    const [u, init] = (ambil.mock.calls[0] as unknown as [string, RequestInit]);
    expect(u).toBe("https://x.test/functions/v1/udcation/aksi");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ jenis: "klaim-titah", titah: "benar-5" });
  });

  it("aksi: 400 {galat} → GalatLayanan berkode galat, tidak diulang", async () => {
    const { ambil, l } = server(Response.json({ galat: "sudah" }, { status: 400 }));
    const saat = vi.fn();
    await expect(denganSinyal(() => l.aksi({ jenis: "klaim-titah", titah: "benar-5" }), saat))
      .rejects.toMatchObject({ name: "GalatLayanan", status: 400, galat: "sudah" });
    expect(ambil).toHaveBeenCalledTimes(1);
    expect(saat).not.toHaveBeenCalled();
  });
});

describe("sekaliCoba (data latar tanpa lapisan sinyal)", () => {
  it("berhasil → hasil; satu panggilan", async () => {
    const f = vi.fn(async () => 7);
    await expect(sekaliCoba(f)).resolves.toBe(7);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("gagal → ditolak tanpa diulang", async () => {
    const f = vi.fn(async () => { throw new Error("jaringan"); });
    await expect(sekaliCoba(f)).rejects.toThrow("jaringan");
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("lewat batas waktu → ditolak", async () => {
    const p = sekaliCoba(() => new Promise<number>(() => {}), 1000);
    const cek = expect(p).rejects.toThrow("batas waktu");
    await vi.advanceTimersByTimeAsync(1000);
    await cek;
  });
  it("kait uji putus → ditolak tanpa memanggil", async () => {
    const f = vi.fn(async () => 1);
    (globalThis as { __udcationPutus?: boolean }).__udcationPutus = true;
    try { await expect(sekaliCoba(f)).rejects.toThrow(); } finally { (globalThis as { __udcationPutus?: boolean }).__udcationPutus = false; }
    expect(f).not.toHaveBeenCalled();
  });
});
