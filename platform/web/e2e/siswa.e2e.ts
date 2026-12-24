import { afterAll, beforeAll, expect, it } from "vitest";
import type { Browser } from "playwright";
import type { PreviewServer } from "vite";
import { halamanHp, mulai } from "./bantu";

let server: PreviewServer, browser: Browser, url: string;
beforeAll(async () => ({ server, browser, url } = await mulai()));
afterAll(async () => { await browser?.close(); await new Promise<void>((r) => server?.httpServer.close(() => r())); });

it("alur siswa: masuk → gabung → diagnostik → hasil → latihan dengan feedback berlapis", async () => {
  const p = await halamanHp(browser);
  await p.goto(`${url}/?demo=1`);
  await p.getByRole("button", { name: "Masuk dengan Google" }).click();
  await p.getByLabel("Kode kelas").fill("kawung7");
  await p.getByRole("button", { name: "Gabung" }).click();

  // kepala menampilkan XP & bata dari dompet() server (demo: server palsu yang sama)
  await p.getByTestId("dompet").waitFor();
  expect(await p.getByTestId("dompet").innerText()).toMatch(/0 XP.*0 bata/);

  for (const j of ["Pecahan", "Persamaan", "Ubah rumus"]) await expect(p.getByText(j, { exact: false }).first().isVisible()).resolves.toBe(true);

  await p.getByRole("link", { name: /Mulai tes/ }).first().click();
  for (let i = 0; i < 40 && !p.url().includes("/hasil/"); i++) {
    await p.getByLabel("Jawaban").fill("0");
    await p.getByRole("button", { name: "Periksa" }).click();
    await p.waitForTimeout(50);
  }
  expect(p.url()).toContain("/hasil/J07");
  await expect(p.getByText("bolong").first().isVisible()).resolves.toBe(true);

  await p.getByRole("link", { name: "Mulai latihan" }).click();
  await p.getByRole("button", { name: "Mulai soal" }).click();

  // tombol bantu menyisipkan simbol
  await p.getByRole("button", { name: "Pangkat dua" }).click();
  expect(await p.getByLabel("Jawaban").inputValue()).toBe("²");

  const soalAwal = await p.getByTestId("soal").innerText();
  const pola = await p.getByTestId("soal").getAttribute("data-pola-contoh");
  expect(pola).toBeTruthy();
  await p.getByLabel("Jawaban").fill(pola!);
  await p.getByRole("button", { name: "Periksa" }).click();
  await expect(p.getByTestId("umpan-sebut").isVisible()).resolves.toBe(true);
  await p.getByRole("button", { name: "Tunjukkan" }).click();
  await expect(p.getByTestId("umpan-tunjukkan").isVisible()).resolves.toBe(true);
  await p.getByRole("button", { name: /Tangkis Balik/ }).click();
  const soalBaru = await p.getByTestId("soal").innerText();
  expect(soalBaru).not.toBe(soalAwal);

  // Sinyal putus saat Periksa → lapisan "Menunggu sinyal"; sinyal kembali → umpan tampil, satu baris jawaban saja.
  const jumlah = () => p.evaluate(() => (window as any).__udcationDemo.jumlahJawaban() as number);
  const sebelum = await jumlah();
  await p.getByLabel("Jawaban").fill("98765"); // salah, tak dikenal (pola sama 2× bisa memicu modul remedi)
  await p.evaluate(() => { (window as any).__udcationPutus = true; });
  await p.getByRole("button", { name: "Periksa" }).click();
  await p.getByText("Menunggu sinyal").waitFor();
  await p.waitForTimeout(2500); // beberapa percobaan ulang gagal selama putus
  expect(await jumlah()).toBe(sebelum);
  await p.evaluate(() => { (window as any).__udcationPutus = false; });
  await p.getByText("belum tepat", { exact: false }).waitFor({ timeout: 15_000 });
  await expect(p.getByText("Menunggu sinyal").count()).resolves.toBe(0);
  expect(await jumlah()).toBe(sebelum + 1);

  // Jawaban benar → hadiah; kepala menampilkan XP & bata baru dari HasilJawab.dompet
  // Soal baru dimuat saat sinyal putus: soal lama yang sudah dijawab tidak tampil & tidak bisa dijawab ulang.
  const soalLama = await p.getByTestId("soal").getAttribute("data-soal-id");
  await p.evaluate(() => { (window as any).__udcationPutus = true; });
  await p.getByRole("button", { name: "Coba soal lain" }).click();
  await p.getByText("Menunggu sinyal").waitFor();
  await expect(p.getByTestId("memuat-soal").isVisible()).resolves.toBe(true);
  await expect(p.getByTestId("soal").count()).resolves.toBe(0);
  await expect(p.getByLabel("Jawaban").count()).resolves.toBe(0);
  await p.evaluate(() => { (window as any).__udcationPutus = false; });
  await p.getByTestId("soal").waitFor({ timeout: 15_000 });
  expect(await p.getByTestId("soal").getAttribute("data-soal-id")).not.toBe(soalLama);
  await expect(p.getByLabel("Jawaban").isEnabled()).resolves.toBe(true);
  expect(await jumlah()).toBe(sebelum + 1);
  const soalId = (await p.getByTestId("soal").getAttribute("data-soal-id"))!;
  const kunci = await p.evaluate((id) => (window as any).__udcationDemo.kunci(id) as Promise<string>, soalId);
  await p.getByLabel("Jawaban").fill(kunci);
  await p.getByRole("button", { name: "Periksa" }).click();
  await p.getByText("Benar!").waitFor();
  expect(await p.getByTestId("dompet").innerText()).toMatch(/[1-9]\d* XP.*[1-9]\d* bata/);

  // Putus lama (jam palsu) → tombol keluar muncul; "Kembali ke beranda" menutup lapisan.
  await p.clock.install();
  await p.evaluate(() => { (window as any).__udcationPutus = true; });
  await p.getByRole("button", { name: "Soal berikutnya" }).click();
  await p.getByText("Menunggu sinyal").waitFor();
  await expect(p.getByRole("button", { name: "Kembali ke beranda" }).count()).resolves.toBe(0);
  await p.clock.runFor(46_000);
  await expect(p.getByRole("button", { name: "Coba lagi" }).isVisible()).resolves.toBe(true);
  await p.getByRole("button", { name: "Kembali ke beranda" }).click();
  await p.getByRole("link", { name: /Mulai tes|Latihan|Lanjut/ }).first().waitFor();
  expect(new URL(p.url()).pathname).toBe("/");
  await expect(p.getByText("Menunggu sinyal").count()).resolves.toBe(0);
  await expect(p.getByRole("alert").count()).resolves.toBe(0);
});
