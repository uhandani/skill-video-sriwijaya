import { useState } from "react";
import { Px } from "../game/Piksel";
import { DEMO_KODE, useApp } from "../konteks";

const PESAN = {
  "tidak-ada": "Kode itu tidak ditemukan. Cek lagi huruf dan angkanya, ya.",
  nonaktif: "Kelas ini sedang ditutup. Tanyakan ke gurumu.",
  "sudah-punya-kelas": "Kamu sudah tergabung di sebuah kelas.",
} as const;

export default function GabungKelas() {
  const { data, demo, muatUlang, pengguna } = useApp();
  const [kode, setKode] = useState(demo ? DEMO_KODE : ""); // demo: kode sudah terisi, tinggal ketuk Gabung
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(false);
  return (
    <main>
      <div className="sapa">
        <Px nama="ki-hajar" tinggi={150} className="lompat" />
        <div className="balon">
          <h2>Halo, {pengguna?.nama.split(" ")[0]}!</h2>
          <p>{demo ? <>Kode demo <b>{DEMO_KODE}</b> sudah terisi. Ketuk Gabung!</> : "Ketik kode kelas dari gurumu."}</p>
        </div>
      </div>
      <form className="kartu" onSubmit={async (e) => {
        e.preventDefault();
        setSibuk(true); setGalat("");
        try {
          const r = await data.gabungKelas(kode);
          if (r.ok || r.alasan === "sudah-punya-kelas") await muatUlang();
          else setGalat(PESAN[r.alasan]);
        } catch (err) { setGalat(`Gagal: ${(err as Error).message}`); }
        setSibuk(false);
      }}>
        <label htmlFor="kode">Kode kelas</label>
        <input id="kode" className="isian" value={kode} onChange={(e) => setKode(e.target.value.toUpperCase())}
          autoCapitalize="characters" autoComplete="off" maxLength={7} placeholder="mis. KAWUNG7" />
        <p><button className="tombol emas penuh" disabled={sibuk || kode.trim().length < 7}>Gabung</button></p>
        {galat && <p className="galat" role="alert">{galat}</p>}
      </form>
    </main>
  );
}
