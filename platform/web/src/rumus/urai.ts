// Pengurai rumus (murni): teks linear "1/2 + √(2s/a)" → potongan bertingkat seperti Equation di Word.
// Aturan urutan operasinya SAMA dengan pembaca jawaban di server (../../../src/ekspresi.ts): yang siswa lihat = yang dinilai.
// Dua ragam: prosa (soal, umpan, modul; kata biasa dibiarkan) dan jawaban (tiap huruf = variabel, kotak kosong boleh).
// Tanda [ ] = kotak isian buatan editor.ts; tidak pernah diketik siswa dan dihapus `keLinear` sebelum dikirim.

/** a..z = rentang indeks di teks asal (untuk kursor); -1 = hasil jabaran satu tanda (½, ²), tidak bisa ditempati kursor. */
type Rentang = { a: number; z: number };
export type Potongan =
  | ({ k: "teks"; s: string } & Rentang)
  | ({ k: "kosong" } & Rentang)
  | ({ k: "pecahan"; atas: Potongan[]; bawah: Potongan[]; campuran: boolean } & Rentang)
  | ({ k: "akar"; isi: Potongan[] } & Rentang)
  | ({ k: "pangkat"; isi: Potongan[] } & Rentang)
  | ({ k: "indeks"; s: string } & Rentang);

const PECAHAN_TUNGGAL: Record<string, [string, string]> = {
  "½": ["1", "2"], "⅓": ["1", "3"], "⅔": ["2", "3"], "¼": ["1", "4"], "¾": ["3", "4"], "⅕": ["1", "5"], "⅖": ["2", "5"],
  "⅗": ["3", "5"], "⅘": ["4", "5"], "⅙": ["1", "6"], "⅚": ["5", "6"], "⅛": ["1", "8"],
};
const huruf = (c: string | undefined) => !!c && /\p{L}/u.test(c);
const angka = (c: string | undefined) => !!c && c >= "0" && c <= "9";

/** Pasangan kurung di `i` ke arah kanan (1) atau kiri (-1); -1 bila tidak ada. Kurung ( ) yang tidak lengkap tidak pernah menembus kotak [ ]. */
export function pasangan(t: string, i: number, z = t.length, arah: 1 | -1 = 1): number {
  const [buka, tutup] = arah === 1 ? ["([", ")]"] : [")]", "(["];
  const tumpuk: number[] = [];
  for (let j = i; j >= 0 && j < z; j += arah) {
    const b = buka.indexOf(t[j]), u = tutup.indexOf(t[j]);
    if (b >= 0) tumpuk.push(b);
    else if (u >= 0) {
      if (u === 1) while (tumpuk.at(-1) === 0) tumpuk.pop();
      if (tumpuk.at(-1) === u) { tumpuk.pop(); if (!tumpuk.length) return j; }
      if (!tumpuk.length) return -1;
    }
  }
  return -1;
}

/** Samakan tanda, huruf demi huruf (panjang teks tetap): - → −, * → × atau ·. */
function rapikanTanda(t: string, jawaban: boolean): string {
  return [...t].map((c, i) => {
    if (c === "-" && (jawaban || (!/[\p{L}\d)]/u.test(t[i - 1] ?? " ") && /[\p{L}\d(√]/u.test(t[i + 1] ?? " ")))) return "−";
    if (c === "*") return angka(t.slice(0, i).trimEnd().at(-1)) && angka(t.slice(i + 1).trimStart()[0]) ? "×" : "·";
    return c;
  }).join("");
}

type Faktor = { isi: Potongan[]; z: number; /** isi tanpa kurung bila faktornya satu kurung utuh */ dalam: Potongan[] | null; kotak: boolean };

export function urai(asal: string, { jawaban: jw = false }: { jawaban?: boolean } = {}): Potongan[] {
  const t = rapikanTanda(asal, jw);
  const teks = (s: string, a: number): Potongan => ({ k: "teks", s, a, z: a < 0 ? -1 : a + s.length });
  const kosong = (i: number): Potongan => ({ k: "kosong", a: i, z: i });
  const lewatiSpasi = (i: number, z: number) => { while (i < z && t[i] === " ") i++; return i; };

  /** Pangkat atau indeks yang menempel di `j`. */
  function ekor(j: number, z: number): Potongan | null {
    const p: string | undefined = t[j];
    if (j >= z || p === undefined) return null;
    if (p === "²" || p === "³") return { k: "pangkat", isi: [teks(p === "²" ? "2" : "3", -1)], a: j, z: j + 1 };
    if (p >= "₀" && p <= "₉") return { k: "indeks", s: String(p.charCodeAt(0) - 0x2080), a: j, z: j + 1 };
    if (p !== "^") return null;
    const negatif = t[j + 1] === "−", isi = faktor(j + (negatif ? 2 : 1), z);
    if (!isi && !jw) return null;
    const dalam = isi ? isi.dalam ?? isi.isi : [kosong(j + 1)];
    return { k: "pangkat", isi: gabung(negatif ? [teks("−", j + 1), ...dalam] : dalam), a: j, z: isi?.z ?? j + 1 };
  }

  function faktor(i: number, z: number, bolehKata = false): Faktor | null {
    const c = t[i];
    if (i >= z || c === undefined) return null;
    let f: Faktor | null = null;
    if (angka(c)) {
      const s = /^\d+(?:[.,]\d+)?/.exec(t.slice(i, z))![0];
      f = { isi: [teks(s, i)], z: i + s.length, dalam: null, kotak: false };
    } else if (PECAHAN_TUNGGAL[c]) {
      const [p, q] = PECAHAN_TUNGGAL[c];
      f = { isi: [{ k: "pecahan", atas: [teks(p, -1)], bawah: [teks(q, -1)], campuran: false, a: i, z: i + 1 }], z: i + 1, dalam: null, kotak: false };
    } else if (huruf(c)) {
      const kata = /^\p{L}+/u.exec(t.slice(i, z))![0];
      if (!jw && kata.length > 1 && !bolehKata) return null; // kata biasa, bukan variabel
      const s = jw ? c : kata;
      f = { isi: [teks(s, i)], z: i + s.length, dalam: null, kotak: false };
    } else if (c === "(" || (c === "[" && jw)) {
      const m = pasangan(t, i, z);
      if (m < 0) return null;
      const dalam = deret(i + 1, m);
      if (c === "[") f = { isi: dalam.length ? dalam : [kosong(i + 1)], z: m + 1, dalam: null, kotak: true };
      else f = { isi: gabung([teks("(", i), ...dalam, teks(")", m)]), z: m + 1, dalam, kotak: false };
      if (f.kotak) return { ...f, dalam: f.isi }; // pangkat sesudah kotak mengenai seluruh bentuk, bukan isi kotaknya
    } else if (c === "√") {
      const j = lewatiSpasi(i + 1, z), isi = faktor(j, z);
      if (!isi && !jw) return null;
      f = { isi: [{ k: "akar", isi: isi ? isi.dalam ?? isi.isi : [kosong(i + 1)], a: i, z: isi?.z ?? i + 1 }], z: isi?.z ?? i + 1, dalam: null, kotak: !!isi?.kotak };
      if (f.kotak) return f;
    }
    if (!f) return null;
    for (let e = ekor(f.z, z); e; e = ekor(f.z, z)) f = { isi: [...f.isi, e], z: e.z, dalam: null, kotak: false };
    return f;
  }

  /** Perkalian tersirat yang menempel: 2s, 3(x+2). Kotak selalu berdiri sendiri. */
  function suku(i: number, z: number): Faktor | null {
    let hasil: Faktor | null = null;
    for (let j = i; j < z;) {
      if (hasil && t[j] === "[") break;
      const f = faktor(j, z);
      if (!f) break;
      hasil = hasil ? { isi: [...hasil.isi, ...f.isi], z: f.z, dalam: null, kotak: f.kotak } : f;
      j = f.z;
      if (f.kotak) break;
    }
    return hasil;
  }

  function deret(a: number, z: number): Potongan[] {
    const out: Potongan[] = [];
    for (let i = a; i < z;) {
      const kiri = suku(i, z);
      const e = !kiri && jw && ekor(i, z); // pangkat di belakang bentuk utuh: pecahan², akar²
      if (e) { out.push(e); i = e.z; continue; }
      if (!kiri && !(jw && t[i] === "/")) {
        const kata = /^\p{L}+/u.exec(t.slice(i, z))?.[0] ?? t[i];
        out.push(teks(kata, i)); i += kata.length;
        continue;
      }
      let isi = kiri?.isi ?? [kosong(i)], j = kiri?.z ?? i, pecahan: Extract<Potongan, { k: "pecahan" }> | null = null;
      for (let g = lewatiSpasi(j, z); g < z && t[g] === "/"; g = lewatiSpasi(j, z)) {
        const b = lewatiSpasi(g + 1, z), kanan = faktor(b, z, !!kiri?.dalam);
        if (!kanan && !jw) break;
        pecahan = { k: "pecahan", atas: pecahan ? [pecahan] : kiri?.dalam ?? isi, bawah: kanan ? kanan.dalam ?? kanan.isi : [kosong(g + 1)], campuran: false, a: i, z: kanan?.z ?? g + 1 };
        j = pecahan.z;
      }
      if (pecahan) { pecahan.campuran = jadiCampuran(out, pecahan); isi = [pecahan]; }
      out.push(...isi);
      i = j;
    }
    return gabung(out);
  }

  /** "3 1/4": bilangan bulat tepat di depan pecahan → pecahan campuran; spasinya dibuang dari tampilan. */
  function jadiCampuran(out: Potongan[], p: Extract<Potongan, { k: "pecahan" }>): boolean {
    const angkaSaja = (x: Potongan[]) => x.length === 1 && (x[0].k === "kosong" || (x[0].k === "teks" && /^\d+$/.test(x[0].s)));
    if (!angkaSaja(p.atas) || !angkaSaja(p.bawah)) return false;
    const n = out.length, spasi = out[n - 1], sebelum = out[n - 2];
    const bulat = (x: Potongan | undefined) => x?.k === "teks" && /(^|[^\d.,])\d+$/.test(x.s);
    if (spasi?.k === "teks" && spasi.s === " " && (bulat(sebelum) || (jw && sebelum?.k === "kosong"))) { out.pop(); return true; }
    return jw && bulat(spasi);
  }
  return deret(0, t.length);
}

/** Satukan teks yang bersambung supaya hemat elemen. */
function gabung(d: Potongan[]): Potongan[] {
  const out: Potongan[] = [];
  for (const p of d) {
    const l = out.at(-1);
    if (p.k === "teks" && l?.k === "teks" && l.z === p.a && l.a >= 0) out[out.length - 1] = { ...l, s: l.s + p.s, z: p.z };
    else out.push(p);
  }
  return out;
}

// ── Kembali ke tulisan linear yang dibaca server ──
const sederhana = (d: Potongan[]) => d.length > 0 && d.every((p, i) => (p.k === "teks" && i === 0 && /^(\d+([.,]\d+)?|\p{L})$/u.test(p.s)) || (i > 0 && (p.k === "pangkat" || p.k === "indeks")));
const hasilKali = (d: Potongan[]) => d.length > 0 && d.every((p) => (p.k === "teks" ? /^[\p{L}\d.,]+$/u.test(p.s) : p.k !== "kosong" && p.k !== "pecahan"));
const bilanganBulat = (d: Potongan[]) => (d.length === 1 && d[0].k === "teks" ? /^(−?)(\d+)$/.exec(d[0].s) : null);

/** `rumus`: jawaban berhuruf dibaca server sebagai ekspresi, jadi 1 1/2 ditulis (1+1/2). */
function tulis(d: Potongan[], rumus: boolean): string {
  const bungkus = (x: Potongan[], cukup: boolean) => { const s = tulis(x, rumus); return cukup || !s ? s : `(${s})`; };
  let out = "";
  d.forEach((p, i) => {
    const lanjut = d[i + 1];
    let s = "";
    if (p.k === "teks") s = p.s.replace(/−/g, "-");
    else if (p.k === "indeks") s = String.fromCharCode(0x2080 + Number(p.s));
    else if (p.k === "pangkat") { const isi = tulis(p.isi, rumus); s = isi === "2" ? "²" : isi === "3" ? "³" : `^${bungkus(p.isi, sederhana(p.isi))}`; }
    else if (p.k === "akar") s = `√${bungkus(p.isi, sederhana(p.isi) && p.isi.length === 1)}`;
    else if (p.k === "pecahan") {
      s = `${bungkus(p.atas, hasilKali(p.atas))}/${bungkus(p.bawah, sederhana(p.bawah))}`;
      const bulat = p.campuran && /\d+$/.exec(out)?.[0];
      if (bulat && rumus) { out = out.slice(0, -bulat.length); s = `(${bulat}+${s})`; } else if (bulat) out += " ";
    }
    if (p.k === "pecahan" || p.k === "akar") {
      if (lanjut?.k === "pangkat") s = `(${s})`; // pangkat di belakang bentuk utuh: (1/2)²
      else if (lanjut?.k === "teks" && /^\d/.test(lanjut.s)) s += "*"; // 1/2 diikuti 5 bukan 1/25
    }
    out += s;
  });
  return out;
}

/** Isi kotak rumus → teks yang dikirim ke server. Ketikan biasa tanpa kotak [ ] dikirim apa adanya. */
export function keLinear(isian: string): string {
  const d = urai(isian, { jawaban: true }), rumus = /\p{L}/u.test(isian);
  if (!/[[\]]/.test(isian) && !(rumus && d.some((p) => p.k === "pecahan" && p.campuran))) return isian;
  // Satu pecahan bulat, tanda minus boleh di atas atau di bawah: −3/4.
  const p = d.length === 1 && d[0].k === "pecahan" ? d[0] : null;
  const a = p && bilanganBulat(p.atas), b = p && bilanganBulat(p.bawah);
  if (a && b) return `${!!a[1] !== !!b[1] ? "-" : ""}${a[2]}/${b[2]}`;
  return tulis(d, rumus).trim();
}

/** Bagi soal jadi perintah, rumus utama (tampil besar), dan catatan. null = soal cerita. */
export function bagianSoal(teks: string): { perintah: string; rumus: string; catatan: string[] } | null {
  let m = /^(Hitung): (.+? = …) ?(.*)$/.exec(teks) ?? /^(Selesaikan): (.+?)\. (.*)$/.exec(teks);
  if (m) return { perintah: m[1], rumus: m[2], catatan: [m[3]].filter(Boolean) };
  m = /^(Rumus): (.+?) \((.+)\)\. (Ubah .+)$/.exec(teks);
  return m && { perintah: m[1], rumus: m[2], catatan: [m[3], m[4]] };
}

/** Huruf rumus dari keterangan soal "(ρ = massa jenis, m = massa)" → tombol huruf. */
export const hurufRumus = (teks: string): string[] =>
  teks.startsWith("Rumus:") ? [...new Set([...teks.matchAll(/(?<!\p{L})(\p{L}) = \p{L}{3,}/gu)].map((m) => m[1]))] : [];
