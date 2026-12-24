import { useEffect, useRef } from "react";

export const tanpaGerak = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Animasi singkat pada elemen (Web Animations API); hening bila pengguna meminta gerak dikurangi. */
export function gerak(el: Element | null, bingkai: Keyframe[], ms: number, langkah = 6) {
  if (!el || tanpaGerak() || typeof el.animate !== "function") return;
  el.animate(bingkai, { duration: ms, easing: `steps(${langkah})` });
}
export const guncang = (el: Element | null, kuat: number) =>
  gerak(el, [0, 1, -1, 0.7, -0.7, 0.3, 0].map((k) => ({ transform: `translate(${k * kuat}px, ${-k * kuat * 0.6}px)` })), 360, 12);

type Butir = { x: number; y: number; vx: number; vy: number; umur: number; w: string; b: number };
/** Percikan pixel di atas induk (posisi relatif). Naikkan `picu` untuk meledakkan; `x`,`y` 0–1. */
export default function Percikan({ picu, x = 0.5, y = 0.5, warna, jumlah = 26 }: { picu: number; x?: number; y?: number; warna: string[]; jumlah?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const isi = useRef({ x, y, warna, jumlah });
  isi.current = { x, y, warna, jumlah };
  useEffect(() => {
    const c = ref.current;
    if (!picu || !c || tanpaGerak()) return;
    const { x, y, warna, jumlah } = isi.current;
    // Digambar pada separuh resolusi: tiap butir jadi kotak pixel tajam.
    const w = (c.width = Math.max(1, Math.round(c.clientWidth / 2))), h = (c.height = Math.max(1, Math.round(c.clientHeight / 2)));
    const g = c.getContext("2d");
    if (!g) return;
    const butir: Butir[] = Array.from({ length: jumlah }, (_, i) => {
      const a = Math.random() * Math.PI * 2, v = 0.7 + Math.random() * 2.6;
      return { x: w * x, y: h * y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.3, umur: 26 + Math.random() * 22, w: warna[i % warna.length], b: 1 + (i % 3) };
    });
    let id = 0, lalu = 0;
    const langkah = (t: number) => {
      id = requestAnimationFrame(langkah);
      if (t - lalu < 16) return;
      lalu = t;
      g.clearRect(0, 0, w, h);
      let hidup = false;
      for (const p of butir) {
        if (p.umur-- <= 0) continue;
        hidup = true;
        p.x += p.vx; p.y += p.vy; p.vy += 0.12;
        g.fillStyle = p.w; g.fillRect(Math.round(p.x), Math.round(p.y), p.b, p.b);
      }
      if (!hidup) { cancelAnimationFrame(id); g.clearRect(0, 0, w, h); }
    };
    id = requestAnimationFrame(langkah);
    return () => cancelAnimationFrame(id);
  }, [picu]);
  return <canvas ref={ref} className="percikan" aria-hidden="true" />;
}
