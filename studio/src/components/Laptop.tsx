import React from "react";
import { C } from "../brand/theme";

/**
 * Bingkai laptop sederhana (gaya cetak biru: garis emas tipis, bodi gelap).
 * `w` = lebar layar (px); layar 16:9. Isi layar = children.
 */
export const Laptop: React.FC<{ w: number; children: React.ReactNode; glow?: number }> = ({ w, children, glow = 0.35 }) => {
  const h = (w * 9) / 16;
  const bezel = w * 0.022;
  const r = w * 0.022;
  return (
    <div style={{ position: "relative", width: w + bezel * 2, display: "flex", flexDirection: "column", alignItems: "center" }}>
      {/* layar + bezel */}
      <div
        style={{
          position: "relative",
          width: w + bezel * 2,
          height: h + bezel * 2,
          padding: bezel,
          borderRadius: r,
          background: "linear-gradient(180deg,#1A1C26 0%,#0D0E14 100%)",
          border: `${Math.max(2, w * 0.003)}px solid ${C.emasTua}`,
          boxShadow: `0 ${w * 0.03}px ${w * 0.07}px rgba(0,0,0,0.55), 0 0 ${w * 0.08}px rgba(237,181,61,${glow * 0.35})`,
        }}
      >
        <div style={{ position: "relative", width: w, height: h, overflow: "hidden", borderRadius: r * 0.35, background: "#0B0D18" }}>{children}</div>
        <div style={{ position: "absolute", top: bezel * 0.35, left: "50%", width: bezel * 0.3, height: bezel * 0.3, marginLeft: -bezel * 0.15, borderRadius: "50%", background: "#2A2C38" }} />
      </div>
      {/* engsel + alas */}
      <div style={{ width: (w + bezel * 2) * 1.12, height: w * 0.028, marginTop: -1, borderRadius: `0 0 ${w * 0.03}px ${w * 0.03}px`, background: "linear-gradient(180deg,#3A3D4C 0%,#1B1D27 100%)", borderTop: `${Math.max(2, w * 0.003)}px solid ${C.emasTua}` }} />
      <div style={{ width: w * 0.16, height: w * 0.008, marginTop: -w * 0.028, background: "#12131A", borderRadius: `0 0 ${w * 0.01}px ${w * 0.01}px` }} />
    </div>
  );
};
