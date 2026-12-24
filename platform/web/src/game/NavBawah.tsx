import { NavLink, useLocation } from "react-router-dom";
import { Px } from "./Piksel";

const ISI = [
  { ke: "/", gambar: "keraton", nama: "Lobby" },
  { ke: "/peta", gambar: "gapura", nama: "Peta" },
  { ke: "/latihan", gambar: null, nama: "Main" },
  { ke: "/tokoh", gambar: "wayang", nama: "Kartu" },
  { ke: "/kerajaan", gambar: "mahkota", nama: "Kerajaan" },
];

/** Navigasi bawah siswa; disembunyikan saat mengerjakan soal supaya layar lega. */
export default function NavBawah() {
  const { pathname } = useLocation();
  if (/^\/((tes|latihan)\/|duel)/.test(pathname)) return null;
  return (
    <nav className="nav-bawah" aria-label="Menu utama">
      {ISI.map((m) => (
        <NavLink key={m.ke} to={m.ke} end>
          {m.gambar ? <Px nama={m.gambar} tinggi={30} /> : <b className="main" aria-hidden="true">▶</b>}
          <span className="sk">{m.nama}</span>
        </NavLink>
      ))}
    </nav>
  );
}
