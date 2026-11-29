import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { DeltaLogo } from "../components/DeltaLogo";
import type { LayarBaris, LayarKlip } from "../storyboard/types";
import { Kartu, Sorotan, klem, useMasuk } from "./komponen";
import { B, jakarta, monoB } from "./tema";
import type { BauhausScene, Tag } from "./types";

const fpsDetik = (d: number | undefined, fps: number, def: number) => Math.round((d ?? def) * fps);

/* ---------- isi jendela ---------- */
const Klip: React.FC<{ klip: LayarKlip[]; durasi: number }> = ({ klip, durasi }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ats = klip.map((k, i) => (k.at ?? (i === 0 ? 0 : (durasi * i) / klip.length)) * fps);
  return (
    <>
      {klip.map((k, i) => {
        const from = Math.round(ats[i]);
        const to = Math.round(i + 1 < klip.length ? ats[i + 1] : durasi * fps);
        const lokal = frame - from;
        const [z0, z1] = k.zoom ?? [1, 1];
        const z = interpolate(lokal, [0, Math.max(1, to - from)], [z0, z1], { ...klem, easing: (x) => x * x * (3 - 2 * x) });
        const [cx, cy] = k.fokus ?? [0.5, 0.5];
        const tengah = (c: number) => Math.min(1 - 0.5 / z, Math.max(0.5 / z, c));
        const asal = (c: number) => (z <= 1.0001 ? 0.5 : (z * tengah(c) - 0.5) / (z - 1));
        const op = i === 0 ? 1 : interpolate(lokal, [0, 6], [0, 1], klem);
        return (
          <Sequence key={i} from={from} durationInFrames={Math.max(1, Math.round(durasi * fps) - from)} layout="none">
            <AbsoluteFill style={{ opacity: op }}>
              <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: `${asal(cx) * 100}% ${asal(cy) * 100}%` }}>
                <OffthreadVideo src={staticFile(k.src)} startFrom={Math.round((k.mulai ?? 0) * fps)} muted style={{ width: "100%", height: "100%" }} />
              </AbsoluteFill>
              {k.catatan ? (
                <div style={{ position: "absolute", left: 14, top: 14, padding: "6px 14px", background: B.kuning, border: `3px solid ${B.tinta}`, fontFamily: jakarta, fontWeight: 800, fontSize: 24, color: B.tinta }}>
                  {k.catatan}
                </div>
              ) : null}
            </AbsoluteFill>
          </Sequence>
        );
      })}
    </>
  );
};

const BarisCentang: React.FC<{ b: LayarBaris; i: number; size: number }> = ({ b, i, size }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = fpsDetik(b.at, fps, 0.6 + i * 1.2);
  const p = interpolate(frame, [at, at + 8], [0, 1], klem);
  return (
    <div style={{ opacity: p, transform: `translateX(${(1 - p) * 30}px)`, display: "flex", gap: 14, fontSize: size, lineHeight: 1.35, marginBottom: 8 }}>
      <span style={{ color: B.hijau, fontWeight: 700 }}>{b.ikon ?? "✓"}</span>
      <span style={{ color: B.tinta }}>{b.teks}</span>
    </div>
  );
};

const Ketik: React.FC<{ ketik: NonNullable<BauhausScene["props"]["ketik"]> }> = ({ ketik }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const mulai = (ketik.at ?? 0.6) * fps;
  const n = Math.max(0, Math.min(ketik.teks.length, Math.floor(((frame - mulai) / fps) * (ketik.cps ?? 30))));
  const selesai = n >= ketik.teks.length;
  return (
    <AbsoluteFill style={{ background: B.putih, padding: "26px 32px", fontFamily: monoB }}>
      <div style={{ fontSize: 31, lineHeight: 1.42, color: B.tinta, whiteSpace: "pre-wrap" }}>
        <span style={{ color: B.biru, fontWeight: 700 }}>{"> "}</span>
        {ketik.teks.slice(0, n)}
        {!selesai || Math.floor(frame / 15) % 2 === 0 ? <span style={{ display: "inline-block", width: 17, height: 33, background: B.biru, verticalAlign: "text-bottom" }} /> : null}
      </div>
      <div style={{ marginTop: 18 }}>
        {(ketik.balasan ?? []).map((b, i) => (
          <BarisCentang key={i} b={b} i={i} size={28} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

/** Jendela peramban: kartu putih + bilah judul (titik merah-kuning-hijau + alamat). */
export const Jendela: React.FC<{ judul?: string; y: number; at?: number; children: React.ReactNode }> = ({ judul, y, at = 0, children }) => (
  <Kartu at={at} miring={-1} style={{ left: 56, top: y, width: 968 }}>
    <div style={{ height: 58, display: "flex", alignItems: "center", gap: 10, padding: "0 16px", background: B.abuMuda, borderBottom: `4px solid ${B.tinta}` }}>
      {[B.merah, "#E8B54A", "#3CB179"].map((c) => (
        <div key={c} style={{ width: 15, height: 15, borderRadius: "50%", background: c }} />
      ))}
      <div style={{ flex: 1, marginLeft: 14, height: 34, border: `2px solid ${B.tinta}`, background: B.putih, display: "flex", alignItems: "center", padding: "0 14px", fontFamily: jakarta, fontSize: 21, color: "#4A4E68" }}>{judul}</div>
    </div>
    <div style={{ position: "relative", width: 960, height: 540, overflow: "hidden", background: "#0B0D18" }}>{children}</div>
  </Kartu>
);

/** Kartu daftar bergaya pilihan kuis: kotak huruf kuning + teks. */
const DaftarKartu: React.FC<{ judul?: string; baris: LayarBaris[]; y: number }> = ({ judul, baris, y }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <Kartu at={0} miring={-0.6} style={{ left: 56, top: y, width: 968, padding: "30px 34px 22px" }}>
      {judul ? <div style={{ fontFamily: jakarta, fontWeight: 800, fontSize: 25, letterSpacing: "0.12em", color: "#4A4E68", marginBottom: 18 }}>{judul}</div> : null}
      {baris.map((b, i) => {
        const at = fpsDetik(b.at, fps, 0.8 + i * 1.2);
        const p = interpolate(frame, [at, at + 8], [0, 1], klem);
        const awas = b.jenis === "peringatan";
        return (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
              padding: "16px 18px",
              marginBottom: 16,
              border: `3px solid ${p > 0.5 ? (awas ? B.merah : B.biru) : "#DCDDE3"}`,
              background: awas && p > 0.5 ? "#FFF1EE" : B.putih,
              opacity: 0.3 + 0.7 * p,
              fontFamily: jakarta,
            }}
          >
            <div style={{ flex: "none", width: 52, height: 52, display: "grid", placeItems: "center", background: awas ? B.merah : B.kuning, color: awas ? "#fff" : B.tinta, fontWeight: 800, fontSize: 28 }}>{b.ikon ?? String(i + 1)}</div>
            <div style={{ fontWeight: 700, fontSize: 36, lineHeight: 1.22, color: B.tinta }}>
              <Sorotan teks={b.teks} />
            </div>
          </div>
        );
      })}
    </Kartu>
  );
};

const TagBaris: React.FC<{ tag: Tag[]; y: number; kolom?: boolean }> = ({ tag, y }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: y, display: "flex", flexWrap: "wrap", gap: 16 }}>
      {tag.map((t, i) => {
        const at = fpsDetik(t.at, fps, 1 + i * 0.7);
        const p = interpolate(frame, [at, at + 7], [0, 1], klem);
        const bg = t.warna === "biru" ? B.biru : t.warna === "hijau" ? B.hijau : t.warna === "kuning" ? B.kuning : B.putih;
        const fg = t.warna === "biru" || t.warna === "hijau" ? B.putih : B.tinta;
        return (
          <div
            key={i}
            style={{
              opacity: p,
              transform: `scale(${0.6 + 0.4 * p}) rotate(${(1 - p) * -6}deg)`,
              padding: "12px 22px",
              background: bg,
              color: fg,
              border: `3px solid ${B.tinta}`,
              boxShadow: `6px 6px 0 ${B.tinta}`,
              fontFamily: jakarta,
              fontWeight: 800,
              fontSize: 34,
            }}
          >
            {t.teks}
          </div>
        );
      })}
    </div>
  );
};

const SorotKartu: React.FC<{ sorot: NonNullable<BauhausScene["props"]["sorot"]>[number] }> = ({ sorot }) => {
  const { fps } = useVideoConfig();
  const at = fpsDetik(sorot.at, fps, 1);
  const p = useMasuk(at);
  if (p <= 0.001) return null;
  return (
    <Kartu at={at} miring={-0.8} style={{ left: 90, top: sorot.y ?? 860, width: 900, padding: "24px 34px" }}>
      {sorot.kecil ? <div style={{ fontFamily: jakarta, fontWeight: 600, fontSize: 28, color: "#4A4E68" }}>{sorot.kecil}</div> : null}
      <div style={{ fontFamily: jakarta, fontWeight: 800, fontSize: 64, lineHeight: 1.08, color: B.tinta, marginTop: 4, letterSpacing: "-0.01em" }}>
        <Sorotan teks={sorot.judul} />
      </div>
      {sorot.sub ? <div style={{ fontFamily: jakarta, fontWeight: 700, fontSize: 30, color: B.tinta, marginTop: 10 }}>{sorot.sub}</div> : null}
    </Kartu>
  );
};

/* ---------- adegan ---------- */
export const AdeganLayar: React.FC<{ sc: BauhausScene }> = ({ sc }) => {
  const p = sc.props;
  const y = p.jendelaY ?? 190;
  return (
    <AbsoluteFill>
      {p.daftar ? (
        <DaftarKartu judul={p.daftar.judul} baris={p.daftar.baris} y={y} />
      ) : (
        <Jendela judul={p.judulJendela} y={y}>
          {p.klip ? <Klip klip={p.klip} durasi={sc.durasi} /> : p.ketik ? <Ketik ketik={p.ketik} /> : null}
        </Jendela>
      )}
      {p.chip ? <TagBaris tag={p.chip} y={p.daftar ? 1180 : 870} /> : null}
      {(p.sorot ?? []).map((s, i) => (
        <SorotKartu key={i} sorot={s} />
      ))}
    </AbsoluteFill>
  );
};

const WARNA_ALUR = { biru: B.biru, hijau: B.hijau, kuning: B.kuning, tinta: B.tinta };
export const AdeganAlur: React.FC<{ sc: BauhausScene }> = ({ sc }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kartu = sc.props.kartu ?? [];
  const tinggi = 210;
  const jarak = 120;
  const y0 = 200;
  return (
    <AbsoluteFill>
      {kartu.map((k, i) => {
        const at = fpsDetik(k.at, fps, 0.5 + i * 1.5);
        const y = y0 + i * (tinggi + jarak);
        const atSebelum = i > 0 ? fpsDetik(kartu[i - 1].at, fps, 0.5 + (i - 1) * 1.5) : at;
        const atPanah = Math.max(at, atSebelum);
        const panah = interpolate(frame, [atPanah, atPanah + 10], [0, 1], klem);
        const w = WARNA_ALUR[k.warna ?? "biru"];
        return (
          <React.Fragment key={i}>
            {i > 0 ? (
              <svg style={{ position: "absolute", left: 500, top: y - jarak + 6, overflow: "visible" }} width={80} height={jarak}>
                <line x1={40} y1={0} x2={40} y2={(jarak - 30) * panah} stroke={B.tinta} strokeWidth={8} />
                {panah > 0.95 ? <polygon points={`22,${jarak - 34} 58,${jarak - 34} 40,${jarak - 10}`} fill={B.tinta} /> : null}
              </svg>
            ) : null}
            <Kartu at={at} miring={i % 2 ? 0.8 : -0.8} style={{ left: 150, top: y, width: 780, height: tinggi, display: "flex", alignItems: "center", gap: 28, padding: "0 30px" }}>
              <div style={{ flex: "none", width: 120, height: 120, background: w, borderRadius: k.warna === "hijau" ? "50%" : 0, border: `4px solid ${B.tinta}` }} />
              <div style={{ fontFamily: jakarta }}>
                <div style={{ fontWeight: 800, fontSize: 56, color: B.tinta, lineHeight: 1.05 }}>{k.judul}</div>
                {k.ket ? <div style={{ fontWeight: 600, fontSize: 30, color: "#4A4E68", marginTop: 6 }}>{k.ket}</div> : null}
              </div>
            </Kartu>
          </React.Fragment>
        );
      })}
      {sc.props.tag ? <TagBaris tag={sc.props.tag} y={y0 + kartu.length * (tinggi + jarak) - 40} /> : null}
    </AbsoluteFill>
  );
};

export const AdeganPenutup: React.FC<{ sc: BauhausScene }> = ({ sc }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pr = sc.props.profil;
  const ikutiAt = fpsDetik(sc.props.momen?.find((m) => m.nama === "ikuti")?.at, fps, sc.durasi - 2);
  const diikuti = frame >= ikutiAt;
  const tekan = interpolate(frame, [ikutiAt - 4, ikutiAt, ikutiAt + 5], [1, 0.92, 1], klem);
  const ping = sc.props.pengingat;
  return (
    <AbsoluteFill>
      {pr ? (
        <Kartu at={0} miring={-0.6} style={{ left: 70, top: 200, width: 940, padding: "34px 36px 32px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
            <div style={{ width: 190, height: 190, borderRadius: "50%", background: "#262B4A", border: `5px solid ${B.biru}`, display: "grid", placeItems: "center" }}>
              <DeltaLogo size={120} isStatic id="bh-avatar" />
            </div>
            <div style={{ display: "flex", gap: 46, fontFamily: jakarta, color: B.tinta }}>
              {pr.statistik.map(([a, b2], i) => (
                <div key={i} style={{ textAlign: "center" }}>
                  <div style={{ fontWeight: 800, fontSize: 46 }}>{a}</div>
                  <div style={{ fontSize: 24, color: "#4A4E68" }}>{b2}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={{ fontFamily: jakarta, fontWeight: 800, fontSize: 46, color: B.tinta, marginTop: 20 }}>{pr.nama}</div>
          {pr.bio.map((l, i) => (
            <div key={i} style={{ fontFamily: jakarta, fontSize: 28, color: "#3A3E58", marginTop: 4 }}>
              {l}
            </div>
          ))}
          <div style={{ display: "flex", gap: 18, marginTop: 26, fontFamily: jakarta, fontWeight: 700, fontSize: 32 }}>
            <div style={{ flex: 1, height: 72, display: "grid", placeItems: "center", background: diikuti ? B.putih : B.biru, color: diikuti ? B.tinta : B.putih, border: `4px solid ${diikuti ? B.tinta : B.biru}`, transform: `scale(${tekan})` }}>
              {diikuti ? "Diikuti ✓" : "Ikuti"}
            </div>
            <div style={{ flex: 1, height: 72, display: "grid", placeItems: "center", background: B.abuMuda, color: B.tinta }}>Kirim pesan</div>
          </div>
        </Kartu>
      ) : null}
      {ping ? (
        <Kartu at={fpsDetik(ping.at, fps, 2)} miring={0.6} style={{ left: 110, top: 880, width: 860, padding: "26px 30px", display: "flex", alignItems: "center", gap: 28 }}>
          <div style={{ flex: "none", width: 110, height: 110, background: B.tinta, color: B.kuning, display: "grid", placeItems: "center", fontFamily: monoB, fontWeight: 700, fontSize: 52 }}>{"</>"}</div>
          <div style={{ fontFamily: jakarta }}>
            <div style={{ fontWeight: 600, fontSize: 27, color: "#4A4E68" }}>{ping.kecil}</div>
            <div style={{ fontWeight: 800, fontSize: 46, color: B.tinta, lineHeight: 1.12 }}>
              <Sorotan teks={ping.teks} />
            </div>
          </div>
        </Kartu>
      ) : null}
    </AbsoluteFill>
  );
};

export const AdeganSumber: React.FC<{ sc: BauhausScene }> = ({ sc }) => (
  <AbsoluteFill>
    <Kartu at={0} miring={-0.4} style={{ left: 60, top: 200, width: 960, padding: "32px 36px" }}>
      <div style={{ fontFamily: jakarta, fontWeight: 800, fontSize: 26, letterSpacing: "0.14em", color: "#4A4E68" }}>SUMBER RISET</div>
      {(sc.props.daftarSumber ?? []).map((s, i) => (
        <div key={i} style={{ display: "flex", gap: 18, marginTop: 22, fontFamily: jakarta, fontSize: 30, lineHeight: 1.3, color: B.tinta }}>
          <span style={{ flex: "none", width: 44, height: 44, display: "grid", placeItems: "center", background: B.kuning, fontWeight: 800, fontSize: 24 }}>{i + 1}</span>
          <span>{s}</span>
        </div>
      ))}
      {sc.props.catatan ? <div style={{ marginTop: 26, paddingTop: 18, borderTop: `3px dashed ${B.abu}`, fontFamily: jakarta, fontSize: 25, color: "#4A4E68" }}>{sc.props.catatan}</div> : null}
    </Kartu>
  </AbsoluteFill>
);
