import { afterAll, beforeAll, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import type { PreviewServer } from "vite";
import { halamanHp, mulai } from "./bantu";

let server: PreviewServer, browser: Browser, url: string;
beforeAll(async () => ({ server, browser, url } = await mulai()));
afterAll(async () => { await browser?.close(); await new Promise<void>((r) => server?.httpServer.close(() => r())); });

/** Kemajuan titah jenis `benar` di lobby, mis. "2/5" → 2. */
async function kemajuanBenar(p: Page): Promise<number> {
  const t = p.locator('[data-testid="titah"][data-jenis="benar"] [data-testid="kemajuan"]');
  await t.waitFor();
  return Number((await t.innerText()).split("/")[0]);
}

it("game: lobby & titah raja → peta babak 1 → latihan benar → chip hadiah → titah bertambah", async () => {
  const p = await halamanHp(browser);
  await p.goto(`${url}/?demo=1`);
  await p.getByRole("button", { name: "Masuk dengan Google" }).click();
  await p.getByLabel("Kode kelas").fill("kawung7");
  await p.getByRole("button", { name: "Gabung" }).click();

  // Lobby: gelar awal, Titah Raja dengan 3 titah, daftar jalur lama tetap ada
  await p.getByText("Titah Raja").waitFor();
  await expect(p.getByTestId("gelar").innerText()).resolves.toContain("Cantrik");
  await expect(p.getByTestId("titah").count()).resolves.toBe(3);
  expect(await kemajuanBenar(p)).toBe(0);
  await expect(p.getByText("Pecahan", { exact: false }).first().isVisible()).resolves.toBe(true);

  // Peta Babak 1: 6 kerajaan urut; kerajaan tanpa soal "Segera hadir"
  await p.getByRole("link", { name: /Peta/ }).first().click();
  await p.getByRole("heading", { name: /Peta Babak 1/ }).waitFor();
  expect(await p.getByTestId("nama-kerajaan").allInnerTexts()).toEqual(
    ["Kutai", "Tarumanagara", "Sriwijaya", "Mataram Kuno", "Singhasari", "Majapahit"]);
  const sriwijaya = p.locator('[data-testid="kerajaan"][data-id="sriwijaya"]');
  await expect(sriwijaya.getByRole("link", { name: /J07/ }).count()).resolves.toBe(1);
  await expect(p.locator('[data-testid="kerajaan"][data-id="kutai"]').getByText("Segera hadir").isVisible()).resolves.toBe(true);

  // Tes J07 dari peta, lalu kembali ke lobby (jawaban diagnostik bisa saja benar: catat kemajuan sekarang)
  await sriwijaya.getByRole("link", { name: /J07/ }).click();
  for (let i = 0; i < 40 && !p.url().includes("/hasil/"); i++) {
    await p.getByLabel("Jawaban").fill("0");
    await p.getByRole("button", { name: "Periksa" }).click();
    await p.waitForTimeout(50);
  }
  expect(p.url()).toContain("/hasil/J07");
  await p.getByRole("link", { name: /UDcation/ }).click();
  const sebelum = await kemajuanBenar(p);

  // Latihan J07, jawab benar dengan kunci demo → chip hadiah +XP & material
  await p.getByRole("link", { name: /Lanjut latihan/ }).first().click();
  await p.getByRole("button", { name: "Mulai soal" }).click();
  const soalId = (await p.getByTestId("soal").getAttribute("data-soal-id"))!;
  const kunci = await p.evaluate((id) => (window as any).__udcationDemo.kunci(id) as Promise<string>, soalId);
  await p.getByLabel("Jawaban").fill(kunci);
  await p.getByRole("button", { name: "Periksa" }).click();
  await p.getByTestId("hadiah-chip").first().waitFor();
  const chip = await p.getByTestId("hadiah-chip").allInnerTexts();
  expect(chip.join(" ")).toMatch(/\+[1-9]\d* XP/);
  expect(chip.join(" ")).toMatch(/\+[1-9]\d* bata/);

  // Kembali ke lobby: kemajuan titah "benar" bertambah satu
  await p.getByRole("link", { name: /Beranda/ }).click();
  await p.getByText("Titah Raja").waitFor();
  expect(await kemajuanBenar(p)).toBe(sebelum + 1);
});

it("klaim titah: ketuk ganda → hadiah masuk sekali, titah jadi 'Diklaim'", async () => {
  const p = await halamanHp(browser);
  await p.goto(`${url}/?demo=1`);
  await p.getByRole("button", { name: "Masuk dengan Google" }).click();
  await p.getByLabel("Kode kelas").fill("kawung7");
  await p.getByRole("button", { name: "Gabung" }).click();
  await p.getByText("Titah Raja").waitFor();
  const titah = p.locator('[data-testid="titah"][data-jenis="benar"]');
  const target = Number((await titah.getByTestId("kemajuan").innerText()).split("/")[1]);
  const hadiahXp = Number(/\+(\d+) XP/.exec(await titah.innerText())![1]);

  await p.getByRole("link", { name: /Mulai tes/ }).first().click();
  for (let i = 0; i < 40 && !p.url().includes("/hasil/"); i++) {
    await p.getByLabel("Jawaban").fill("0");
    await p.getByRole("button", { name: "Periksa" }).click();
    await p.waitForTimeout(50);
  }
  await p.getByRole("link", { name: "Mulai latihan" }).click();
  await p.getByRole("button", { name: "Mulai soal" }).click();
  for (let n = 0; n < target; n++) {
    const soalId = (await p.getByTestId("soal").getAttribute("data-soal-id"))!;
    const kunci = await p.evaluate((id) => (window as any).__udcationDemo.kunci(id) as Promise<string>, soalId);
    await p.getByLabel("Jawaban").fill(kunci);
    await p.getByRole("button", { name: "Periksa" }).click();
    await p.getByRole("button", { name: "Soal berikutnya" }).or(p.getByRole("link", { name: "Lanjut ke simpul berikut" })).first().waitFor();
    if (n + 1 === target) break;
    if (await p.getByRole("link", { name: "Lanjut ke simpul berikut" }).count()) {
      await p.getByRole("link", { name: "Lanjut ke simpul berikut" }).click();
      await p.getByRole("button", { name: "Mulai soal" }).click();
    } else await p.getByRole("button", { name: "Soal berikutnya" }).click();
    await p.getByTestId("soal").waitFor();
  }

  await p.getByRole("link", { name: /UDcation/ }).click();
  await titah.getByRole("button", { name: "Klaim" }).waitFor();
  const xp = async () => Number(/(\d+) XP/.exec(await p.getByTestId("dompet").innerText())![1]);
  const sebelum = await xp();
  await titah.getByRole("button", { name: "Klaim" }).dblclick();
  await titah.getByText("Diklaim").waitFor();
  await expect(titah.getByRole("button", { name: "Klaim" }).count()).resolves.toBe(0);
  await expect(p.getByRole("alert").count()).resolves.toBe(0);
  expect(await xp()).toBe(sebelum + hadiahXp);
});

async function masukDemo(p: Page) {
  await p.goto(`${url}/?demo=1`);
  await p.getByRole("button", { name: "Masuk dengan Google" }).click();
  await p.getByLabel("Kode kelas").fill("kawung7");
  await p.getByRole("button", { name: "Gabung" }).click();
  await p.getByText("Titah Raja").waitFor();
}
const keLayar = async (p: Page, menu: RegExp, judul: RegExp) => {
  await p.getByRole("navigation", { name: "Menu game" }).getByRole("link", { name: menu }).click();
  await p.getByRole("heading", { name: judul }).waitFor();
};
const keBeranda = async (p: Page) => { await p.getByRole("link", { name: /Beranda/ }).click(); await p.getByText("Titah Raja").waitFor(); };

it("kerajaanku: material kurang → material cukup → bangun Lumbung (ketuk ganda) → petak terisi, kemakmuran 10", async () => {
  const p = await halamanHp(browser);
  await masukDemo(p);
  await keLayar(p, /Kerajaanku/, /Kerajaanku/);
  expect(await p.getByTestId("kemakmuran").innerText()).toMatch(/\b0\b/);
  await expect(p.getByTestId("petak").count()).resolves.toBe(9);

  // Dompet awal 0 → Lumbung: pesan ramah material kurang
  await p.getByRole("button", { name: "Petak 1 kosong" }).click();
  const lumbung = p.locator('[data-testid="pilihan-bangunan"][data-id="lumbung"]');
  await expect(lumbung.innerText()).resolves.toMatch(/kurang/i);
  await lumbung.getByRole("button", { name: "Bangun Lumbung" }).click();
  await p.getByText("Material belum cukup — ayo latihan lagi!").waitFor();

  // Kait uji demo: material seharga Lumbung level 1 (20 bata, 15 kayu)
  await p.evaluate(() => (window as any).__udcationDemo.beriMaterial({ bata: 20, kayu: 15 }) as Promise<void>);
  await keBeranda(p);
  await keLayar(p, /Kerajaanku/, /Kerajaanku/);
  await p.getByRole("button", { name: "Petak 1 kosong" }).click();
  await expect(lumbung.innerText()).resolves.toMatch(/cukup/i);
  await lumbung.getByRole("button", { name: "Bangun Lumbung" }).dblclick();

  const petak = p.locator('[data-testid="petak"][data-petak="0"]');
  await petak.getByText("Lumbung").waitFor();
  await expect(petak.locator("img").count()).resolves.toBe(1); // gambar bangunan
  expect(await p.getByTestId("kemakmuran").innerText()).toMatch(/\b10\b/);
  await expect(p.getByRole("alert").count()).resolves.toBe(0);
  await expect(p.getByTestId("dompet").innerText()).resolves.toMatch(/\b0 bata/); // terpotong sekali, tidak minus

  // Bangunan milik → Naikkan (biaya level 2)
  await petak.click();
  await expect(p.getByTestId("detail-bangunan").innerText()).resolves.toMatch(/45/);
  await expect(p.getByRole("button", { name: /Naikkan/ }).count()).resolves.toBe(1);
});

it("avatar, tokoh, museum, event kartini", async () => {
  const p = await halamanHp(browser);
  await masukDemo(p);

  // Avatar: pakaian bebas syarat bisa dipakai; kebaya kartini terkunci dengan syaratnya
  await keLayar(p, /Avatar/, /Avatar/);
  const beskap = p.locator('[data-testid="pakaian"][data-id="beskap"]');
  await beskap.getByRole("button", { name: "Pakai" }).click();
  await beskap.getByText("Dipakai").waitFor();
  await expect(p.getByTestId("avatar-besar").getAttribute("data-pakaian")).resolves.toBe("beskap");
  const kebaya = p.locator('[data-testid="pakaian"][data-id="kebaya-kartini"]');
  await expect(kebaya.getByRole("button", { name: "Pakai" }).count()).resolves.toBe(0);
  await expect(kebaya.innerText()).resolves.toMatch(/Terkunci.*Hari Kartini/);
  await keBeranda(p);
  await expect(p.getByLabel("Avatar").getAttribute("data-pakaian")).resolves.toBe("beskap");

  // Tokoh: 11 kartu, terkunci dengan syarat
  await keLayar(p, /Tokoh/, /Tokoh/);
  await expect(p.getByTestId("tokoh").count()).resolves.toBe(11);
  await expect(p.locator('[data-testid="tokoh"][data-id="mulawarman"]').innerText()).resolves.toMatch(/Kuasai Kutai/);
  await keBeranda(p);

  // Museum: 12 peninggalan, ensiklopedia 0/12
  await keLayar(p, /Museum/, /Museum/);
  await expect(p.getByTestId("peninggalan").count()).resolves.toBe(12);
  await expect(p.getByTestId("ensiklopedia").innerText()).resolves.toContain("0/12");
  // Kartu yang sudah utuh: fakta panjang harus turun baris, tidak terpotong di tepi.
  expect(await p.getByTestId("peninggalan").first().evaluate((el) => {
    const uji = el.cloneNode(true) as HTMLElement;
    uji.classList.add("utuh");
    const kotak = Object.assign(document.createElement("div"), { className: "tahukah", innerHTML: `<p>${"fakta panjang ".repeat(20)}</p>` });
    uji.append(kotak);
    el.parentElement!.append(uji);
    const meluap = kotak.scrollWidth - kotak.clientWidth;
    uji.remove();
    return meluap;
  })).toBe(0);
  const yupa = p.locator('[data-testid="peninggalan"][data-id="prasasti-yupa"]');
  await expect(yupa.innerText()).resolves.toContain("Peninggalan misteri"); // nama asli disembunyikan sampai utuh
  await expect(yupa.innerText()).resolves.not.toMatch(/Yupa/);
  await expect(yupa.getByRole("progressbar").getAttribute("aria-label")).resolves.not.toMatch(/Yupa/);
  await keBeranda(p);

  // Event: Hari Kartini, jadwal 14–28 April, di luar tanggal → klaim nonaktif
  await keLayar(p, /Event/, /Hari Kartini/);
  await expect(p.getByTestId("jadwal").innerText()).resolves.toContain("14–28 April 2027");
  await expect(p.getByTestId("status-event").innerText()).resolves.toMatch(/Belum mulai/);
  for (const b of await p.getByRole("button", { name: /Klaim/ }).all()) expect(await b.isDisabled()).toBe(true);
});
