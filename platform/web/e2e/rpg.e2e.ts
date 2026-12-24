import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import type { PreviewServer } from "vite";
import { halamanHp, jawab, masukDemo, mulai } from "./bantu";

let server: PreviewServer, browser: Browser, url: string;
beforeAll(async () => ({ server, browser, url } = await mulai()));
afterAll(async () => { await browser?.close(); await new Promise<void>((r) => server?.httpServer.close(() => r())); });

const arena = async (p: Page) => {
  const a = p.getByTestId("arena");
  const [bos, aku, combo, aksi, kelas] = await Promise.all([...["data-bos", "data-aku", "data-combo", "data-aksi", "class"].map((x) => a.getAttribute(x))]);
  return { bos: Number(bos), aku: Number(aku), combo: Number(combo), aksi, sakti: kelas!.includes("sakti") };
};
const lanjut = async (p: Page) => { await p.getByRole("button", { name: "Soal berikutnya" }).click(); await p.getByTestId("soal").waitFor(); };

describe("tarung", () => {
  it("masuk pertama → satu ketukan sudah melawan bos; kritis, serangan balik, tangkis, lalu Mode Sakti XP ×2", async () => {
    const p = await halamanHp(browser);
    await masukDemo(p, url);
    await p.getByTestId("spanduk").click();
    await p.getByTestId("soal").waitFor(); // langsung soal, tanpa modul
    expect(await arena(p)).toMatchObject({ bos: 100, aku: 100 });

    await jawab(p);
    await p.getByText("Benar!").waitFor();
    expect(await arena(p)).toMatchObject({ aksi: "kritis", bos: 65, combo: 1 });

    // Pola salah pertama tertahan perisai (mulai 1, +1 dari kritis); yang ketiga mengenai HP.
    await lanjut(p);
    for (const aksi of ["tertahan", "tertahan", "kena"]) {
      let pola = await p.getByTestId("soal").getAttribute("data-pola-contoh");
      for (let i = 0; !pola && i < 6; i++) { await jawab(p, "98765"); await p.getByRole("button", { name: /Coba soal lain/ }).click(); await p.getByTestId("soal").waitFor(); pola = await p.getByTestId("soal").getAttribute("data-pola-contoh"); }
      await jawab(p, pola!);
      await p.getByTestId("jurus-bos").waitFor();
      expect((await p.getByTestId("jurus-bos").innerText()).toLowerCase()).toContain("jurus");
      expect((await arena(p)).aksi).toBe(aksi);
      const tangkis = p.getByRole("button", { name: /Tangkis Balik/ });
      if (!(await tangkis.count())) break; // pola sama berulang → modul remedi ditawarkan
      await tangkis.click();
      await p.getByTestId("soal").waitFor();
      if (aksi === "tertahan" && (await arena(p)).bos === 65) {
        await jawab(p);
        await p.getByText("Benar!").waitFor();
        const a = await arena(p);
        expect(a.aksi).toBe("tangkis");
        expect(a.bos).toBe(65 - 18); // setengah serangan kritis
        await lanjut(p);
        break;
      }
    }

    // Combo 1 dari tangkisan; dua benar lagi → Sakti.
    await jawab(p); await p.getByText("Benar!").waitFor();
    expect((await arena(p)).sakti).toBe(false);
    await lanjut(p);
    await jawab(p); await p.getByText("Benar!").waitFor();
    expect(await arena(p)).toMatchObject({ combo: 3, sakti: true });
    await p.getByText(/XP soal ×2/i).waitFor();
  });
});

it("duel 60 detik: skor naik, jawaban salah tidak mengurangi, waktu habis → papan peringkat", async () => {
  const p = await halamanHp(browser);
  await masukDemo(p, url);
  await p.getByRole("link", { name: /Duel Cepat 60 Detik/ }).click();
  await p.getByTestId("peringkat").waitFor();
  await p.clock.install();
  await p.getByRole("button", { name: /Mulai Duel/ }).click();
  const soalBaru = async (lama: string | null) => { await p.waitForFunction((l) => { const s = document.querySelector("[data-testid=soal]")?.getAttribute("data-soal-id"); return !!s && s !== l; }, lama); };
  const skor: number[] = [];
  let id: string | null = null;
  for (const isi of [undefined, undefined, "98765"]) {
    await soalBaru(id);
    id = await p.getByTestId("soal").getAttribute("data-soal-id");
    await jawab(p, isi);
    await soalBaru(id);
    await p.clock.runFor(1000);
    skor.push(Number(await p.getByTestId("duel-skor").innerText()));
  }
  expect(skor[0]).toBe(100);
  expect(skor[1]).toBeGreaterThan(200); // bonus combo
  expect(skor[2]).toBe(skor[1]);
  await p.clock.runFor(61_000);
  await p.getByTestId("duel-akhir").waitFor();
  expect(await p.getByTestId("duel-akhir").innerText()).toBe(`${skor[2]} poin`);
  await p.locator('[data-testid="peringkat"] .saya').waitFor();
  expect(await p.locator('[data-testid="peringkat"] .saya').innerText()).toContain(String(skor[2]));
  await p.getByRole("button", { name: /Tantang Teman/ }).waitFor();
  await p.close();
});

it("Titah tuntas → peti terbuka sekali; simpul lancar → kartu rapor PNG 1080×1920; klasemen naik", async () => {
  const p = await halamanHp(browser);
  await p.clock.setFixedTime(new Date("2027-01-14T03:00:00Z")); // tanggal menentukan titah (5 benar + 2 simpul) dan isi peti
  await masukDemo(p, url);
  await expect(p.locator('[data-testid="klasemen"] .saya').innerText()).resolves.toMatch(/^6\s+Kamu\s+0 XP/);
  await p.getByTestId("spanduk").click();
  let kartu = false;
  for (let i = 0; i < 12; i++) {
    await jawab(p);
    await p.getByText(/Benar!|Lancar!/).first().waitFor();
    if (await p.getByRole("link", { name: "Lanjut ke simpul berikut" }).count()) {
      if (!kartu) {
        kartu = true;
        await p.getByRole("button", { name: /Bagikan Kartu/ }).click();
        await p.getByTestId("kartu-rapor").waitFor();
        const [unduh] = await Promise.all([p.waitForEvent("download"), p.getByRole("link", { name: "Unduh PNG" }).click()]);
        const png = readFileSync((await unduh.path())!);
        expect(png.subarray(1, 4).toString()).toBe("PNG");
        expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1920]);
        await p.getByRole("button", { name: "Tutup" }).click();
      }
      await p.getByRole("link", { name: "Lanjut ke simpul berikut" }).click();
      await p.getByRole("button", { name: "Mulai soal" }).click();
    } else await p.getByRole("button", { name: "Soal berikutnya" }).click();
  }
  expect(kartu).toBe(true);
  await p.getByRole("link", { name: /Beranda/ }).click();
  const peti = p.getByTestId("peti");
  await peti.getByRole("button", { name: "Buka Peti" }).click();
  await p.getByRole("button", { name: "Simpan ke lumbung" }).click();
  await expect(peti.getByRole("button", { name: "Buka Peti" }).count()).resolves.toBe(0);
  await expect(p.getByTestId("api").getAttribute("data-nyala")).resolves.toBe("menyala");
  await expect(p.locator('[data-testid="klasemen"] .saya').innerText()).resolves.toMatch(/^[12]\s/); // dari peringkat 6
  await expect(p.getByRole("alert").count()).resolves.toBe(0);
});

it("tombol suara: bisu tersimpan setelah halaman dimuat ulang", async () => {
  const p = await halamanHp(browser);
  await p.goto(`${url}/?demo=1`);
  await p.getByRole("button", { name: "Matikan suara" }).click();
  await p.getByRole("button", { name: "Nyalakan suara" }).waitFor();
  await p.reload();
  await p.getByRole("button", { name: "Nyalakan suara" }).waitFor();
});

it.each([[320, 640], [360, 740], [390, 844]])("HP %i×%i: tidak melebar ke samping, tombol jawaban ≥48px", async (width, height) => {
  const p = await (await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true })).newPage();
  const galat: string[] = [];
  p.on("pageerror", (e) => galat.push(e.message));
  // Selain halaman tidak bergeser, tidak ada isi yang terpotong diam-diam di tepi kanan (peta memang bisa digeser).
  const cekLebar = async (layar: string) => expect(await p.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const lewat = [...document.querySelectorAll(".sumber-daya > li, .tombol, .kertas, .panel, .peringkat > li, .petak, .untung, .balon")]
      .filter((e) => !e.closest(".peta-isi") && (e.getBoundingClientRect().right > w + 0.5 || (e.classList.contains("untung") && e.scrollWidth > e.clientWidth))).map((e) => `${e.className}: ${e.textContent?.slice(0, 20)}`);
    return document.documentElement.scrollWidth > w ? ["halaman melebar", ...lewat] : lewat;
  }), layar).toEqual([]);
  await masukDemo(p, url);
  await cekLebar("lobby");
  for (const layar of [/Peta/, /Kerajaan/, /Tokoh/, /Museum/, /Avatar/, /Event/]) {
    await p.getByRole("navigation", { name: "Menu game" }).getByRole("link", { name: layar }).click();
    await p.waitForTimeout(150);
    if (String(layar) === "/Kerajaan/") {
      await p.evaluate(() => (window as any).__udcationDemo.beriMaterial({ bata: 900, kayu: 900, emas: 900, rempah: 900, songket: 900 }));
      await p.getByRole("button", { name: "Petak 1 kosong" }).click();
      await p.locator('[data-testid="pilihan-bangunan"][data-id="pasar"] button').click();
      await p.locator(".untung").waitFor();
    }
    await cekLebar(String(layar));
    await p.getByRole("link", { name: /Beranda/ }).click();
    await p.getByText("Titah Raja").waitFor();
  }
  await p.getByTestId("spanduk").click();
  await p.getByTestId("soal").waitFor();
  await cekLebar("soal");
  const tinggi = await p.locator(".papan button, .baris-jawab .tombol, .baris-jawab input").evaluateAll((b) => b.map((x) => x.getBoundingClientRect().height));
  expect(tinggi.length).toBeGreaterThan(15);
  expect(Math.min(...tinggi)).toBeGreaterThanOrEqual(48);
  await jawab(p);
  await p.getByText("Benar!").waitFor();
  await cekLebar("benar + guncangan");
  expect(galat).toEqual([]);
});
