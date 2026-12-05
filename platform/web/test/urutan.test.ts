import { expect, it } from "vitest";
import { buatUrutan } from "../src/urutan";

it("hanya permintaan terbaru yang diterima; jawaban terlambat diabaikan", async () => {
  const u = buatUrutan();
  const lepas: ((v: string) => void)[] = [];
  const diterima: string[] = [];
  const muat = async () => {
    const tetap = u.mulai();
    const v = await new Promise<string>((r) => lepas.push(r));
    if (tetap()) diterima.push(v);
  };
  const a = muat(), b = muat();
  lepas[1]("baru"); await b;
  lepas[0]("lama"); await a; // datang terlambat
  expect(diterima).toEqual(["baru"]);
});

it("batal() membuat permintaan berjalan tidak lagi terbaru", () => {
  const u = buatUrutan();
  const tetap = u.mulai();
  expect(tetap()).toBe(true);
  u.batal();
  expect(tetap()).toBe(false);
});
