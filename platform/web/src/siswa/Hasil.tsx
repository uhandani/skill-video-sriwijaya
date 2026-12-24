import Rumus from "../rumus/Rumus";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useApp } from "../konteks";
import { NAMA_JALUR, simpulJalur } from "../konten";
import { simpulLatihanBerikut } from "../latihan";
import type { Status } from "../data/tipe";
import { Judul, Px } from "../game/Piksel";
import { BagikanKartu } from "./KartuRapor";
import Titik from "./Titik";

export default function Hasil() {
  const { jalur = "" } = useParams();
  const { data } = useApp();
  const [status, setStatus] = useState<Record<string, Status> | null>(null);
  useEffect(() => { void data.statusSaya().catch(() => ({})).then(setStatus); }, [data]);
  if (!status) return <p className="redup">Memuat hasil…</p>;
  const mulai = simpulLatihanBerikut(jalur, status);
  return (
    <main>
      <Judul kecil="Tes Pondasi selesai">Hasil tes {NAMA_JALUR[jalur]}</Judul>
      <div className="tangga">
        <i /><i /><i /><i className="bolong" />
        <Px nama="ki-hajar" className="lompat" />
        <p className="balon">{mulai ? "Anak tangga yang bolong kita tambal satu per satu, ya!" : "Semua anak tangga kokoh. Hebat!"}</p>
      </div>
      <div className="skor">
        {(["kuasai", "rapuh", "bolong"] as const).map((k) => (
          <div key={k} className={k}><b>{simpulJalur(jalur).filter((s) => status[s.id] === k).length}</b><span className="sk">{k}</span></div>
        ))}
      </div>
      <section className="kartu daftar-simpul">
        {simpulJalur(jalur).map((s) => (
          <p key={s.id}><Titik status={status[s.id]} /> <span><Rumus teks={s.nama} /></span> <b className={`teks-${status[s.id] ?? "belum"}`}>{status[s.id] ?? "belum"}</b></p>
        ))}
      </section>
      {mulai
        ? <p><Link className="tombol emas penuh besar" to={`/latihan/${mulai}`}>▶ Mulai latihan</Link></p>
        : <p><b>Semua kuasai!</b> <Link to="/">Kembali ke beranda</Link></p>}
      <BagikanKartu />
    </main>
  );
}
