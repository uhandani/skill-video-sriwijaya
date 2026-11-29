import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { CaptionChunk } from "../storyboard/timeline";
import { B, jakarta } from "./tema";
import type { Bentuk } from "./types";

export const klem = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Kertas krem dengan garis tegak tipis. */
export const Kertas: React.FC = () => (
  <AbsoluteFill
    style={{
      backgroundColor: B.kertas,
      backgroundImage: `repeating-linear-gradient(90deg, transparent 0 58px, ${B.garis} 58px 60px)`,
      backgroundPosition: "46px 0",
    }}
  />
);

/** Masuk memantul (spring) mulai frame `at`. */
export const useMasuk = (at: number, damping = 13) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - at, fps, config: { damping, stiffness: 140, mass: 0.8 } });
};

/** Kartu putih berbingkai tinta + bayangan tegas. */
export const Kartu: React.FC<{
  style?: React.CSSProperties;
  at?: number;
  miring?: number;
  bayangan?: number;
  aksenKiri?: string;
  children: React.ReactNode;
}> = ({ style, at = 0, miring = 0, bayangan = 12, aksenKiri, children }) => {
  const p = useMasuk(at);
  return (
    <div
      style={{
        position: "absolute",
        background: B.putih,
        border: `4px solid ${B.tinta}`,
        borderLeft: aksenKiri ? `16px solid ${aksenKiri}` : `4px solid ${B.tinta}`,
        boxShadow: `${bayangan}px ${bayangan}px 0 ${B.tinta}`,
        opacity: interpolate(p, [0, 0.3], [0, 1], klem),
        transform: `translateY(${(1 - p) * 70}px) rotate(${miring + (1 - p) * 3}deg) scale(${0.92 + 0.08 * p})`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** "Kecepatan kok ditulis *v*?" → kata ber-bintang jadi biru. */
export const Sorotan: React.FC<{ teks: string }> = ({ teks }) => (
  <>
    {teks.split(/(\*[^*]+\*)/g).map((t, i) =>
      t.startsWith("*") ? (
        <span key={i} style={{ color: B.biru }}>
          {t.slice(1, -1)}
        </span>
      ) : (
        <span key={i}>{t}</span>
      ),
    )}
  </>
);

/** Chip bab di atas: [00] Judul. */
export const Bab: React.FC<{ no: string; teks: string }> = ({ no, teks }) => {
  const p = useMasuk(2, 16);
  return (
    <div style={{ position: "absolute", top: 62, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "10px 22px 10px 14px",
          background: B.putih,
          border: `4px solid ${B.tinta}`,
          boxShadow: `7px 7px 0 ${B.tinta}`,
          fontFamily: jakarta,
          fontWeight: 700,
          fontSize: 32,
          color: B.tinta,
          opacity: p,
          transform: `translateY(${(1 - p) * -40}px)`,
        }}
      >
        <span style={{ background: B.kuning, padding: "0 10px", fontWeight: 800 }}>{no}</span>
        {teks}
      </div>
    </div>
  );
};

/** Chip handle Instagram. */
export const Handle: React.FC<{ teks: string }> = ({ teks }) => (
  <div
    style={{
      position: "absolute",
      right: 60,
      top: 1555,
      display: "flex",
      alignItems: "center",
      gap: 12,
      padding: "8px 16px 8px 10px",
      background: B.putih,
      border: `3px solid ${B.tinta}`,
      boxShadow: `6px 6px 0 ${B.tinta}`,
      fontFamily: jakarta,
      fontWeight: 700,
      fontSize: 27,
      color: B.tinta,
    }}
  >
    <svg width={30} height={30} viewBox="0 0 30 30">
      <rect width={30} height={30} fill={B.hijau} />
      <rect x={7} y={7} width={16} height={16} rx={5} fill="none" stroke="#fff" strokeWidth={2.6} />
      <circle cx={15} cy={15} r={3.6} fill="none" stroke="#fff" strokeWidth={2.6} />
      <circle cx={20} cy={10} r={1.4} fill="#fff" />
    </svg>
    {teks}
  </div>
);

/** Bentuk-bentuk Bauhaus yang meluncur masuk lalu bergeser pelan. */
export const BentukLatar: React.FC<{ bentuk: Bentuk[] }> = ({ bentuk }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      {bentuk.map((b, i) => {
        const p = spring({ frame: frame - i * 3, fps, config: { damping: 18, stiffness: 90 } });
        const jauh = 700;
        const [dx, dy] = { kiri: [-jauh, 0], kanan: [jauh, 0], atas: [0, -jauh], bawah: [0, jauh] }[b.dari ?? "kanan"];
        const drift = Math.sin((frame + i * 40) / 50) * 8;
        const h = b.h ?? b.w;
        const st: React.CSSProperties = {
          position: "absolute",
          left: b.x,
          top: b.y,
          width: b.w,
          height: h,
          transform: `translate(${dx * (1 - p)}px, ${dy * (1 - p) + drift}px)`,
        };
        if (b.jenis === "bulatHijau") return <div key={i} style={{ ...st, borderRadius: "50%", background: B.hijau }} />;
        if (b.jenis === "kotakKuning") return <div key={i} style={{ ...st, background: B.kuning }} />;
        if (b.jenis === "segitiga")
          return (
            <svg key={i} style={st} viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon points="50,0 100,100 0,100" fill={B.tinta} />
            </svg>
          );
        return <div key={i} style={{ ...st, background: B.biru }} />;
      })}
    </AbsoluteFill>
  );
};

/* ---------- Maskot pixel hijau ---------- */
const BADAN = [
  "...........yy.",
  "...........yy.",
  "..gggggggg.g..",
  "..gggggggggg..",
  "..gkkggggkkg..",
  ".ggkkggggkkgg.",
  "..gggggggggg..",
  "..ggggKKgggg..",
  "..gggggggggg..",
  "..GGGGGGGGGG..",
  "...gg....gg...",
  "...GG....GG...",
];
const SENANG = [
  "...........yy.",
  "...........yy.",
  "..gggggggg.g..",
  "..gggggggggg..",
  "..gkkggggkkg..",
  ".ggkkggggkkgg.",
  "..gggggggggg..",
  "..ggKKKKKKgg..",
  "..ggKwwwwKgg..",
  "..GGGKKKKGGG..",
  "...gg....gg...",
  "...GG....GG...",
];
const WM: Record<string, string> = { g: B.hijau, G: B.hijauTua, k: B.tinta, K: B.tinta, y: B.kuning, w: "#FFFFFF" };

export const Maskot: React.FC<{ x: number; y: number; skala?: number; senang?: boolean; balok?: boolean; statis?: boolean }> = ({ x, y, skala = 1, senang, balok, statis }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = statis ? 1 : spring({ frame: frame - 6, fps, config: { damping: 10, stiffness: 160 } });
  const loncat = statis ? 0 : Math.abs(Math.sin(frame / 9)) * 10;
  const kedip = frame % 90 > 84;
  const rows = (senang ? SENANG : BADAN).map((r) => (kedip ? r.replace(/kk/g, "gg") : r));
  const px = 11 * skala;
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `scale(${p})`, transformOrigin: "50% 100%" }}>
      {balok ? <div style={{ position: "absolute", left: px * 1.5, top: px * 6, width: px * 11, height: px * 11, background: B.kuning }} /> : null}
      <svg width={px * 14} height={px * 13} style={{ position: "relative", top: -loncat, overflow: "visible" }}>
        <ellipse cx={px * 7} cy={px * 12.6 + loncat} rx={px * 4.5} ry={px * 0.6} fill="rgba(27,31,59,0.15)" />
        {rows.map((r, j) =>
          [...r].map((ch, i) => (ch === "." ? null : <rect key={`${i}-${j}`} x={i * px} y={j * px} width={px + 0.5} height={px + 0.5} fill={WM[ch]} />)),
        )}
      </svg>
    </div>
  );
};

/* ---------- Transisi mosaik pixel ---------- */
const PALET = [B.biru, B.biru, B.kuning, B.hijau, B.tinta, B.putih, B.putih];
export const Mosaik: React.FC<{ batas: number[] }> = ({ batas }) => {
  const frame = useCurrentFrame();
  const b = batas.find((x) => frame >= x - 9 && frame <= x + 9);
  if (b === undefined) return null;
  const sel = 120;
  const cols = 9;
  const rows = 16;
  const out: React.ReactNode[] = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const h = Math.abs(Math.sin((i + 1) * 12.9898 + (j + 1) * 78.233 + b) * 43758.5453) % 1;
      const h2 = Math.abs(Math.sin((i + 1) * 39.3468 + (j + 1) * 11.135 + b) * 24634.6345) % 1;
      const on = b - 9 + h * 8;
      const off = b + 1 + h2 * 8;
      if (frame < on || frame > off) continue;
      out.push(<div key={`${i}-${j}`} style={{ position: "absolute", left: i * sel, top: j * sel, width: sel, height: sel, background: PALET[Math.floor(h2 * PALET.length)] }} />);
    }
  return <AbsoluteFill style={{ zIndex: 50 }}>{out}</AbsoluteFill>;
};

/* ---------- Subtitle karaoke Bauhaus ---------- */
export const CaptionBauhaus: React.FC<{ chunks: CaptionChunk[] }> = ({ chunks }) => {
  const frame = useCurrentFrame();
  const idx = chunks.findIndex((c, i) => frame >= c.start && frame < (chunks[i + 1]?.start ?? c.end + 12) && frame < c.end + 12);
  if (idx < 0) return null;
  const c = chunks[idx];
  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        right: 60,
        top: 1650,
        minHeight: 150,
        padding: "22px 34px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: B.putih,
        border: `4px solid ${B.tinta}`,
        borderLeft: `16px solid ${B.hijau}`,
        boxShadow: `10px 10px 0 ${B.tinta}`,
        fontFamily: jakarta,
        fontWeight: 700,
        fontSize: 46,
        lineHeight: 1.28,
        textAlign: "center",
        zIndex: 40,
      }}
    >
      <div>
        {c.words.map((w, i) => {
          const aktif = frame >= w.start && frame < w.end;
          const sudah = frame >= w.end;
          return (
            <span key={i} style={{ color: aktif ? B.biru : sudah ? B.tinta : B.abu, marginRight: 12 }}>
              {w.w}
            </span>
          );
        })}
      </div>
    </div>
  );
};
