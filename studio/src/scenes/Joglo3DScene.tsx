import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { C, sans } from "../brand/theme";
import { GoldText } from "../components/GoldText";
import type { Joglo3DProps } from "../storyboard/types";
import { Kicker, clamp, easeOut, useS } from "./common";

/**
 * Adegan 3D Rumah Joglo Puhti (Ngawi) — ukuran mengikuti Nugroho, JUARA 5(1) 2022:
 * denah 10 m (barat–timur, sumbu x) × 18 m (utara–selatan, sumbu z), dinding papan 3 m, lantai tanah +15 cm,
 * atap genteng gelap tanpa plafon dengan kemiringan 15° / 30° / 45°, tinggi atap 6 m, teras 2,5 m utara-selatan,
 * 2 jendela depan (selatan), rumah tetangga 1–2 m di barat & timur.
 * Animasi: kamera mengorbit, atap terangkat per tingkat ("unboxing"), sinar matahari, partikel udara mengalir.
 */

const WX = 10, LZ = 18, FL = 0.15, WH = 3;
const hx = WX / 2, hz = LZ / 2;
const T15 = Math.tan((15 * Math.PI) / 180), T30 = Math.tan((30 * Math.PI) / 180);
const E0: [number, number] = [WX + 2, LZ + 5], E1: [number, number] = [WX - 1, LZ - 2], P1: [number, number] = [4.6, 6.2];
const yE0 = FL + 2.75, yE1 = yE0 + 1.5 * T15, yP1 = yE1 + ((E1[0] - P1[0]) / 2) * T30, yB = FL + WH + 6;
const LIFT = { emper: 0.5, penanggap: 1.7, brunjung: 3.2 };
const GOLD = 0xedb53d, COOL = 0x9cc3f2, WARM = 0xe0773a;

type V3 = [number, number, number];
const ease = Easing.bezier(0.45, 0, 0.2, 1);

function hipGeo(w0: number, d0: number, y0: number, w1: number, d1: number, y1: number) {
  const v = [[-w0 / 2, y0, -d0 / 2], [w0 / 2, y0, -d0 / 2], [w0 / 2, y0, d0 / 2], [-w0 / 2, y0, d0 / 2], [-w1 / 2, y1, -d1 / 2], [w1 / 2, y1, -d1 / 2], [w1 / 2, y1, d1 / 2], [-w1 / 2, y1, d1 / 2]];
  const f = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  const pos: number[] = [];
  for (const q of f) {
    const [a, b, c, d] = q.map((i) => v[i]);
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const lines: THREE.Vector3[] = [];
  for (const q of f) {
    const [a, b, c, d] = q.map((i) => new THREE.Vector3(...(v[i] as V3)));
    for (let t = 0.2; t < 1; t += 0.2) lines.push(a.clone().lerp(d, t), b.clone().lerp(c, t));
  }
  return { geo, tiles: new THREE.BufferGeometry().setFromPoints(lines) };
}

type Flow = { curve: THREE.CatmullRomCurve3; tube: THREE.Mesh; glow: THREE.Mesh; head: THREE.Mesh; dots: THREE.Mesh[]; c0: THREE.Color; c1: THREE.Color };

function buildScene() {
  const root = new THREE.Group();
  const M = (c: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0.05, ...o });
  const edgeMat = (op: number, color = GOLD) => new THREE.LineBasicMaterial({ color, transparent: true, opacity: op });
  const add = (o: THREE.Object3D, parent: THREE.Object3D = root) => (parent.add(o), o);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, ed = 0.5, parent: THREE.Object3D = root) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    add(m, parent);
    if (ed) {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), edgeMat(ed));
      e.position.set(x, y, z);
      add(e, parent);
    }
    return m;
  };
  // tanah halaman (tandus) + cincin emas
  const g = new THREE.Mesh(new THREE.CircleGeometry(19, 72), M(0x5a3c22, { roughness: 1 }));
  g.rotation.x = -Math.PI / 2;
  add(g);
  const ring = new THREE.Mesh(new THREE.RingGeometry(18.7, 18.95, 120), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.55 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  add(ring);
  box(WX + 5.2, FL, LZ + 5.2, 0, FL / 2, 0, M(0x8a6a48), 0.35);
  const white = M(0xe9e2d2), woodD = M(0x5a3820);
  const plankWall = (x0: number, z0: number, x1: number, z1: number, skip: [number, number][] = []) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 0.32), al = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      if (skip.some(([a, b]) => t > a && t < b)) continue;
      box(al ? 0.27 : 0.05, 2.5, al ? 0.05 : 0.27, x0 + (x1 - x0) * t, FL + 1.6, z0 + (z1 - z0) * t, white, 0);
    }
    for (const y of [FL + 0.3, FL + 2.9]) box(al ? len : 0.12, 0.1, al ? 0.12 : len, (x0 + x1) / 2, y, (z0 + z1) / 2, woodD, 0.4);
    box(al ? len : 0.14, 0.16, al ? 0.14 : len, (x0 + x1) / 2, FL + WH, (z0 + z1) / 2, woodD, 0.5);
  };
  plankWall(-hx, -hz, hx, -hz);
  plankWall(-hx, -hz, -hx, hz);
  plankWall(-hx, hz, hx, hz, [[0.12, 0.33], [0.44, 0.56], [0.67, 0.88]]);
  for (const cx of [-2.25, 2.25]) {
    box(2.1, 0.1, 0.14, cx, FL + 0.9, hz, woodD, 0.6);
    box(2.1, 0.1, 0.14, cx, FL + 2.35, hz, woodD, 0.6);
    for (const s of [-1, 1]) box(0.1, 1.45, 0.14, cx + s * 1.05, FL + 1.62, hz, woodD, 0.6);
  }
  box(1.2, 0.1, 0.14, 0, FL + 2.5, hz, woodD, 0.6);
  for (const s of [-1, 1]) box(0.1, 2.4, 0.14, s * 0.6, FL + 1.3, hz, woodD, 0.6);
  for (let z = -hz; z <= hz + 0.01; z += 3) box(0.2, WH, 0.2, hx, FL + WH / 2, z, woodD, 0.5);
  const part = M(0xd8cfbd);
  for (const cx of [-2.5, 2.5]) box(4.6, 2.2, 0.06, cx, FL + 1.1, -hz + 4, part, 0.3);
  box(0.06, 2.2, 4, 0, FL + 1.1, -hz + 2, part, 0.3);
  for (const [x, z] of [[-1.6, -2.2], [1.6, -2.2], [-1.6, 2.2], [1.6, 2.2]]) {
    box(0.32, yP1 - 0.9 - FL, 0.32, x, FL + (yP1 - 0.9 - FL) / 2, z, woodD, 0.6);
    box(0.55, 0.25, 0.55, x, FL + 0.12, z, M(0x9c9078), 0.3);
  }
  for (let k = 0; k < 3; k++) {
    const sx = 3.4 + k * 0.4, sz = 4.6 + k * 0.4, y = yP1 - 0.8 + k * 0.22;
    for (const [w, d, x, z] of [[sx, 0.2, 0, -sz / 2], [sx, 0.2, 0, sz / 2], [0.2, sz, -sx / 2, 0], [0.2, sz, sx / 2, 0]]) box(w, 0.22, d, x, y, z, M(0xa4652f), 0.6);
  }
  for (const z of [-hz - 2.4, hz + 2.4]) for (const x of [-hx, -hx / 2, 0, hx / 2, hx]) box(0.18, 2.6, 0.18, x, FL + 1.3, z, woodD, 0.5);

  // atap
  const roofs: Record<"emper" | "penanggap" | "brunjung", { group: THREE.Group; mat: THREE.MeshStandardMaterial }> = {} as never;
  const mk = (name: keyof typeof LIFT, w0: number, d0: number, y0: number, w1: number, d1: number, y1: number) => {
    const grp = new THREE.Group();
    const { geo, tiles } = hipGeo(w0, d0, y0, w1, d1, y1);
    const mat = new THREE.MeshStandardMaterial({ color: 0x9a6448, roughness: 0.7, side: THREE.DoubleSide, transparent: true, opacity: 1 });
    grp.add(new THREE.Mesh(geo, mat));
    grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), edgeMat(0.95)));
    grp.add(new THREE.LineSegments(tiles, edgeMat(0.3, 0xf8da88)));
    add(grp);
    roofs[name] = { group: grp, mat };
  };
  mk("emper", E0[0], E0[1], yE0, E1[0], E1[1], yE1);
  mk("penanggap", E1[0], E1[1], yE1, P1[0], P1[1], yP1);
  mk("brunjung", P1[0], P1[1], yP1, 0.02, 1.4, yB);

  // rumah tetangga
  const nbMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, transparent: true, opacity: 0.55 });
  const nbW = box(6, 3.2, 16, -hx - 4.6, 1.6, 0, nbMat, 0.25);
  const nbE = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(6, 3.2, 16)), edgeMat(0.35, 0xf8da88));
  nbE.position.set(hx + 4.6, 1.6, 0);
  add(nbE);

  // matahari
  const sun = new THREE.Group();
  sun.add(new THREE.Mesh(new THREE.SphereGeometry(1.6, 32, 16), new THREE.MeshBasicMaterial({ color: 0xffd36b })));
  sun.add(new THREE.Mesh(new THREE.SphereGeometry(2.7, 32, 16), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.25 })));
  sun.position.set(-16, 22, 8);
  add(sun);

  // aliran (tube + kepala panah + partikel)
  const flows: Record<string, Flow[]> = { panas: [], sejuk: [], matahari: [] };
  const flow = (key: string, pts: V3[], c0: number, c1: number, r = 0.11) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const tg = new THREE.TubeGeometry(curve, 120, r, 10, false);
    const col0 = new THREE.Color(c0), col1 = new THREE.Color(c1);
    const colors: number[] = [];
    const n = tg.attributes.position.count, per = 11;
    for (let i = 0; i < n; i++) {
      const c = col0.clone().lerp(col1, Math.floor(i / per) / 120);
      colors.push(c.r, c.g, c.b);
    }
    tg.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const tube = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 }));
    const glow = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, r * 2.6, 10, false), new THREE.MeshBasicMaterial({ color: c1, transparent: true, opacity: 0.15 }));
    const head = new THREE.Mesh(new THREE.ConeGeometry(r * 3.4, r * 7.5, 16), new THREE.MeshBasicMaterial({ color: c1 }));
    const dots = Array.from({ length: 5 }, () => new THREE.Mesh(new THREE.SphereGeometry(r * 1.9, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })));
    for (const o of [tube, glow, head, ...dots]) add(o);
    flows[key].push({ curve, tube, glow, head, dots, c0: col0, c1: col1 });
  };
  // panas: sinar matahari ke atap gelap; udara panas naik ke atap tinggi
  flow("matahari", [[-16, 22, 8], [-2.2, yE1 + 1.6, 3.5]], GOLD, GOLD, 0.07);
  flow("matahari", [[-16, 22, 8], [-4.6, yE0 + 0.7, 8]], GOLD, GOLD, 0.07);
  flow("panas", [[-1, 1.6, 3], [0, 3.4, 0.6], [0, 6.6, 0], [0.1, 9.6, 0.2], [0.3, yB + 3.4, 0.3]], WARM, WARM);
  flow("panas", [[1.2, 1.6, -2], [0.6, 4.4, -0.6], [0.4, 7.6, -0.4], [0.6, 10.8, 0.3]], WARM, WARM);
  flow("panas", [[3, 2.6, -5.5], [4.6, FL + 2.95, -5.5], [6.6, 3.4, -5.5]], WARM, WARM, 0.08);
  flow("panas", [[3, 2.6, 4.5], [4.6, FL + 2.95, 4.5], [6.6, 3.4, 4.5]], WARM, WARM, 0.08);
  // sejuk: masuk lewat jendela depan & celah bawah dinding barat, menghangat lalu naik
  flow("sejuk", [[-2.3, 1.6, hz + 6], [-2.2, 1.6, hz + 0.3], [-1, 1.4, 3], [0, 3.2, 0.6], [0, 5.4, 0]], COOL, WARM);
  flow("sejuk", [[2.3, 1.6, hz + 6], [2.2, 1.6, hz + 0.3], [1.2, 1.5, 2], [0.6, 4, -0.6]], COOL, WARM);
  flow("sejuk", [[-hx - 1.4, FL + 0.25, -3], [-hx + 0.6, FL + 0.25, -3], [-2.5, 0.6, -3.2]], COOL, COOL, 0.08);
  flow("sejuk", [[-hx - 1.4, FL + 0.25, 1.5], [-hx + 0.6, FL + 0.25, 1.5], [-2.5, 0.6, 1.4]], COOL, COOL, 0.08);

  return { root, roofs, flows, sun, nbW: nbW as THREE.Mesh, nbE };
}

/** progres p (0..1): gambar tube sebagian, kepala panah di ujung, partikel mengalir terus (waktu t detik). */
function setFlow(f: Flow, p: number, t: number) {
  const vis = p > 0.001;
  for (const o of [f.tube, f.glow, f.head, ...f.dots]) o.visible = vis;
  if (!vis) return;
  const idx = (f.tube.geometry.index?.count ?? 0) * p;
  f.tube.geometry.setDrawRange(0, Math.floor(idx / 6) * 6);
  f.glow.geometry.setDrawRange(0, Math.floor(((f.glow.geometry.index?.count ?? 0) * p) / 6) * 6);
  const end = f.curve.getPoint(p), tan = f.curve.getTangent(p).normalize();
  f.head.position.copy(end);
  f.head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  f.dots.forEach((d, i) => {
    const u = ((t * 0.35 + i / f.dots.length) % 1) * p;
    d.position.copy(f.curve.getPoint(u));
    (d.material as THREE.MeshBasicMaterial).color.copy(f.c0.clone().lerp(f.c1, u));
    (d.material as THREE.MeshBasicMaterial).opacity = 0.9 * Math.min(1, p * 3);
  });
}

const World: React.FC<{ props: Joglo3DProps; t: number; cam: THREE.PerspectiveCamera }> = ({ props, t, cam }) => {
  const w = useMemo(buildScene, []);
  const at = (nama: string) => props.momen?.find((m) => m.nama === nama)?.at;
  // atap
  (Object.keys(LIFT) as (keyof typeof LIFT)[]).forEach((k) => {
    const a = at(k);
    const p = a === undefined ? (props.atapTerbuka ? 1 : 0) : interpolate(t, [a, a + 0.9], [0, 1], { ...clamp, easing: easeOut });
    w.roofs[k].group.position.y = LIFT[k] * p;
    w.roofs[k].mat.opacity = 1 - 0.18 * p;
    w.roofs[k].mat.depthWrite = p < 0.05;
  });
  // aliran
  for (const key of ["matahari", "panas", "sejuk"] as const) {
    const a = at(key);
    const p = a === undefined ? (props.alirTerus?.includes(key) ? 1 : 0) : interpolate(t, [a, a + 2.2], [0, 1], { ...clamp, easing: ease });
    w.flows[key].forEach((f, i) => setFlow(f, Math.max(0, Math.min(1, p * 1.15 - i * 0.05)), t));
  }
  w.sun.visible = props.matahari !== false;
  const tg = at("tetangga");
  const hl = tg === undefined ? 0 : interpolate(t, [tg, tg + 0.6, tg + 2.6, tg + 3.4], [0, 1, 1, 0.4], clamp);
  (w.nbW.material as THREE.MeshStandardMaterial).color.set(new THREE.Color(0x5c4632).lerp(new THREE.Color(0xedb53d), hl * 0.6));
  void cam;
  return <primitive object={w.root} />;
};

const Cam: React.FC<{ cam: THREE.PerspectiveCamera }> = ({ cam }) => {
  // salin posisi & arah kamera hitung ke kamera bawaan r3f
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  camera.position.copy(cam.position);
  camera.quaternion.copy(cam.quaternion);
  camera.fov = cam.fov;
  camera.near = 0.1;
  camera.far = 300;
  camera.updateProjectionMatrix();
  return null;
};

export const Joglo3DScene: React.FC<Joglo3DProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const { s } = useS();
  const t = frame / fps;
  const dur = durationInFrames / fps;
  const k = props.kamera;
  // pose kamera pada waktu tt (detik) — dipakai untuk frame ini & untuk tata letak label yang tetap
  const pose = (tt: number, c: THREE.PerspectiveCamera) => {
    const u = interpolate(tt, [0, dur], [0, 1], { ...clamp, easing: ease });
    const lerp = (a: number[], b: number[] | undefined) => (b ? a.map((v, i) => v + (b[i] - v) * u) : a);
    const ang = lerp([k.sudut[0]], [k.sudut[1] ?? k.sudut[0]])[0], rad = lerp([k.jarak[0]], [k.jarak[1] ?? k.jarak[0]])[0], hgt = lerp([k.tinggi[0]], [k.tinggi[1] ?? k.tinggi[0]])[0];
    const look = lerp(k.lihat ?? [0, 5, 0], k.lihatKe) as V3;
    const a = (ang * Math.PI) / 180;
    c.position.set(look[0] + rad * Math.sin(a), hgt, look[2] + rad * Math.cos(a));
    c.lookAt(new THREE.Vector3(...look));
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
  };
  const cam = useMemo(() => new THREE.PerspectiveCamera(37, width / height, 0.1, 300), [width, height]);
  pose(t, cam);

  // label: sisi & posisi kotak DIKUNCI (dihitung sekali dari pose kamera di tengah adegan) supaya tidak melompat/berkedip;
  // hanya garis penunjuk yang mengikuti titik 3D saat kamera bergerak.
  const layout = useMemo(() => {
    const c0 = new THREE.PerspectiveCamera(37, width / height, 0.1, 300);
    pose(dur / 2, c0);
    const base = (props.label ?? []).map((l, i) => {
      const v = new THREE.Vector3(...(l.titik as V3)).project(c0);
      const ax = (v.x * 0.5 + 0.5) * width, ay = (-v.y * 0.5 + 0.5) * height;
      return { i, sisi: (l.sisi ?? (ax < width / 2 ? "kiri" : "kanan")) as "kiri" | "kanan", ay };
    });
    const out: Record<number, { sisi: "kiri" | "kanan"; ly: number }> = {};
    for (const side of ["kiri", "kanan"] as const) {
      let last = -Infinity;
      for (const b of base.filter((x) => x.sisi === side).sort((x, y) => x.ay - y.ay)) {
        const ly = Math.max(Math.min(Math.max(b.ay, height * 0.2), height * 0.68), last + 110 * s);
        last = ly;
        out[b.i] = { sisi: side, ly };
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, dur]);
  const placed = (props.label ?? []).map((l, i) => {
    const v = new THREE.Vector3(...(l.titik as V3)).project(cam);
    const p = interpolate(frame, [(l.at ?? 0.5) * fps, (l.at ?? 0.5) * fps + 12], [0, 1], { ...clamp, easing: easeOut });
    return { ...l, ax: (v.x * 0.5 + 0.5) * width, ay: (-v.y * 0.5 + 0.5) * height, p, sisi: layout[i].sisi, ly: layout[i].ly };
  });
  const warna = (w?: string) => (w === "sejuk" ? "#9CC3F2" : w === "panas" ? "#E0773A" : C.emas);
  const pJudul = interpolate(frame, [0, 16], [0, 1], { ...clamp, easing: easeOut });

  return (
    <AbsoluteFill>
      <ThreeCanvas width={width} height={height} linear={false} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}>
        <Cam cam={cam} />
        <hemisphereLight args={[0xfff0dc, 0x3a2412, 0.95]} />
        <directionalLight position={[-8, 26, 14]} intensity={2.2} color={0xffe2a8} />
        <World props={props} t={t} cam={cam} />
      </ThreeCanvas>
      {props.judul ? (
        <div style={{ position: "absolute", top: height * 0.07, width: "100%", textAlign: "center", opacity: pJudul }}>
          {props.kicker ? <Kicker text={props.kicker} /> : null}
          <div style={{ marginTop: 10 * s }}>
            <GoldText size={(props.judulBesar ? 104 : 72) * s} shineAt={8}>
              {props.judul}
            </GoldText>
          </div>
          {props.sub ? <div style={{ marginTop: 10 * s, fontFamily: sans, fontWeight: 700, fontSize: 36 * s, color: C.krem }}>{props.sub}</div> : null}
        </div>
      ) : null}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        {placed.map((l, i) => {
          const lx = l.sisi === "kiri" ? 230 * s : width - 230 * s;
          return l.p > 0 ? (
            <g key={i} opacity={l.p}>
              <line x1={lx} y1={l.ly} x2={l.ax} y2={l.ay} stroke={warna(l.warna)} strokeWidth={2.5 * s} strokeOpacity={0.9} />
              <circle cx={l.ax} cy={l.ay} r={7 * s} fill={warna(l.warna)} />
            </g>
          ) : null;
        })}
      </svg>
      {placed.map((l, i) =>
        l.p > 0 ? (
          <div
            key={i}
            style={{
              position: "absolute",
              top: l.ly,
              left: l.sisi === "kiri" ? 60 * s : undefined,
              right: l.sisi === "kanan" ? 60 * s : undefined,
              width: 340 * s,
              transform: `translateY(-50%) translateX(${(1 - l.p) * (l.sisi === "kiri" ? -30 : 30) * s}px)`,
              opacity: l.p,
              textAlign: l.sisi === "kiri" ? "left" : "right",
            }}
          >
            <span style={{ display: "inline-block", padding: `${8 * s}px ${16 * s}px`, borderRadius: 10 * s, background: "rgba(25,15,8,.86)", border: `${2.5 * s}px solid ${warna(l.warna)}`, fontFamily: sans, fontWeight: 800, fontSize: 30 * s, lineHeight: 1.2, color: C.krem }}>
              {l.teks}
              {l.sub ? <span style={{ display: "block", fontWeight: 600, fontSize: 23 * s, opacity: 0.85 }}>{l.sub}</span> : null}
            </span>
          </div>
        ) : null,
      )}
    </AbsoluteFill>
  );
};
