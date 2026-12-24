// Efek suara chiptune 8-bit murni dari Web Audio API: tanpa berkas audio, tanpa biaya.
// AudioContext baru dibuat setelah sentuhan pertama (aturan browser HP); semua fungsi aman dipanggil di mana pun.

type Bentuk = OscillatorType | "derau";
/** Satu nada: mulai (detik), lama, frekuensi awal → akhir, bentuk gelombang, keras 0–1. */
export type Nada = [mulai: number, lama: number, dari: number, ke: number, bentuk: Bentuk, keras: number];

const tangga = (nada: number[], jarak: number, lama: number, bentuk: Bentuk, keras: number): Nada[] =>
  nada.map((f, i) => [i * jarak, lama, f, f, bentuk, keras]);

export const BUNYI = {
  klik: [[0, 0.045, 520, 380, "square", 0.05]],
  serang: [[0, 0.09, 880, 220, "square", 0.12], [0.04, 0.12, 0, 0, "derau", 0.14]],
  kritis: [[0, 0.07, 1320, 440, "square", 0.14], [0.05, 0.2, 0, 0, "derau", 0.22], [0.1, 0.22, 180, 60, "triangle", 0.3], ...tangga([1047, 1319, 1568], 0.05, 0.08, "square", 0.08)],
  tangkis: [[0, 0.05, 1200, 1500, "triangle", 0.2], [0.05, 0.12, 700, 260, "square", 0.1]],
  kena: [[0, 0.16, 300, 70, "sawtooth", 0.16], [0, 0.18, 0, 0, "derau", 0.18]],
  tertahan: [[0, 0.05, 1800, 1700, "triangle", 0.22], [0.06, 0.14, 1400, 1300, "triangle", 0.14]],
  sakti: tangga([523, 659, 784, 1047, 1319, 1568], 0.06, 0.12, "square", 0.11),
  menang: tangga([523, 523, 523, 698, 880, 784, 880, 1047], 0.11, 0.16, "square", 0.11),
  tumbang: tangga([392, 330, 262, 196], 0.12, 0.16, "triangle", 0.2),
  peti: [[0, 0.08, 0, 0, "derau", 0.12], [0.16, 0.08, 0, 0, "derau", 0.14], ...tangga([392, 523, 659, 784, 1047, 1319], 0.07, 0.14, "square", 0.1).map((n): Nada => [n[0] + 0.45, n[1], n[2], n[3], n[4], n[5]])],
  bangun: [[0, 0.06, 0, 0, "derau", 0.18], [0.14, 0.06, 0, 0, "derau", 0.18], ...tangga([523, 784], 0.09, 0.14, "square", 0.1).map((n): Nada => [n[0] + 0.28, n[1], n[2], n[3], n[4], n[5]])],
  detik: [[0, 0.05, 980, 980, "square", 0.07]],
} satisfies Record<string, Nada[]>;
export type NamaBunyi = keyof typeof BUNYI;

const KUNCI = "udcation-bisu";
let bisu = (() => { try { return localStorage.getItem(KUNCI) === "1"; } catch { return false; } })();
const pendengar = new Set<() => void>();
export const sedangBisu = (): boolean => bisu;
export function dengarBisu(f: () => void) { pendengar.add(f); return () => { pendengar.delete(f); }; }
export function aturBisu(b: boolean) {
  bisu = b;
  try { localStorage.setItem(KUNCI, b ? "1" : "0"); } catch { /* mode privat: cukup di memori */ }
  if (b) hentikanLangkahMusik(); else jadwalkanMusik();
  pendengar.forEach((f) => f());
}

let ctx: AudioContext | null = null, utama: GainNode | null = null, derau: AudioBuffer | null = null;
let disentuh = false;
function audio(): AudioContext | null {
  if (!disentuh || typeof window === "undefined") return null;
  if (!ctx) {
    const Kelas = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Kelas) return null;
    try {
      ctx = new Kelas();
      utama = ctx.createGain(); utama.gain.value = 0.8; utama.connect(ctx.destination);
      derau = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
      const d = derau.getChannelData(0);
      for (let i = 0; i < d.length; i += 6) d.fill(Math.random() * 2 - 1, i, i + 6); // derau kasar ala konsol lama
    } catch { ctx = null; return null; }
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

function mainkan(nada: readonly Nada[], tunda = 0) {
  const a = audio();
  if (!a || !utama || bisu) return;
  for (const [mulai, lama, dari, ke, bentuk, keras] of nada) {
    const t = a.currentTime + tunda + mulai;
    const g = a.createGain();
    g.gain.setValueAtTime(keras, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + lama);
    g.connect(utama);
    let s: AudioScheduledSourceNode;
    if (bentuk === "derau") {
      const b = a.createBufferSource(); b.buffer = derau; s = b;
    } else {
      const o = a.createOscillator(); o.type = bentuk;
      o.frequency.setValueAtTime(dari, t);
      if (ke !== dari) o.frequency.exponentialRampToValueAtTime(ke, t + lama);
      s = o;
    }
    s.connect(g); s.start(t); s.stop(t + lama + 0.02);
  }
}
export const bunyi = (nama: NamaBunyi) => mainkan(BUNYI[nama]);

// ── Musik latar arena: putaran pelog-ish 16 langkah; Mode Sakti = tempo naik + satu lapis nada tinggi ──
export type Suasana = "tanding" | "sakti" | null;
export const TEMPO: Record<"tanding" | "sakti", number> = { tanding: 112, sakti: 168 };
const BAS = [131, 0, 131, 0, 175, 0, 131, 0, 196, 0, 196, 0, 175, 0, 147, 0];
const LAGU = [523, 0, 659, 698, 0, 784, 0, 698, 659, 0, 523, 0, 494, 523, 0, 0];
let suasana: Suasana = null, langkah = 0;
let jam: ReturnType<typeof setTimeout> | null = null;
function hentikanLangkahMusik() { if (jam) clearTimeout(jam); jam = null; }
function jadwalkanMusik() {
  hentikanLangkahMusik();
  if (!suasana || bisu || typeof document === "undefined") return;
  const lama = 60 / TEMPO[suasana] / 2;
  if (!document.hidden) {
    const n: Nada[] = [], i = langkah % 16;
    if (BAS[i]) n.push([0, lama * 1.6, BAS[i], BAS[i], "triangle", 0.1]);
    if (LAGU[i]) n.push([0, lama * 0.9, LAGU[i], LAGU[i], "square", 0.022]);
    if (suasana === "sakti" && LAGU[i]) n.push([lama / 2, lama * 0.6, LAGU[i] * 2, LAGU[i] * 2, "square", 0.016]);
    if (i % 4 === 2) n.push([0, 0.03, 0, 0, "derau", 0.03]);
    mainkan(n);
    langkah++;
  }
  jam = setTimeout(jadwalkanMusik, lama * 1000);
}
/** Ganti suasana musik; null = hening. Dipanggil ulang dengan suasana sama tidak mengulang lagu dari awal. */
export function musik(s: Suasana) {
  if (s === suasana) return;
  if (!suasana || !s) langkah = 0;
  suasana = s;
  if (s) jadwalkanMusik(); else hentikanLangkahMusik();
}

/** Bunyi klik lembut untuk semua tombol & tautan-tombol; sekaligus membuka kunci audio HP. */
export function pasangKlik(): () => void {
  const f = (e: Event) => {
    disentuh = true;
    const el = (e.target as Element | null)?.closest?.("button, a.tombol, a.kembali, a.panel, .nav-bawah a, .spanduk, .spanduk-event");
    if (el && !(el as HTMLButtonElement).disabled) bunyi("klik"); else audio();
  };
  document.addEventListener("pointerdown", f, { passive: true });
  return () => document.removeEventListener("pointerdown", f);
}
