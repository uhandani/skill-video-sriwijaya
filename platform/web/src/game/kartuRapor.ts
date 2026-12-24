// Kartu "Rapor Pendekar" 1080×1920 (ukuran Story) digambar langsung di Canvas: tanpa pustaka, tanpa unggah ke mana pun.
import { gambar, gambarPakaian } from "./gambar";
import { gambarSprit } from "./sprit";

export const LEBAR = 1080, TINGGI = 1920;
export type IsiKartu = {
  /** Nama depan saja: kartu bisa tersebar di medsos. */
  nama: string; gelar: string; julukan: string; pakaian: string | null;
  xp: number; api: number; kuasai: number;
  kerajaan: { nama: string; keadaan: "dikuasai" | "menyala" | "padam" }[];
  /** Alamat singkat di kaki kartu; kosong = tidak ditulis. */
  alamat: string;
};

/** Pecah teks jadi baris yang muat di `maks`, memakai pengukur lebar yang diberikan. */
export function pecahBaris(teks: string, maks: number, ukur: (s: string) => number): string[] {
  const baris: string[] = [];
  let kini = "";
  for (const kata of teks.split(/\s+/).filter(Boolean)) {
    const coba = kini ? `${kini} ${kata}` : kata;
    if (kini && ukur(coba) > maks) { baris.push(kini); kini = kata; } else kini = coba;
  }
  return kini ? [...baris, kini] : baris;
}

const muat = (src: string) => new Promise<HTMLImageElement>((ok, gagal) => {
  const i = new Image();
  i.onload = () => ok(i); i.onerror = () => gagal(new Error("gambar gagal dimuat"));
  i.src = src;
});

export async function gambarKartu(c: HTMLCanvasElement, d: IsiKartu): Promise<void> {
  const [sosok, logo] = await Promise.all([
    muat(gambar(gambarPakaian(d.pakaian))), muat(gambar("logo")),
    document.fonts?.load('40px "Jersey 20"'), document.fonts?.load('40px "Silkscreen"'),
  ]) as [HTMLImageElement, HTMLImageElement, unknown, unknown];
  c.width = LEBAR; c.height = TINGGI;
  const g = c.getContext("2d");
  if (!g) throw new Error("canvas tidak didukung");
  g.imageSmoothingEnabled = false;
  const kotak = (x: number, y: number, w: number, h: number, w1: string) => { g.fillStyle = w1; g.fillRect(x, y, w, h); };
  const panel = (x: number, y: number, w: number, h: number, isi: string, terang = "rgba(255,255,255,.16)", gelap = "rgba(0,0,0,.35)") => {
    kotak(x, y, w, h, "#120c20"); kotak(x + 10, y + 10, w - 20, h - 20, isi);
    kotak(x + 10, y + 10, w - 20, 8, terang); kotak(x + 10, y + 10, 8, h - 20, terang);
    kotak(x + 10, y + h - 18, w - 20, 8, gelap); kotak(x + w - 18, y + 10, 8, h - 20, gelap);
  };
  const tulis = (t: string, x: number, y: number, besar: number, warna: string, o: { huruf?: "Jersey 20" | "Silkscreen"; rata?: CanvasTextAlign; bayang?: string; maks?: number } = {}) => {
    g.textAlign = o.rata ?? "center"; g.textBaseline = "alphabetic";
    const huruf = (n: number) => { g.font = `${n}px "${o.huruf ?? "Jersey 20"}", sans-serif`; };
    huruf(besar);
    if (o.maks) while (g.measureText(t).width > o.maks && besar > 20) huruf(--besar);
    if (o.bayang) { g.fillStyle = o.bayang; g.fillText(t, x + besar / 14, y + besar / 14); }
    g.fillStyle = warna; g.fillText(t, x, y);
  };
  const tengah = LEBAR / 2;

  // Latar kisi + sinar + bingkai emas
  kotak(0, 0, LEBAR, TINGGI, "#1b1533");
  for (let x = 0; x < LEBAR; x += 72) kotak(x, 0, 5, TINGGI, "#241c44");
  for (let y = 0; y < TINGGI; y += 72) kotak(0, y, LEBAR, 5, "#241c44");
  g.save(); g.beginPath(); g.rect(48, 250, LEBAR - 96, 700); g.clip();
  kotak(48, 250, LEBAR - 96, 700, "#120c2a");
  for (let i = 0; i < 24; i += 2) {
    const a = (i / 24) * Math.PI * 2, b = ((i + 1) / 24) * Math.PI * 2;
    g.beginPath(); g.moveTo(tengah, 620); g.lineTo(tengah + Math.cos(a) * 1200, 620 + Math.sin(a) * 1200); g.lineTo(tengah + Math.cos(b) * 1200, 620 + Math.sin(b) * 1200); g.closePath();
    g.fillStyle = "rgba(242,185,59,.2)"; g.fill();
  }
  kotak(48, 880, LEBAR - 96, 70, "#7a1e2c"); kotak(48, 880, LEBAR - 96, 10, "#b9761c");
  g.restore();
  for (const [t, w] of [[0, "#120c20"], [16, "#f2b93b"], [30, "#120c20"]] as const) {
    const l = t === 16 ? 14 : 16;
    kotak(t, t, LEBAR - 2 * t, l, w); kotak(t, TINGGI - t - l, LEBAR - 2 * t, l, w); kotak(t, t, l, TINGGI - 2 * t, w); kotak(LEBAR - t - l, t, l, TINGGI - 2 * t, w);
  }

  // Kepala
  g.drawImage(logo, 90, 88, logo.width * 3, logo.height * 3);
  tulis("UDCATION", 214, 160, 84, "#fff3d6", { rata: "left", bayang: "#120c20" });
  tulis("Rapor Pendekar", LEBAR - 90, 154, 36, "#f2b93b", { huruf: "Silkscreen", rata: "right" });

  // Sosok (kelipatan bulat supaya pixel tajam)
  const s = Math.max(1, Math.floor(Math.min(560 / sosok.height, 620 / sosok.width)));
  gambarSprit(g, "api", 130, 700, 13); gambarSprit(g, "api-2", LEBAR - 130 - 156, 700, 13);
  g.drawImage(sosok, Math.round(tengah - (sosok.width * s) / 2), 925 - sosok.height * s, sosok.width * s, sosok.height * s);
  tulis(d.nama, tengah, 345, 96, "#ffe08a", { bayang: "#120c20", maks: 860 });

  // Gelar + julukan
  panel(230, 912, 620, 104, "#9c2a3a", "#c8485a", "#5a1420");
  tulis(d.gelar, tengah, 984, 60, "#fff3d6", { bayang: "#5a1420", maks: 560 });
  panel(80, 1040, 920, 236, "#f1e6d0", "#ffffff", "#c9b48e");
  tulis("Julukan", tengah, 1094, 28, "#7a1e2c", { huruf: "Silkscreen" });
  g.font = '80px "Jersey 20", sans-serif';
  const baris = pecahBaris(d.julukan, 840, (t) => g.measureText(t).width).slice(0, 2);
  baris.forEach((b, i) => tulis(b, tengah, (baris.length === 1 ? 1196 : 1160) + i * 70, 80, "#2a1404", { maks: 860 }));

  // Kerajaan
  d.kerajaan.slice(0, 6).forEach((k, i) => {
    const x = 80 + (i % 3) * 312, y = 1300 + Math.floor(i / 3) * 162, nyala = k.keadaan !== "padam";
    panel(x, y, 296, 146, k.keadaan === "dikuasai" ? "#1f5a3a" : nyala ? "#6a5214" : "#241c3e");
    g.globalAlpha = nyala ? 1 : 0.22;
    gambarSprit(g, "api", x + 22, y + 36, 5);
    g.globalAlpha = 1;
    tulis(k.nama, x + 90, y + 72, 42, nyala ? "#ffe08a" : "#a79bca", { rata: "left", maks: 190 });
    tulis(k.keadaan, x + 90, y + 110, 22, nyala ? "#fff3d6" : "#a79bca", { huruf: "Silkscreen", rata: "left", maks: 190 });
  });

  // Angka
  ([["XP", d.xp], ["Hari api", d.api], ["Simpul kuasai", d.kuasai]] as const).forEach(([t, n], i) => {
    const x = 236 + i * 304;
    tulis(String(n), x, 1722, 92, "#ffe08a", { bayang: "#120c20", maks: 280 });
    tulis(t, x, 1762, 26, "#c9bfe3", { huruf: "Silkscreen", maks: 290 });
  });
  tulis(d.alamat ? `Berani tantang aku? ${d.alamat}` : "Berani tantang aku?", tengah, 1838, 46, "#fff3d6", { maks: 920 });
}
