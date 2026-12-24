import type { ReactNode } from "react";
import type { Kunci } from "../rumus/editor";

const Kotak = () => <i className="ikon-kotak" />;
const IkonPecahan = () => <span className="ikon-pecahan"><Kotak /><Kotak /></span>;
type Tombol = { kunci: Kunci; isi: ReactNode; label?: string; jenis?: string };
const ketik = (s: string, isi = s): Tombol => ({ kunci: { ketik: s }, isi });

const TOMBOL: Tombol[] = [
  ..."12345".split("").map((x) => ketik(x)), { kunci: "hapus", isi: "⌫", label: "Hapus", jenis: "hapus" },
  ..."67890".split("").map((x) => ketik(x)), ketik(","),
  { kunci: "pecahan", isi: <IkonPecahan />, label: "Pecahan", jenis: "bentuk" },
  { kunci: "campuran", isi: <><Kotak /><IkonPecahan /></>, label: "Pecahan campuran", jenis: "bentuk" },
  { kunci: "akar", isi: <span className="ikon-akar"><Kotak /></span>, label: "Akar", jenis: "bentuk" },
  { kunci: { ketik: "²" }, isi: <><Kotak /><sup>2</sup></>, label: "Pangkat dua", jenis: "bentuk" },
  { kunci: "kiri", isi: "◀", label: "Kursor ke kiri", jenis: "arah" }, { kunci: "kanan", isi: "▶", label: "Kursor ke kanan", jenis: "arah" },
  ketik("+"), ketik("-", "−"), ketik("="), ketik("x"), ketik("("), ketik(")"),
];

/** Papan rumus: angka, bentuk (pecahan, campuran, akar, pangkat), panah kursor, dan huruf rumus bila soalnya tentang rumus. */
export default function PapanBantu({ tekan, huruf = [] }: { tekan(k: Kunci): void; huruf?: string[] }) {
  return (
    // mousedown dicegah agar isian tidak kehilangan fokus & kursor
    <div className="papan" onMouseDown={(e) => e.preventDefault()}>
      {huruf.length > 0 && (
        <div className="papan-huruf">{huruf.map((h) => <button key={h} type="button" onClick={() => tekan({ ketik: h })}>{h}</button>)}</div>
      )}
      {TOMBOL.map((t, i) => <button key={i} type="button" aria-label={t.label} className={t.jenis} onClick={() => tekan(t.kunci)}>{t.isi}</button>)}
    </div>
  );
}
