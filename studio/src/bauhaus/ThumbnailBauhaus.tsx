import React from "react";
import { AbsoluteFill, Img, staticFile, useVideoConfig } from "remotion";
import { Kertas, Maskot, Sorotan } from "./komponen";
import { B, jakarta } from "./tema";
import type { BauhausStoryboard } from "./types";

/** Thumbnail Bauhaus: hook besar + jendela berisi tangkapan layar + maskot & bentuk. */
export const ThumbnailBauhaus: React.FC<{ storyboard: BauhausStoryboard; hook: string; sub: string; gambar: string }> = ({ storyboard, hook, sub, gambar }) => {
  const { width, height } = useVideoConfig();
  const potret = height > width;
  const kartu = (w: number) => (
    <div style={{ width: w, background: B.putih, border: `5px solid ${B.tinta}`, boxShadow: `16px 16px 0 ${B.tinta}`, transform: "rotate(-1.5deg)" }}>
      <div style={{ height: w * 0.055, display: "flex", alignItems: "center", gap: w * 0.01, padding: `0 ${w * 0.018}px`, background: B.abuMuda, borderBottom: `5px solid ${B.tinta}` }}>
        {[B.merah, "#E8B54A", "#3CB179"].map((c) => (
          <div key={c} style={{ width: w * 0.016, height: w * 0.016, borderRadius: "50%", background: c }} />
        ))}
      </div>
      <Img src={staticFile(gambar)} style={{ display: "block", width: "100%", aspectRatio: "16 / 9", objectFit: "cover" }} />
    </div>
  );
  const judul = (size: number, align: "center" | "left") => (
    <div style={{ fontFamily: jakarta, fontWeight: 800, fontSize: size, lineHeight: 1.02, color: B.tinta, letterSpacing: "-0.02em", whiteSpace: "pre-line", textAlign: align }}>
      <Sorotan teks={hook} />
    </div>
  );
  const pita = (size: number) => (
    <div style={{ display: "inline-block", background: B.kuning, border: `4px solid ${B.tinta}`, boxShadow: `8px 8px 0 ${B.tinta}`, padding: `${size * 0.3}px ${size * 0.6}px`, fontFamily: jakarta, fontWeight: 800, fontSize: size, color: B.tinta }}>
      {sub}
    </div>
  );
  if (potret)
    return (
      <AbsoluteFill>
        <Kertas />
        <div style={{ position: "absolute", left: 700, top: 600, width: 380, height: 720, background: B.biru }} />
        <div style={{ position: "absolute", left: 880, top: 90, width: 150, height: 150, background: B.kuning }} />
        <div style={{ position: "absolute", left: 40, top: 1500, width: 260, height: 260, borderRadius: "50%", background: B.hijau }} />
        <svg style={{ position: "absolute", left: 800, top: 1560 }} width={230} height={210} viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon points="50,0 100,100 0,100" fill={B.tinta} />
        </svg>
        <div style={{ position: "absolute", left: 60, right: 60, top: 150 }}>{judul(150, "left")}</div>
        <div style={{ position: "absolute", left: 50, top: 720 }}>{kartu(980)}</div>
        <div style={{ position: "absolute", left: 60, top: 1390 }}>{pita(46)}</div>
        <Maskot x={360} y={1500} skala={1.9} senang statis />
        <div style={{ position: "absolute", right: 60, bottom: 70, fontFamily: jakarta, fontWeight: 800, fontSize: 34, color: B.tinta }}>{storyboard.handle}</div>
      </AbsoluteFill>
    );
  return (
    <AbsoluteFill>
      <Kertas />
      <div style={{ position: "absolute", left: 1010, top: 0, width: 270, height: 470, background: B.biru }} />
      <div style={{ position: "absolute", left: 1120, top: 560, width: 220, height: 220, borderRadius: "50%", background: B.hijau }} />
      <div style={{ position: "absolute", left: 80, top: 70, width: 560 }}>{judul(96, "left")}</div>
      <div style={{ position: "absolute", left: 80, top: 450 }}>{pita(24)}</div>
      <div style={{ position: "absolute", left: 650, top: 140 }}>{kartu(580)}</div>
      <Maskot x={420} y={545} skala={1.1} senang statis />
    </AbsoluteFill>
  );
};
