import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { PETA } from "../konten";
import { adaSoal } from "../game/tampil";
import { gambar, gambarPakaian } from "../game/gambar";
import { Blok, Judul, Px } from "../game/Piksel";
import PetaHidup from "../game/PetaHidup";
import { Api } from "../game/sprit";
import { BagikanKartu } from "./KartuRapor";
import LayarGame from "./LayarGame";
import type { ProfilGame } from "../data/layanan";

type K = ProfilGame["kerajaan"][number];
const keadaan = (k: K) =>
  k.dikuasai ? { teks: "Dikuasai", kelas: "dikuasai" }
  : k.menyala ? { teks: "Menyala", kelas: "menyala" }
  : { teks: "Padam", kelas: "padam" };
const namaJalur = (j: string) => PETA.jalur.find((x) => x.id === j)?.nama ?? j;

/** Letak penanda pada peta.png (1678×660); Majapahit & Singhasari digeser sedikit agar tidak bertumpuk. */
const LETAK: Record<string, [number, number]> = {
  kutai: [810, 266], tarumanagara: [463, 487], sriwijaya: [384, 367],
  "mataram-kuno": [575, 536], singhasari: [694, 562], majapahit: [646, 508],
};

function Isi({ profil }: { profil: ProfilGame }) {
  const daftar = profil.kerajaan;
  // Panel kerajaan yang dipilih naik ke atas daftar (CSS order). "Kini" = kerajaan pertama yang bisa dimainkan dan belum dikuasai.
  const kini = daftar.find((k) => !k.dikuasai && k.jalur.some(adaSoal)) ?? daftar[0];
  const [pilih, setPilih] = useState(kini?.id ?? "");
  const bingkai = useRef<HTMLDivElement>(null);
  const pusat = LETAK[pilih];
  useEffect(() => {
    const el = bingkai.current;
    if (el && pusat) el.scrollTo({ left: pusat[0] - el.clientWidth / 2, top: pusat[1] - el.clientHeight / 2 });
  }, [pusat]);
  const titik = daftar.filter((k) => LETAK[k.id]).map((k) => LETAK[k.id].join(",")).join(" ");
  const sampai = LETAK[kini?.id ?? ""];
  return (
    <>
      <Judul kecil="Jejak Kerajaan Awal" kanan={<span className="sk">★ {daftar.filter((k) => k.dikuasai).length}/{daftar.length}</span>}>Peta Babak 1</Judul>
      <div className="peta-bingkai" ref={bingkai} tabIndex={0} role="group" aria-label="Peta Nusantara, geser untuk menjelajah">
        <div className="peta-isi" style={{ backgroundImage: `url(${gambar("peta")})` }}>
          <svg aria-hidden="true" viewBox="0 0 1678 660" shapeRendering="crispEdges">
            <polyline points={titik} className="rute-alas" /><polyline points={titik} className="rute" />
          </svg>
          <PetaHidup />
          {daftar.map((k) => LETAK[k.id] && (
            <button key={k.id} type="button" className={`penanda ${keadaan(k).kelas}${pilih === k.id ? " dipilih" : ""}${k.jalur.some(adaSoal) ? " siap" : ""}`}
              style={{ left: LETAK[k.id][0], top: LETAK[k.id][1] }} aria-pressed={pilih === k.id} onClick={() => setPilih(k.id)}>
              {(k.menyala || k.dikuasai) && <span className="obor-peta" aria-hidden="true"><Api skala={2} /><Api skala={2} /></span>}
              <i aria-hidden="true">{k.dikuasai ? "★" : daftar.indexOf(k) + 1}</i><span className="sk">{k.nama}</span>
            </button>
          ))}
          {sampai && <Px nama={gambarPakaian(profil.avatar.pakaian)} className="peta-aku lompat" style={{ left: sampai[0] - 34, top: sampai[1] - 62 }} />}
        </div>
      </div>
      <p className="redup tengah">Geser peta untuk menjelajah. Separuh simpul kuasai = menyala, semua = dikuasai.</p>
      <div className="daftar-kerajaan">
      {daftar.map((k) => {
        const s = keadaan(k);
        const segera = !k.jalur.some(adaSoal);
        return (
          <section key={k.id} className={`panel kerajaan ${s.kelas}${segera ? " segera" : ""}${pilih === k.id ? " dipilih" : ""}`} data-testid="kerajaan" data-id={k.id}>
            <h3><span data-testid="nama-kerajaan">{k.nama}</span><span className="cap-keadaan">{s.teks}</span></h3>
            <Blok n={k.simpulKuasai} total={k.simpulTotal} />
            <p className="redup">{k.simpulKuasai}/{k.simpulTotal} simpul kuasai</p>
            {k.dikuasai && <BagikanKartu teks={`Pamer: ${k.nama} takluk!`} />}
            {segera && <p><b>Segera hadir</b> — soal kerajaan ini sedang disiapkan.</p>}
            <ul className="daftar-jalur">
              {k.jalur.map((j) => (
                <li key={j}>
                  {adaSoal(j)
                    ? <Link className="tombol emas" to={`/tes/${j}`}>▶ {j} · {namaJalur(j)}</Link>
                    : <span className="redup">{j} · {namaJalur(j)} (segera)</span>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      </div>
    </>
  );
}

/** Peta Babak 1: kerajaan urut isi JSON; menyala/dikuasai dihitung server dari status simpul. */
export default function Peta() {
  return <LayarGame nama="Peta" isi={(p) => <Isi profil={p} />} />;
}
