// Sprit pixel kecil yang digambar lewat kode (SVG/canvas tajam): api, peti, kapal, awan, pengeras suara.
const u = (s: string, n: number) => s.repeat(n);
const cermin = (b: string[]) => b.map((x) => [...x].reverse().join(""));

const API = [
  "......k.....", ".....kok....", ".....kook...", "..k.kooyk...", ".kokkoyyok..", ".kookoyyook.", ".koooyyyook.", "kooyoywyyook",
  "kooyyywwyook", "kooyywwwyyok", "koyyywwwyyok", ".koyywwwyok.", ".kooywwyook.", "..kkoyyokk..", "....kkkk....",
];
const BADAN_PETI = [
  `kbbgg${u("b", 3)}yyyy${u("b", 3)}ggbbk`, `kbbgg${u("b", 3)}ykky${u("b", 3)}ggbbk`, `kbbgg${u("b", 3)}yyyy${u("b", 3)}ggbbk`,
  ...Array(3).fill(`kbbgg${u("b", 10)}ggbbk`), `k${u("d", 18)}k`, `.${u("k", 18)}.`,
] as string[];

export const SPRIT = {
  api: API,
  "api-2": cermin(API),
  "peti-tutup": [
    `..${u("k", 16)}..`, `.k${u("c", 16)}k.`, `kccgg${u("c", 10)}ggcck`, `kccgg${u("c", 10)}ggcck`, `kbbgg${u("b", 10)}ggbbk`, `k${u("g", 18)}k`, u("k", 20), ...BADAN_PETI,
  ],
  "peti-buka": [
    `..${u("k", 16)}..`, `.k${u("d", 16)}k.`, `.k${u("d", 16)}k.`, `.k${u("g", 16)}k.`, `k${u("w", 18)}k`, `k${u("yw", 9)}k`, `k${u("g", 18)}k`, ...BADAN_PETI,
  ],
  kapal: [
    "........k.......", "........kw......", "...kw...kwww....", "...kwww.kwwwww..", "...kwwwwkwwwwww.", "...kwwwwkssssssw", "...kssssksssssss",
    "...k....k.......", "kk.k....k.....kk", "kbbkbbbbkbbbbbbk", ".kbbbbbbbbbbbbk.", "..kddddddddddk..", "...kkkkkkkkkk...",
  ],
  awan: [
    "........wwwwww..........", ".....wwwwwwwwwwww.......", "...wwwwwwwwwwwwwwwww....", ".wwwwwwwwwwwwwwwwwwwwww.", "wwwwwwwwwwwwwwwwwwwwwwww", ".ssssssssssssssssssssss.", "...ssssssss..ssssss.....",
  ],
  suara: [
    "......ww......", ".....www..w...", "..wwwwww...w..", "..wwwwww.w..w.", "..wwwwww..w.w.", "..wwwwww..w.w.", "..wwwwww.w..w.", "..wwwwww...w..", ".....www..w...", "......ww......",
  ],
  bisu: [
    "......ss......", ".....sss......", "..ssssss......", "..ssssssr...r.", "..ssssss.r.r..", "..ssssss..r...", "..ssssss.r.r..", "..ssssssr...r.", ".....sss......", "......ss......",
  ],
} satisfies Record<string, string[]>;
export type NamaSprit = keyof typeof SPRIT;

const WARNA: Record<string, string> = {
  k: "#120c20", o: "#ff8a3b", y: "#f2b93b", w: "#fff3d6", b: "#8a5a34", c: "#a8703e", d: "#5a3620", g: "#b9761c", s: "#c9bfe3", r: "#e0566a",
};

/** Kotak mendatar (warna sama digabung): [x, y, lebar, warna]. */
export function kotak(nama: NamaSprit): [number, number, number, string][] {
  const out: [number, number, number, string][] = [];
  SPRIT[nama].forEach((baris, y) => {
    for (let x = 0; x < baris.length;) {
      const c = baris[x];
      let n = 1;
      while (baris[x + n] === c) n++;
      if (c !== ".") out.push([x, y, n, WARNA[c]]);
      x += n;
    }
  });
  return out;
}
const ukuran = (nama: NamaSprit) => ({ w: SPRIT[nama][0].length, h: SPRIT[nama].length });

export function Sprit({ nama, skala = 3, className = "" }: { nama: NamaSprit; skala?: number; className?: string }) {
  const { w, h } = ukuran(nama);
  return (
    <svg className={`sprit ${className}`} width={w * skala} height={h * skala} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {kotak(nama).map(([x, y, n, c], i) => <rect key={i} x={x} y={y} width={n} height={1} fill={c} />)}
    </svg>
  );
}
/** Api dua bingkai (berkedip lewat CSS). `padam` = abu, tanpa gerak. */
export const Api = ({ skala = 3, padam = false, className = "" }: { skala?: number; padam?: boolean; className?: string }) => (
  <span className={`api-piksel${padam ? " padam" : ""} ${className}`} aria-hidden="true"><Sprit nama="api" skala={skala} /><Sprit nama="api-2" skala={skala} /></span>
);

export function gambarSprit(g: CanvasRenderingContext2D, nama: NamaSprit, x: number, y: number, skala: number) {
  for (const [a, b, n, c] of kotak(nama)) { g.fillStyle = c; g.fillRect(x + a * skala, y + b * skala, n * skala, skala); }
}
/** SVG sebagai url() untuk latar CSS (bingkai api Mode Sakti). */
export function uriSprit(nama: NamaSprit): string {
  const { w, h } = ukuran(nama);
  const isi = kotak(nama).map(([x, y, n, c]) => `<rect x='${x}' y='${y}' width='${n}' height='1' fill='${c}'/>`).join("");
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w * 2}' height='${h * 2}' viewBox='0 0 ${w} ${h}' shape-rendering='crispEdges'>${isi}</svg>`)}")`;
}
