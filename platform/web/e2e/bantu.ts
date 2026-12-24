import { createRequire } from "node:module";
import { preview, type PreviewServer } from "vite";
import type { Browser, Page } from "playwright";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright") as typeof import("playwright");

export async function mulai(): Promise<{ server: PreviewServer; browser: Browser; url: string }> {
  const port = 4178 + Number(process.env.VITEST_POOL_ID ?? 0); // berkas tes berjalan paralel: tiap pekerja punya port sendiri
  const server = await preview({ root: new URL("..", import.meta.url).pathname, preview: { port, strictPort: true } });
  const browser = await chromium.launch();
  return { server, browser, url: `http://localhost:${port}` };
}

export async function halamanHp(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(10_000); // gagal cepat; tunggu lebih lama ditulis eksplisit
  return p;
}

/** Masuk demo sampai lobby. Kode kelas demo sudah terisi di formulir. */
export async function masukDemo(p: Page, url: string): Promise<void> {
  await p.goto(`${url}/?demo=1`);
  await p.getByRole("button", { name: "Masuk dengan Google" }).click();
  await p.getByRole("button", { name: "Gabung" }).click();
  await p.getByText("Titah Raja").waitFor();
}

/** Isi jawaban soal yang tampil (kunci demo bila `isi` kosong), lalu Periksa. */
export async function jawab(p: Page, isi?: string): Promise<void> {
  const soal = p.getByTestId("soal");
  await soal.waitFor();
  const id = (await soal.getAttribute("data-soal-id"))!;
  await p.getByLabel("Jawaban").fill(isi ?? (await p.evaluate((i) => (window as any).__udcationDemo.kunci(i) as Promise<string>, id)));
  await p.getByRole("button", { name: "Periksa" }).click();
}
