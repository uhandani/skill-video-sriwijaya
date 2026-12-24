import { Sprit } from "./sprit";

// Titik laut dalam & lajur kapal: dihitung dari warna peta.png (kotak penuh laut), jadi tidak pernah menimpa daratan.
const OMBAK: [number, number][] = [
  [111, 500], [180, 576], [60, 593], [1525, 51], [1174, 58], [834, 383], [378, 592], [1456, 610], [1234, 598], [1345, 180], [430, 261], [82, 454],
  [1354, 583], [1272, 49], [112, 366], [296, 589], [707, 474], [1518, 101], [1549, 280], [560, 572], [1554, 627], [1524, 206], [732, 14], [1490, 556],
  [1200, 418], [96, 41], [914, 146], [1600, 189], [462, 51], [580, 112], [105, 310], [1452, 236], [450, 434], [242, 490],
];
/** [x awal, y, panjang lajur, lama (detik), tunda] */
const KAPAL: [number, number, number, number, number][] = [[20, 566, 640, 64, 0], [1130, 602, 480, 52, -20], [310, 20, 420, 46, -10], [432, 392, 250, 34, -6], [1185, 116, 430, 50, -30], [672, 466, 220, 32, -14]];
const AWAN: [number, number, number, number][] = [[60, 6, 90, 0], [300, 4, 120, -40], [430, 5, 105, -75], [150, 7, 135, -100]];

/** Lapisan hidup di atas peta: ombak, kapal layar, awan. Hiasan murni CSS (berhenti bila gerak dikurangi). */
export default function PetaHidup() {
  return (
    <div className="peta-hidup" aria-hidden="true">
      {OMBAK.map(([x, y], i) => <i key={i} className="ombak" style={{ left: x, top: y, animationDelay: `${-(i % 7) * 0.6}s` }} />)}
      {KAPAL.map(([x, y, jarak, lama, tunda], i) => (
        <span key={i} className="kapal" style={{ left: x, top: y, ["--jarak" as string]: `${jarak}px`, animationDuration: `${lama}s`, animationDelay: `${tunda}s` }}><Sprit nama="kapal" skala={2} /></span>
      ))}
      {AWAN.map(([y, skala, lama, tunda], i) => (
        <span key={i} className="awan" style={{ top: y, animationDuration: `${lama}s`, animationDelay: `${tunda}s` }}><Sprit nama="awan" skala={skala} /></span>
      ))}
    </div>
  );
}
