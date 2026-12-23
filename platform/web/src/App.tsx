import { BrowserRouter, Link, MemoryRouter, Navigate, Route, Routes } from "react-router-dom";
import { PenyediaApp, useApp } from "./konteks";
import Masuk from "./siswa/Masuk";
import GabungKelas from "./siswa/GabungKelas";
import Beranda from "./siswa/Beranda";
import Diagnostik from "./siswa/Diagnostik";
import Hasil from "./siswa/Hasil";
import Latihan from "./siswa/Latihan";
import Peta from "./siswa/Peta";
import Kerajaanku from "./siswa/Kerajaanku";
import Avatar from "./siswa/Avatar";
import Tokoh from "./siswa/Tokoh";
import Museum from "./siswa/Museum";
import Event from "./siswa/Event";
import KelasSaya from "./guru/KelasSaya";
import Dasbor from "./guru/Dasbor";
import PenjagaSinyal from "./PenjagaSinyal";

function Kepala() {
  const { pengguna, data, muatUlang, demo, dompet } = useApp();
  return (
    <header className="kepala">
      <Link to="/" className="logo">Δ <b>UD</b>cation</Link>
      <span className="redup">
        {demo && "Demo · "}
        {dompet && <span className="dompet" data-testid="dompet">⭐ {dompet.xp} XP · 🧱 {dompet.bata} bata · </span>}
        {pengguna && <button className="tombol garis" style={{ padding: "4px 12px", fontSize: ".85rem" }} onClick={async () => { await data.keluar(); await muatUlang(); }}>Keluar</button>}
      </span>
    </header>
  );
}

function Rute() {
  const { siap, pengguna, kelas } = useApp();
  if (!siap) return <p className="redup">Memuat…</p>;
  if (!pengguna) return <Masuk />;
  if (pengguna.peran === "guru")
    return (
      <Routes>
        <Route path="/" element={<KelasSaya />} />
        <Route path="/kelas/:id" element={<Dasbor />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  if (!kelas) return <GabungKelas />;
  return (
    <Routes>
      <Route path="/" element={<Beranda />} />
      <Route path="/tes/:jalur" element={<Diagnostik />} />
      <Route path="/hasil/:jalur" element={<Hasil />} />
      <Route path="/latihan/:simpul" element={<Latihan />} />
      <Route path="/peta" element={<Peta />} />
      <Route path="/kerajaan" element={<Kerajaanku />} />
      <Route path="/avatar" element={<Avatar />} />
      <Route path="/tokoh" element={<Tokoh />} />
      <Route path="/museum" element={<Museum />} />
      <Route path="/event" element={<Event />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

// Build pratinjau berjalan di dalam bingkai (artefak): rute disimpan di memori, bukan di alamat.
const Router = import.meta.env.VITE_DEMO_PAKSA === "1" ? MemoryRouter : BrowserRouter;

export default function App() {
  return (
    <Router>
      <PenyediaApp>
        <Kepala />
        <Rute />
        <PenjagaSinyal />
      </PenyediaApp>
    </Router>
  );
}
