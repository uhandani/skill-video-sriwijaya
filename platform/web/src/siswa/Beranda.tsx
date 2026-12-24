import Rumus from "../rumus/Rumus";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../konteks";
import { JALUR_UJI, NAMA_JALUR, PETA, simpulJalur } from "../konten";
import { simpulLatihanBerikut } from "../latihan";
import type { Status } from "../data/tipe";
import Titik from "./Titik";
import LobbyGame from "./LobbyGame";

/** Lobby: profil, sumber daya, spanduk main, Titah Raja, menu game, event, lalu daftar jalur & Tes Pondasi. */
export default function Beranda() {
  const { data } = useApp();
  const [status, setStatus] = useState<Record<string, Status> | null>(null);
  useEffect(() => { void data.statusSaya().catch(() => ({})).then(setStatus); }, [data]);
  if (!status) return <p className="redup">Memuat…</p>;
  return (
    <main>
      <LobbyGame status={status} />
      <h3>Tes Pondasi & jalur belajar</h3>
      {JALUR_UJI.map((j) => {
        const ss = simpulJalur(j);
        const sudahTes = ss.some((s) => status[s.id]);
        const berikut = simpulLatihanBerikut(j, status);
        return (
          <section className="kartu jalur" key={j}>
            <div className="jalur-kepala"><h3>{NAMA_JALUR[j]}</h3><span className="sk">{j}</span></div>
            <p className="deret-titik">{ss.map((s) => <Titik key={s.id} status={status[s.id]} />)}</p>
            {!sudahTes && <Link className="tombol emas" to={`/tes/${j}`}>Mulai tes (±{Math.round(ss.length * 1.2)} menit)</Link>}
            {sudahTes && berikut && <Link className="tombol" to={`/latihan/${berikut}`}>Lanjut latihan: <Rumus teks={PETA.simpul.find((s) => s.id === berikut)?.nama ?? ""} /></Link>}
            {sudahTes && !berikut && <p><b>Semua simpul kuasai.</b> Mantap!</p>}
            {sudahTes && <p><Link to={`/tes/${j}`}>Ulang tes</Link></p>}
          </section>
        );
      })}
      <p className="redup keterangan"><span><Titik status="kuasai" />kuasai</span><span><Titik status="rapuh" />rapuh</span><span><Titik status="bolong" />bolong</span><span><Titik />belum dites</span></p>
    </main>
  );
}
