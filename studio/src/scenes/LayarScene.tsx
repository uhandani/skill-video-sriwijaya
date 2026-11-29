import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, mono, sans } from "../brand/theme";
import { GoldText } from "../components/GoldText";
import { Laptop } from "../components/Laptop";
import type { LayarBaris, LayarProps } from "../storyboard/types";
import { Kicker, clamp, easeOut, useS } from "./common";

/** Jendela gelap bergaya terminal di dalam layar laptop. */
const Jendela: React.FC<{ judul?: string; s: number; children: React.ReactNode }> = ({ judul, s, children }) => (
  <AbsoluteFill style={{ background: "linear-gradient(180deg,#141726 0%,#0C0E18 100%)", fontFamily: mono }}>
    <div style={{ height: 46 * s, display: "flex", alignItems: "center", gap: 10 * s, padding: `0 ${20 * s}px`, background: "#1D2033", borderBottom: `${2 * s}px solid rgba(237,181,61,0.35)` }}>
      {["#E0675A", "#E8B54A", "#6CC28A"].map((c) => (
        <div key={c} style={{ width: 14 * s, height: 14 * s, borderRadius: "50%", background: c }} />
      ))}
      <div style={{ flex: 1, textAlign: "center", fontSize: 22 * s, color: "rgba(241,230,208,0.7)", letterSpacing: "0.06em", marginRight: 60 * s }}>{judul}</div>
    </div>
    <div style={{ padding: `${22 * s}px ${30 * s}px` }}>{children}</div>
  </AbsoluteFill>
);

const Baris: React.FC<{ b: LayarBaris; i: number; s: number; size: number }> = ({ b, i, s, size }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = (b.at ?? 0.6 + i * 1.2) * fps;
  const p = interpolate(frame, [at, at + 10], [0, 1], { ...clamp, easing: easeOut });
  const warnaIkon = b.jenis === "peringatan" ? "#F08A5D" : C.emas;
  const warnaTeks = b.jenis === "emas" ? C.emasMuda : b.jenis === "peringatan" ? "#F6B08F" : C.krem;
  return (
    <div style={{ opacity: p, translate: `${(1 - p) * 30 * s}px 0px`, display: "flex", gap: 16 * s, alignItems: "flex-start", fontSize: size, lineHeight: 1.3, marginBottom: 14 * s }}>
      <span style={{ color: warnaIkon, fontWeight: 700, minWidth: size * 1.1 }}>{b.ikon ?? `${i + 1}.`}</span>
      <span style={{ color: warnaTeks, fontWeight: b.jenis === "emas" ? 700 : 400 }}>{b.teks}</span>
    </div>
  );
};

/**
 * Adegan "layar": bingkai laptop berisi
 *  - `klip`  : rekaman layar (MP4 di public/), berurutan, dengan zoom/pan halus
 *  - `ketik` : prompt yang diketik huruf demi huruf + balasan
 *  - `daftar`: jendela berisi langkah bernomor
 * plus `chip` (label fitur) di bawah laptop. Semua elemen boleh diberi isyarat "kata".
 */
export const LayarScene: React.FC<LayarProps & { durasi: number }> = ({ kicker, judul, klip, ketik, daftar, chip, durasi }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { s, height } = useS();
  const w = 940 * s;
  const pJ = interpolate(frame, [0, 16], [0, 1], { ...clamp, easing: easeOut });
  const pL = interpolate(frame, [4, 24], [0, 1], { ...clamp, easing: easeOut });

  let layar: React.ReactNode = null;
  if (klip?.length) {
    const ats = klip.map((k, i) => (k.at ?? (i === 0 ? 0 : (durasi * i) / klip.length)) * fps);
    layar = klip.map((k, i) => {
      const from = Math.round(ats[i]);
      const to = Math.round(i + 1 < klip.length ? ats[i + 1] : durasi * fps);
      const len = Math.max(1, to - from);
      const lokal = frame - from;
      const [z0, z1] = k.zoom ?? [1, 1];
      const z = interpolate(lokal, [0, len], [z0, z1], { ...clamp, easing: (x) => x * x * (3 - 2 * x) });
      // fokus = titik rekaman yang ingin berada di tengah layar (dibatasi agar tepi tidak kosong)
      const [cx, cy] = k.fokus ?? [0.5, 0.5];
      const tengah = (c: number) => Math.min(1 - 0.5 / z, Math.max(0.5 / z, c));
      const asal = (c: number) => (z <= 1.0001 ? 0.5 : (z * tengah(c) - 0.5) / (z - 1));
      const op = i === 0 ? 1 : interpolate(lokal, [0, 8], [0, 1], clamp);
      return (
        <Sequence key={i} from={from} durationInFrames={Math.round(durasi * fps) - from} layout="none">
          <AbsoluteFill style={{ opacity: op }}>
            <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: `${asal(cx) * 100}% ${asal(cy) * 100}%` }}>
              <OffthreadVideo src={staticFile(k.src)} startFrom={Math.round((k.mulai ?? 0) * fps)} muted style={{ width: "100%", height: "100%" }} />
            </AbsoluteFill>
            {k.catatan ? (
              <div style={{ position: "absolute", left: 16 * s, top: 14 * s, padding: `${6 * s}px ${14 * s}px`, borderRadius: 8 * s, background: "rgba(10,12,22,0.82)", border: `${1.5 * s}px solid rgba(237,181,61,0.5)`, fontFamily: sans, fontWeight: 700, fontSize: 22 * s, color: C.krem, letterSpacing: "0.04em" }}>
                {k.catatan}
              </div>
            ) : null}
          </AbsoluteFill>
        </Sequence>
      );
    });
  } else if (ketik) {
    const mulai = (ketik.at ?? 0.6) * fps;
    const cps = ketik.cps ?? 28;
    const n = Math.max(0, Math.min(ketik.teks.length, Math.floor(((frame - mulai) / fps) * cps)));
    const selesai = n >= ketik.teks.length;
    const kedip = Math.floor(frame / 15) % 2 === 0;
    const size = 31 * s;
    layar = (
      <Jendela judul={ketik.judulJendela ?? "~/wallpaper — claude"} s={s}>
        <div style={{ fontSize: size, lineHeight: 1.42, color: C.krem, whiteSpace: "pre-wrap" }}>
          <span style={{ color: C.emas, fontWeight: 700 }}>{"> "}</span>
          {ketik.teks.slice(0, n)}
          {!selesai || kedip ? <span style={{ display: "inline-block", width: size * 0.55, height: size * 1.05, background: C.emas, verticalAlign: "text-bottom", opacity: selesai ? 0.8 : 1 }} /> : null}
        </div>
        <div style={{ marginTop: 20 * s }}>
          {(ketik.balasan ?? []).map((b, i) => (
            <Baris key={i} b={b} i={i} s={s} size={28 * s} />
          ))}
        </div>
      </Jendela>
    );
  } else if (daftar) {
    layar = (
      <Jendela judul={daftar.judulJendela} s={s}>
        <div style={{ fontFamily: sans, paddingTop: 10 * s }}>
          {daftar.baris.map((b, i) => (
            <Baris key={i} b={b} i={i} s={s} size={38 * s} />
          ))}
        </div>
      </Jendela>
    );
  }

  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: height * 0.085 }}>
      {kicker ? <Kicker text={kicker} /> : null}
      {judul ? (
        <div style={{ marginTop: 10 * s, opacity: pJ, scale: `${0.9 + 0.1 * pJ}`, textAlign: "center", padding: `0 ${60 * s}px` }}>
          <GoldText size={(judul.length > 22 ? 70 : 84) * s} shineAt={10}>
            {judul}
          </GoldText>
        </div>
      ) : null}
      <div style={{ marginTop: 36 * s, opacity: pL, translate: `0px ${(1 - pL) * 40 * s}px` }}>
        <Laptop w={w}>{layar}</Laptop>
      </div>
      {chip?.length ? (
        <div style={{ marginTop: 34 * s, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14 * s, padding: `0 ${70 * s}px` }}>
          {chip.map((c, i) => {
            const at = (c.at ?? 1 + i * 0.8) * fps;
            const p = interpolate(frame, [at, at + 10], [0, 1], { ...clamp, easing: easeOut });
            return (
              <div
                key={i}
                style={{
                  opacity: p,
                  scale: `${0.7 + 0.3 * p}`,
                  padding: `${10 * s}px ${22 * s}px`,
                  borderRadius: 999,
                  background: c.emas ? C.emas : "rgba(8,20,18,0.6)",
                  border: `${2.5 * s}px solid ${c.emas ? C.emasMuda : C.aksen2}`,
                  fontFamily: sans,
                  fontWeight: 800,
                  fontSize: 32 * s,
                  color: c.emas ? C.navyDalam : C.krem,
                  boxShadow: c.emas ? "0 0 24px rgba(237,181,61,0.5)" : "none",
                }}
              >
                {c.teks}
              </div>
            );
          })}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
