import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { gayaMain, jalurAndalan, julukan, JULUKAN } from "../src/game/julukan";
import { pecahBaris } from "../src/game/kartuRapor";
import { kotak, SPRIT, uriSprit, type NamaSprit } from "../src/game/sprit";
import { BUNYI, bunyi, musik, TEMPO } from "../src/game/suara";
import { keadaanApi, namaKeadaan, teksBonus, teksManfaat } from "../src/game/tampil";
import { konten } from "../../server/kontenGame";
import { gudangMemori } from "../../server/gudangMemori";
import { buatInti } from "../../server/inti";
import { dataMemori, TEMAN_CONTOH } from "../src/data/memori";
import { layananServer } from "../src/data/layananServer";
import { DaftarPeringkat, kejar } from "../src/siswa/PapanKlasemen";
import HadiahChip from "../src/siswa/HadiahChip";

const target = () => 10;
const b = (status: string, detik = 8, simpul = "J07-01") => ({ simpul, status, detik, polaId: null }) as Parameters<typeof gayaMain>[0][number];
const ulang = (n: number, x: ReturnType<typeof b>) => Array(n).fill(x);

describe("julukan dari gaya main", () => {
  it("sedikit jawaban → perintis; api 3 hari → rajin", () => {
    expect(gayaMain([], target)).toBe("perintis");
    expect(gayaMain([], target, 3)).toBe("rajin");
    expect(julukan([], target)).toBe("Pendekar Baru Nusantara");
  });
  it("teliti ≥ 90%, kilat, tangguh (bangkit setelah salah)", () => {
    expect(julukan(ulang(10, b("benar")), target)).toBe("Penakluk Pecahan Tanpa Ampun");
    expect(gayaMain([...ulang(6, b("benar", 3)), ...ulang(3, b("pola"))], target)).toBe("kilat");
    expect(gayaMain(Array.from({ length: 10 }, (_, i) => b(i % 2 ? "benar" : "pola")), target)).toBe("tangguh");
    expect(julukan([...ulang(6, b("benar", 3, "J13-01")), ...ulang(3, b("pola", 3, "J13-01"))], target)).toBe("Ahli Fisika Kilat");
  });
  it("jalur andalan = benar terbanyak; semua julukan berbeda", () => {
    expect(jalurAndalan([b("benar"), b("benar", 8, "J12-01"), b("benar", 8, "J12-02"), b("pola")])).toBe("J12");
    expect(jalurAndalan([b("pola")])).toBeNull();
    const semua = Object.values(JULUKAN).flatMap((x) => Object.values(x));
    expect(new Set(semua).size).toBe(semua.length);
  });
});

describe("kartu, sprit, suara", () => {
  it("pecahBaris: muat → satu baris; panjang → dipecah per kata", () => {
    const ukur = (s: string) => s.length;
    expect(pecahBaris("Ahli Fisika Kilat", 20, ukur)).toEqual(["Ahli Fisika Kilat"]);
    expect(pecahBaris("Penakluk Pecahan Tanpa Ampun", 22, ukur)).toEqual(["Penakluk Pecahan Tanpa", "Ampun"]);
    expect(pecahBaris("  ", 5, ukur)).toEqual([]);
  });
  it("tiap sprit: baris sama panjang dan semua warna dikenal", () => {
    for (const n of Object.keys(SPRIT) as NamaSprit[]) {
      expect(new Set(SPRIT[n].map((x) => x.length)).size, n).toBe(1);
      expect(kotak(n).every(([, , w, c]) => w > 0 && /^#[0-9a-f]{6}$/.test(c)), n).toBe(true);
    }
    expect(uriSprit("api")).toMatch(/^url\("data:image\/svg\+xml,/);
  });
  it("Mode Sakti lebih cepat; nada masuk akal; aman tanpa AudioContext", () => {
    expect(TEMPO.sakti).toBeGreaterThan(TEMPO.tanding);
    for (const [nama, nada] of Object.entries(BUNYI)) for (const [mulai, lama, dari, , bentuk, keras] of nada) {
      expect(mulai >= 0 && lama > 0 && keras > 0 && keras <= 0.3, nama).toBe(true);
      if (bentuk !== "derau") expect(dari, nama).toBeGreaterThan(30);
    }
    expect(() => { bunyi("kritis"); musik("sakti"); musik(null); }).not.toThrow();
  });
});

describe("teks lobby & Kerajaanku", () => {
  it("Api Nusantara: menyala hari ini, bara kemarin, padam bila lama", () => {
    expect(keadaanApi({ apiObor: 4, terakhirBelajar: "2026-12-24" }, "2026-12-24")).toMatchObject({ n: 4, nyala: "menyala", target: 7 });
    expect(keadaanApi({ apiObor: 4, terakhirBelajar: "2026-12-23" }, "2026-12-24").nyala).toBe("bara");
    expect(keadaanApi({ apiObor: 4, terakhirBelajar: "2026-12-01" }, "2026-12-24")).toMatchObject({ n: 0, nyala: "padam", target: 3 });
    expect(keadaanApi({ apiObor: 0, terakhirBelajar: null }, "2026-12-24").nyala).toBe("padam");
  });
  it("keuntungan bangunan dikali level; tiap bangunan punya manfaat", () => {
    expect(teksManfaat({ xp: 2 }, 3)).toBe("+6 XP tiap jawaban benar");
    expect(teksManfaat({ material: { rempah: 1 } }, 2, true)).toBe("+2 rempah");
    expect(teksManfaat({ xpBelajarDariSalah: 5 }, 1)).toBe("+5 XP saat benar setelah kena pola salah");
    for (const x of konten().bangunan) expect(teksManfaat(x.manfaat, 1), x.id).toMatch(/^\+\d/);
  });
  it("teksBonus & namaKeadaan", () => {
    expect(teksBonus({ xp: 2, material: { rempah: 1 } })).toBe("+2 XP, +1 rempah");
    expect(namaKeadaan({ dikuasai: true, menyala: true })).toBe("dikuasai");
    expect(namaKeadaan({ dikuasai: false, menyala: false })).toBe("padam");
  });
  it("chip hadiah menyebut bonus Kerajaanku", () => {
    const html = renderToStaticMarkup(h(HadiahChip, { hadiah: { xp: 12, bintang: 1, material: { rempah: 1 } }, bonus: { xp: 2, bintang: 0, material: { rempah: 1 } } }));
    expect(html).toContain("Termasuk dari Kerajaanku: +2 XP, +1 rempah");
  });
});

describe("klasemen", () => {
  const baris = [{ peringkat: 1, nama: "Ayu C.", nilai: 40, saya: false }, { peringkat: 7, nama: "Uji", nilai: 25, saya: true }];
  it("kejar: selisih +1 ke orang di atas; puncak → null", () => {
    expect(kejar(baris)).toEqual({ nama: "Ayu C.", kurang: 16 });
    expect(kejar([{ ...baris[1], peringkat: 1 }])).toBeNull();
  });
  it("baris sendiri ditulis Kamu dan lompatan peringkat ditandai", () => {
    const html = renderToStaticMarkup(h(DaftarPeringkat, { baris, satuan: "XP", label: "uji" }));
    expect(html).toContain("<span>Kamu</span>");
    expect(html).toContain("saya lompat-peringkat");
  });
  it("teman contoh hanya bila diminta (demo), dan namanya jelas contoh", async () => {
    const isi = async (temanContoh: boolean) => {
      const g = gudangMemori();
      const d = dataMemori({ temanContoh, pengguna: { id: "s", nama: "Uji Coba", email: "uji@contoh.id", peran: "siswa" }, kelasAwal: [{ nama: "Demo", kode: "KAWUNG7", guruId: "g" }] }, g);
      const r = await d.gabungKelas("KAWUNG7");
      if (!r.ok) throw new Error("gagal gabung");
      const k = await buatInti(g).klasemen({ id: "s", kelasId: r.kelas.id });
      if ("galat" in k) throw new Error(k.galat);
      return k.minggu;
    };
    expect(await isi(false)).toHaveLength(1);
    const ramai = await isi(true);
    expect(ramai).toHaveLength(TEMAN_CONTOH.length + 1);
    expect(ramai.at(-1)).toMatchObject({ saya: true, nilai: 0 });
    expect(TEMAN_CONTOH.every((t) => t.nama.endsWith("Contoh"))).toBe(true);
  });
  it("layananServer memanggil rute /duel dan /klasemen", async () => {
    const ambil = vi.fn(async (_url: string, _o?: RequestInit) => new Response("{}", { status: 200 }));
    const l = layananServer("https://contoh.supabase.co", "kunci", async () => "tok", ambil as unknown as typeof fetch);
    await l.duelMulai(); await l.klasemen();
    expect(ambil.mock.calls.map(([u, o]) => `${o!.method} ${u.split("/udcation")[1]}`)).toEqual(["POST /duel", "GET /klasemen"]);
  });
});
