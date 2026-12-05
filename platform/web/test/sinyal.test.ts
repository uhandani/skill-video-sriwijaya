import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GalatLayanan, denganSinyal, layananBersinyal } from "../src/sinyal";
import type { Layanan } from "../src/data/layanan";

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
    dompet: vi.fn(async () => ({ xp: 5, bintang: 1, bata: 3, kayu: 0, emas: 0, rempah: 0, songket: 0, apiObor: 1, terakhirBelajar: null })),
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
});
