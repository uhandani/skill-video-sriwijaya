import { afterAll, beforeAll, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import type { PreviewServer } from "vite";
import { masukDemo, mulai } from "./bantu";

let server: PreviewServer, browser: Browser, url: string;
beforeAll(async () => ({ server, browser, url } = await mulai()));
afterAll(async () => { await browser?.close(); await new Promise<void>((r) => server?.httpServer.close(() => r())); });

async function hp(lebar: number, tinggi = 844): Promise<Page> {
  const p = await (await browser.newContext({ viewport: { width: lebar, height: tinggi }, hasTouch: true })).newPage();
  p.setDefaultTimeout(8000);
  await masukDemo(p, url);
  return p;
}
async function latihan(p: Page, simpul: string) {
  await p.evaluate((r) => { history.pushState({}, "", r); dispatchEvent(new PopStateEvent("popstate")); }, `/latihan/${simpul}`);
  await p.getByRole("button", { name: "Mulai soal" }).click();
  await p.getByTestId("soal").waitFor();
}
const kunci = async (p: Page) => p.evaluate(async (i) => (window as any).__udcationDemo.kunci(i) as Promise<string>, await p.getByTestId("soal").getAttribute("data-soal-id"));
const tekan = async (p: Page, ...nama: string[]) => { for (const n of nama) await p.locator(".papan").getByRole("button", { name: n, exact: true }).click(); };
const angka = (s: string) => [...s].map((c) => (c === "-" ? "−" : c));
/** Tulis bilangan "-3/7" lewat papan: pembilang, tombol pecahan, penyebut. */
const tulis = async (p: Page, v: string) => { const [a, b] = v.split("/"); await tekan(p, ...angka(a)); if (b) await tekan(p, "Pecahan", ...angka(b)); };

it("soal pecahan tampil bersusun dan jawaban dari papan rumus dinilai benar", async () => {
  const p = await hp(390);
  await latihan(p, "J07-02");
  const soal = p.getByTestId("soal");
  expect(await soal.innerText()).not.toContain("/");
  expect(await soal.locator(".pecahan").count()).toBe(2);
  const [atas, bawah] = await soal.locator(".pecahan").first().evaluate((x) => [".atas", ".bawah"].map((k) => { const r = x.querySelector(k)!.getBoundingClientRect(); return [r.top, r.bottom, r.left + r.width / 2]; }));
  expect(atas[1]).toBeLessThanOrEqual(bawah[0] + 1); // pembilang tepat di atas garis
  expect(Math.abs(atas[2] - bawah[2])).toBeLessThan(1); // segaris tengah

  const k = await kunci(p);
  await tulis(p, k);
  const tampil = p.getByTestId("jawaban-tampil");
  if (k.includes("/")) expect(await tampil.locator(".pecahan").count()).toBe(1);
  expect(await tampil.innerText()).not.toMatch(/[/[\]]/);
  await p.getByRole("button", { name: "Periksa" }).click();
  await p.getByText("Benar!").waitFor();
});

it("kotak kosong terlihat, bisa diketuk, dan bisa dihapus", async () => {
  const p = await hp(390);
  await latihan(p, "J07-03");
  const isi = p.getByLabel("Jawaban"), tampil = p.getByTestId("jawaban-tampil");
  await tekan(p, "2", "Pecahan campuran");
  expect(await tampil.locator(".kotak-isi").count()).toBe(2);
  await tampil.locator(".bawah .kotak-isi").tap(); // langsung isi penyebut dulu
  await tekan(p, "4");
  await tampil.locator(".atas .kotak-isi").tap();
  await tekan(p, "3");
  expect(await isi.inputValue()).toBe("2 [3]/[4]");
  expect(await tampil.locator(".pecahan.campuran").count()).toBe(1);
  // papan ketik fisik: garis miring langsung menjadi pecahan
  await isi.fill("");
  await isi.pressSequentially("5/6");
  expect(await tampil.locator(".pecahan").count()).toBe(1);
  await isi.fill("");
  await tekan(p, "Pecahan", "Hapus");
  expect(await isi.inputValue()).toBe("");
});

it("rumus huruf: tombol huruf, akar, dan pangkat; umpan juga bertingkat", async () => {
  const p = await hp(360, 740);
  await latihan(p, "J13-05");
  const huruf = await p.locator(".papan-huruf button").allInnerTexts();
  expect(huruf.length).toBe(3);
  const m = /^√\((\w+)\/(\w)\)$/.exec(await kunci(p))!; // √(2E/m) atau √(2s/a)
  await tekan(p, "Akar", ...m[1], "Pecahan", m[2]);
  expect(await p.getByTestId("jawaban-tampil").locator(".akar .pecahan").count()).toBe(1);
  await p.getByRole("button", { name: "Periksa" }).click();
  await p.getByText("Benar!").waitFor();
  await p.getByRole("button", { name: "Soal berikutnya" }).click();
  await p.getByTestId("soal").waitFor();
  const salah = (await p.getByTestId("soal").getAttribute("data-pola-contoh"))!;
  await p.getByLabel("Jawaban").fill(salah);
  await p.getByRole("button", { name: "Periksa" }).click();
  await p.getByRole("button", { name: "Tunjukkan caranya" }).click();
  expect(await p.getByTestId("umpan-tunjukkan").innerText()).not.toMatch(/[/^]/);
});

it("mode langkah: tiap baris tampil sebagai rumus dan dinilai", async () => {
  const p = await hp(390);
  await latihan(p, "J12-07");
  const k = await kunci(p);
  await p.getByRole("button", { name: "Tulis langkah" }).click();
  await tekan(p, "x", "Pecahan", "2", "Kursor ke kanan", "=", ...angka(k), "Pecahan", "2"); // x/2 = k/2
  await p.getByRole("button", { name: "↵ Baris" }).click();
  expect(await p.getByTestId("langkah-lalu").locator(".pecahan").count()).toBe(2);
  await tekan(p, "Hapus"); // baris kosong: kembali menyunting baris atas
  expect(await p.getByTestId("langkah-lalu").count()).toBe(0);
  await p.getByLabel(/Satu langkah per baris/).press("Enter");
  await tekan(p, "x", "=", ...angka(k));
  await p.getByRole("button", { name: "Periksa" }).click();
  await p.getByText("Benar!").waitFor();
});

it.each([[320, 640], [360, 740], [390, 844]])("layar %ix%i: rumus panjang tidak melebar, tombol cukup besar", async (w, h) => {
  const p = await hp(w, h);
  for (const s of ["J07-03", "J07-06", "J12-07", "J13-03", "J13-05"]) {
    await latihan(p, s);
    await tekan(p, "Akar", "1", "2", "3", "Pecahan", "4", "5", "Kursor ke kanan", "Kursor ke kanan", "+", "9", "Pecahan campuran", "6", "7", "8", "Pecahan", "9", "9");
    expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), s).toBeLessThanOrEqual(0);
    const kotak = await p.locator(".papan button").evaluateAll((b) => b.map((x) => { const r = x.getBoundingClientRect(); return [r.width, r.height, r.left, innerWidth - r.right]; }));
    expect(Math.min(...kotak.map((x) => x[0]))).toBeGreaterThanOrEqual(w < 345 ? 46 : 48);
    expect(Math.min(...kotak.map((x) => x[1]))).toBeGreaterThanOrEqual(48);
    expect(Math.min(...kotak.flatMap((x) => [x[2], x[3]]))).toBeGreaterThanOrEqual(0);
    const kursor = await p.locator(".isian-rumus").evaluate((x) => { const a = x.getBoundingClientRect(), c = x.querySelector(".kursor")!.getBoundingClientRect(); return c.left >= a.left && c.right <= a.right; });
    expect(kursor, `${s}: kursor terlihat`).toBe(true);
  }
});
