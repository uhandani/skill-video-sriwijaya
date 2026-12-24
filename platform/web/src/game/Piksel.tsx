import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { gambar } from "./gambar";

/** Gambar pixel; `alt` kosong = hiasan. */
export function Px({ nama, tinggi, alt = "", className = "", style }: { nama: string; tinggi?: number; alt?: string; className?: string; style?: CSSProperties }) {
  return <img className={`px ${className}`} src={gambar(nama)} alt={alt} style={{ ...(tinggi ? { height: tinggi } : {}), ...style }} />;
}

/** Judul layar dengan tombol kembali ◀. */
export function Judul({ children, kecil, kanan, ke = "/", label = "Kembali ke Beranda" }: { children: ReactNode; kecil?: ReactNode; kanan?: ReactNode; ke?: string; label?: string }) {
  return (
    <div className="judul-layar">
      <Link to={ke} className="kembali" aria-label={label}>◀</Link>
      <div>
        {kecil && <p className="sk hijau">{kecil}</p>}
        <h2>{children}</h2>
      </div>
      {kanan && <span className="kanan">{kanan}</span>}
    </div>
  );
}

/** Deret kotak kemajuan. */
export function Blok({ n, total }: { n: number; total: number }) {
  return <div className="blok" style={{ gridTemplateColumns: `repeat(${total}, 1fr)` }} aria-hidden="true">{Array.from({ length: total }, (_, i) => <span key={i} className={i < n ? "isi" : ""} />)}</div>;
}
