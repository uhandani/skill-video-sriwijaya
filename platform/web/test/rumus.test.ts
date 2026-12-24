import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SEMUA_TEMPLAT } from "../../konten/templat";
import { bacaBilangan } from "../../src/baca";
import { bacaEkspresi, nilai, setara, variabelDari } from "../../src/ekspresi";
import { keTeks } from "../../src/pecahan";
import { buatSoal } from "../../src/templat";
import Rumus, { SoalTeks, letakKursor } from "../src/rumus/Rumus";
import { geser, rapikan, sunting, type Isi, type Kunci } from "../src/rumus/editor";
import { bagianSoal, hurufRumus, keLinear, urai, type Potongan } from "../src/rumus/urai";

/** Bentuk ringkas: pecahan {atas|bawah}, campuran &, akar √{}, pangkat ^{}, kotak kosong □. */
const T = (d: Potongan[]): string => d.map((p) => p.k === "teks" ? p.s : p.k === "kosong" ? "□" : p.k === "indeks" ? `_${p.s}`
  : p.k === "pangkat" ? `^{${T(p.isi)}}` : p.k === "akar" ? `√{${T(p.isi)}}` : `${p.campuran ? "&" : ""}{${T(p.atas)}|${T(p.bawah)}}`).join("");
const prosa = (t: string) => T(urai(t)), jw = (t: string) => T(urai(t, { jawaban: true }));
const html = (teks: string, jawaban = false) => renderToStaticMarkup(createElement(Rumus, { teks, jawaban }));

describe("urai teks soal & umpan", () => {
  it.each([
    ["1/7 + 3/7 = …", "{1|7} + {3|7} = …"], ["4 1/2 + 5 3/10", "4&{1|2} + 5&{3|10}"], ["x/6 + 1 = −5", "{x|6} + 1 = −5"],
    ["2 1/3 = (2×3 + 1)/3 = 7/3", "2&{1|3} = {2×3 + 1|3} = {7|3}"], ["(utuh × penyebut + pembilang) / penyebut", "{utuh × penyebut + pembilang|penyebut}"],
    ["v = √(2E/m), bukan √(2E)/m.", "v = √{{2E|m}}, bukan {√{2E}|m}."], ["m = 2E/v²", "m = {2E|v^{2}}"], ["E = ½·m·v²", "E = {1|2}·m·v^{2}"],
    ["N/(m/s²) = kg", "{N|{m|s^{2}}} = kg"], ["a = (v − u)/t", "a = {v − u|t}"], ["3 + (2/6 + 3/6)", "3 + ({2|6} + {3|6})"], ["v = v₀ + a·t", "v = v_0 + a·t"],
    ["'a/b bagian dari w' = a/b × w", "'{a|b} bagian dari w' = {a|b} × w"], ["-9x = −27", "−9x = −27"],
  ])("%s", (a, b) => expect(prosa(a)).toBe(b));

  it.each(["kali/bagi → tambah/kurang", "'ditambah lagi/seluruhnya'", "MTK & fisika", "per-tujuh, FPB-nya", "km/jam", "2 + 3 × 4 = 14"])("kata biasa tetap: %s", (t) => expect(prosa(t)).toBe(t));

  it("tidak ada garis miring tersisa di soal, kunci, pola, umpan, dan modul", () => {
    const sisa = (t: string) => t.replace(/<[^>]+>/g, "").match(/[\d\p{L})]? ?\/ ?[\d(]|(?<!\p{L})\p{L}\/\p{L}(?!\p{L})|\^|\*/gu);
    for (const t of SEMUA_TEMPLAT) for (const s of [1, 2, 3, 7, 11]) {
      const q = buatSoal(t, s);
      expect(sisa(renderToStaticMarkup(createElement(SoalTeks, { teks: q.teks }))), q.teks).toBeNull();
      for (const j of [q.kunci, ...q.pola.map((p) => p.jawaban)]) {
        const teks = j.jenis === "bilangan" ? keTeks(j.nilai) : j.teks;
        expect(sisa(html(teks, true)), teks).toBeNull();
      }
    }
    for (const p of JSON.parse(readFileSync(new URL("../../konten/pola-salah.json", import.meta.url), "utf8"))) for (const t of [p.sebut, p.tunjukkan]) expect(sisa(html(t)), t).toBeNull();
    const map = new URL("../../konten/modul/", import.meta.url);
    for (const f of readdirSync(map)) for (const b of readFileSync(new URL(f, map), "utf8").split("\n")) expect(sisa(html(b.replace(/\*\*|`/g, ""))), b).toBeNull();
  });

  it("isi teks utuh: tidak ada kata yang hilang", () => {
    const t = "Untuk x + 3 = 11, hitung 2/7 lalu √(2s/a); lihat (langkah 1).";
    expect(html(t).replace(/<[^>]+>/g, "")).toBe("Untuk x + 3 = 11, hitung 2 per 7 lalu akar dari 2s per a; lihat (langkah 1).");
  });
});

describe("bagian soal", () => {
  it("memisahkan perintah, rumus, dan catatan", () => {
    expect(bagianSoal("Hitung: 1/7 + 3/7 = … Tulis jawaban paling sederhana.")).toEqual({ perintah: "Hitung", rumus: "1/7 + 3/7 = …", catatan: ["Tulis jawaban paling sederhana."] });
    expect(bagianSoal("Selesaikan: x/6 + 1 = −5. Berapa nilai x?")).toEqual({ perintah: "Selesaikan", rumus: "x/6 + 1 = −5", catatan: ["Berapa nilai x?"] });
    expect(bagianSoal("Sawah Nyoman luasnya 2 hektare.")).toBeNull();
    for (const t of SEMUA_TEMPLAT) { const q = buatSoal(t, 3).teks; if (/^(Hitung|Selesaikan|Rumus):/.test(q)) expect(bagianSoal(q), q).not.toBeNull(); }
  });
  it("huruf tombol = variabel rumus", () => {
    expect(hurufRumus("Rumus: ρ = m/V (ρ = massa jenis, m = massa, V = volume). Ubah rumus itu menjadi m = … (tulis dengan huruf).")).toEqual(["ρ", "m", "V"]);
    for (const t of SEMUA_TEMPLAT.filter((x) => x.id.startsWith("T-J13"))) for (const s of [1, 2, 3, 4, 5, 6]) {
      const q = buatSoal(t, s);
      if (q.kunci.jenis === "ekspresi") expect(hurufRumus(q.teks)).toEqual(expect.arrayContaining(variabelDari(bacaEkspresi(q.kunci.teks)!)));
    }
    expect(hurufRumus("Selesaikan: 2x = 8. Berapa nilai x?")).toEqual([]);
  });
});

/** Jalankan tombol berurutan: "P" pecahan, "C" campuran, "A" akar, "<" hapus, "l"/"r" panah; lainnya diketik. */
const tombol = (urut: string, awal: Isi = { s: "", k: 0 }) => [...urut].reduce((i, c) => sunting(i, (({ P: "pecahan", C: "campuran", A: "akar", "<": "hapus", l: "kiri", r: "kanan" }) as Record<string, Kunci>)[c] ?? { ketik: c }), awal);

describe("kotak jawaban ala Equation", () => {
  it.each([
    ["3P7", "3/7"], ["P3P7", "3/7"], ["-3P4", "-3/4"], ["1C3P4", "1 3/4"], ["C1r3P4", "1 3/4"], ["P-3r4", "-3/4"], ["P3r-4", "-3/4"],
    ["(v-u)Pa", "(v-u)/a"], ["Pv-ura", "(v-u)/a"], ["2sPt²", "2s/t²"], ["sP2t²", "s/(2t²)"], ["A2sPa", "√(2s/a)"], ["A2srPa", "√(2s)/a"], ["mPV", "m/V"], ["ρV", "ρV"],
    ["x=8P2", "x=8/2"], ["3P7r+1", "3/7+1"], ["12", "12"], ["½", "½"], ["3/7", "3/7"], ["x=1C1P2", "x=(1+1/2)"],
  ])("%s → %s", (urut, linear) => expect(keLinear(tombol(urut).s)).toBe(linear));

  it("campuran yang diketik biasa ikut dibaca sebagai campuran dalam rumus, tetapi tidak di jawaban bilangan", () => {
    expect(keLinear("x = 1 1/2")).toBe("x = (1+1/2)");
    expect(keLinear("1 1/2")).toBe("1 1/2");
    expect(nilai(bacaEkspresi("(1+1/2)")!, {})).toBe(1.5);
  });
  it("yang tampil bertingkat, kotak kosong terlihat", () => {
    expect(jw(tombol("3P").s)).toBe("{3|□}"); expect(jw(tombol("P").s)).toBe("{□|□}"); expect(jw(tombol("C").s)).toBe("□&{□|□}"); expect(jw(tombol("A").s)).toBe("√{□}");
    expect(jw("3/")).toBe("{3|□}"); expect(jw("2^")).toBe("2^{□}"); expect(html("3/", true)).toContain("kotak-isi");
  });
  it("jawaban belum lengkap tidak dibaca sebagai jawaban lain", () => {
    for (const u of ["3P", "P", "Prr4", "1C", "C1", "A"]) expect(bacaBilangan(keLinear(tombol(u).s)), u).toBeNull();
  });
  it("hapus membongkar bentuk selangkah demi selangkah sampai kosong", () => {
    expect(tombol("3P<")).toEqual({ s: "3", k: 1 });
    expect(tombol("P<")).toEqual({ s: "", k: 0 });
    expect(tombol("1C<")).toEqual({ s: "1", k: 1 });
    expect(tombol("A2l<")).toEqual({ s: "2", k: 0 });
    for (const u of ["3P7", "1C3P4", "C1r3P4", "A2sPa", "Pv-ura", "sP2t²", "3P7r+1C2P3", "x=APP2"]) {
      let i = tombol(u), n = 0;
      while (i.s && n++ < 60) i = sunting(i, "hapus");
      expect(i, u).toEqual({ s: "", k: 0 });
    }
  });
  it("panah melewati semua kotak dan kursor selalu punya tempat", () => {
    for (const u of ["3P7", "C1r3P4", "A2sPa", "1+PPrr2", "x²=AP"]) {
      const { s } = tombol(u);
      let i: Isi = { s, k: 0 };
      for (let n = 0; n <= s.length && i.k < s.length; n++) { i = geser(i, 1); expect(letakKursor(urai(s, { jawaban: true }), i.k), `${s}@${i.k}`).not.toBeNull(); }
      expect(i.k).toBe(s.length);
      for (let n = 0; n <= s.length && i.k > 0; n++) i = geser(i, -1);
      expect(i.k).toBe(0);
    }
  });
  it("tombol acak tidak pernah merusak pasangan kotak", () => {
    const rusak: string[] = [];
    let x = 7; const acak = (n: number) => (x = (x * 48271) % 2147483647) % n;
    const kunci: Kunci[] = ["pecahan", "campuran", "akar", "hapus", "hapus", "hapusDepan", "kiri", "kanan", { ketik: "3" }, { ketik: "x" }, { ketik: "+" }, { ketik: "²" }, { ketik: "(" }, { ketik: ")" }];
    for (let n = 0; n < 400; n++) {
      let i: Isi = { s: "", k: 0 };
      for (let m = 0; m < 30; m++) {
        i = sunting(i, kunci[acak(kunci.length)]);
        html(i.s, true);
        if (rapikan(i.s) !== i.s || !(i.k >= 0 && i.k <= i.s.length) || /[[\]]/.test(keLinear(i.s))) rusak.push(`${i.s} @${i.k}`);
      }
    }
    expect(rusak).toEqual([]);
    expect(rapikan("[3]/[7")).toBe("3/7");
  }, 20_000);
  it("yang terlihat = yang dinilai server (300 rumus acak)", () => {
    let x = 11; const acak = (n: number) => (x = (x * 48271) % 2147483647) % n;
    type R = { s: string; n(v: Record<string, number>): number };
    const daun = (): R => { const c = "abc"[acak(3)], b = 1 + acak(9); return acak(2) ? { s: c, n: (v) => v[c] } : { s: String(b), n: () => b }; };
    const buat = (d: number): R => {
      if (!d) return daun();
      const a = buat(d - 1), b = buat(d - 1);
      switch (acak(5)) {
        case 0: return { s: `[${a.s}]/[${b.s}]`, n: (v) => a.n(v) / b.n(v) };
        case 1: return { s: `√[${a.s}]`, n: (v) => Math.sqrt(a.n(v)) };
        case 2: return { s: `(${a.s}+${b.s})`, n: (v) => a.n(v) + b.n(v) };
        case 3: return { s: `[${a.s}]/[${b.s}]²`, n: (v) => (a.n(v) / b.n(v)) ** 2 };
        default: return { s: `${a.s}·${b.s}`, n: (v) => a.n(v) * b.n(v) };
      }
    };
    const v = { a: 2.3, b: 3.7, c: 5.1 };
    for (let i = 0; i < 300; i++) {
      const r = buat(1 + acak(3)), e = bacaEkspresi(keLinear(r.s));
      expect(e, `${r.s} → ${keLinear(r.s)}`).not.toBeNull();
      expect(nilai(e!, v) / r.n(v), `${r.s} → ${keLinear(r.s)}`).toBeCloseTo(1, 9);
    }
  });
  it("semua kunci bisa ditulis lewat kotak dan tetap setara", () => {
    for (const t of SEMUA_TEMPLAT) for (const s of [1, 4]) {
      const k = buatSoal(t, s).kunci;
      if (k.jenis === "bilangan") { const p = keTeks(k.nilai).replace(/^(-?)(\d+)\/(\d+)$/, "$1[$2]/[$3]"); expect(bacaBilangan(keLinear(p))!.nilai).toEqual(k.nilai); }
      else { const a = bacaEkspresi(k.teks)!, b = bacaEkspresi(keLinear(`[${k.teks}]/[1]`))!; expect(setara(a, b, variabelDari(a)), k.teks).toBe(true); }
    }
  });
});
