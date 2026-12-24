import { useEffect, useSyncExternalStore } from "react";
import { BrowserRouter, Link, MemoryRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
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
import Duel from "./siswa/Duel";
import KelasSaya from "./guru/KelasSaya";
import Dasbor from "./guru/Dasbor";
import PenjagaSinyal from "./PenjagaSinyal";
import LanjutMain from "./siswa/LanjutMain";
import NavBawah from "./game/NavBawah";
import { Px } from "./game/Piksel";
import { Sprit } from "./game/sprit";
import { aturBisu, dengarBisu, pasangKlik, sedangBisu } from "./game/suara";

/** Pindah layar = mulai dari atas. */
function KeAtas() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

/** Tombol suara di pojok: mati = semua efek & musik hening, diingat di HP ini. */
function TombolSuara() {
  const bisu = useSyncExternalStore(dengarBisu, sedangBisu);
  return (
    <button type="button" className="tombol garis kecil tombol-suara" aria-pressed={bisu} aria-label={bisu ? "Nyalakan suara" : "Matikan suara"} onClick={() => aturBisu(!bisu)}>
      <Sprit nama={bisu ? "bisu" : "suara"} skala={2} />
    </button>
  );
}

function Kepala() {
  const { pengguna, data, muatUlang, demo, dompet } = useApp();
  if (!pengguna) return <div className="suara-masuk"><TombolSuara /></div>; // layar masuk punya logo sendiri
  return (
    <header className="kepala">
      <Link to="/" className="logo" aria-label="UDcation"><Px nama="logo" tinggi={26} /><span><b>UD</b>CATION</span></Link>
      {dompet && <span className="dompet" data-testid="dompet"><b>{dompet.xp} XP</b> · {dompet.bata} bata</span>}
      <span className="kepala-kanan">
        {demo && <span className="sk emas cap-demo">Demo</span>}
        <TombolSuara />
        <button className="tombol garis kecil" onClick={async () => { await data.keluar(); await muatUlang(); }}>Keluar</button>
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
    <>
    <Routes>
      <Route path="/" element={<Beranda />} />
      <Route path="/tes/:jalur" element={<Diagnostik />} />
      <Route path="/hasil/:jalur" element={<Hasil />} />
      <Route path="/latihan" element={<LanjutMain />} />
      <Route path="/latihan/:simpul" element={<Latihan />} />
      <Route path="/peta" element={<Peta />} />
      <Route path="/kerajaan" element={<Kerajaanku />} />
      <Route path="/avatar" element={<Avatar />} />
      <Route path="/tokoh" element={<Tokoh />} />
      <Route path="/museum" element={<Museum />} />
      <Route path="/event" element={<Event />} />
      <Route path="/duel" element={<Duel />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    <NavBawah />
    </>
  );
}

// Build pratinjau berjalan di dalam bingkai (artefak): rute disimpan di memori, bukan di alamat.
const Router = import.meta.env.VITE_DEMO_PAKSA === "1" ? MemoryRouter : BrowserRouter;

export default function App() {
  useEffect(pasangKlik, []);
  return (
    <Router>
      <PenyediaApp>
        <KeAtas />
        <Kepala />
        <Rute />
        <PenjagaSinyal />
      </PenyediaApp>
    </Router>
  );
}
