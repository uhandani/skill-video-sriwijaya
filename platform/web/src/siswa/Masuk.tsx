import { useState } from "react";
import { konten } from "../../../server/kontenGame";
import { useApp } from "../konteks";
import { gambar } from "../game/gambar";
import { Px } from "../game/Piksel";

export default function Masuk() {
  const { data, muatUlang, masukGuruDemo } = useApp();
  const [galat, setGalat] = useState("");
  return (
    <main className="masuk">
      <div className="masuk-panggung" style={{ backgroundImage: `linear-gradient(180deg, #120c2a 0 8%, rgba(18,12,42,.55) 8% 14%, rgba(18,12,42,0) 14% 62%, rgba(18,12,42,.7) 62% 82%, #120c2a 82%), url(${gambar("peta")})` }}>
        <div className="masuk-logo">
          <Px nama="logo" tinggi={62} alt="Logo UDcation Delta Kawung" />
          <span><b>UD</b>CATION</span>
        </div>
        <span className="pita sk">Babak 1 · Jejak Kerajaan Awal</span>
        <div className="masuk-tokoh" aria-hidden="true">
          <Px nama="kartini" /><Px nama="sultan-agung" /><Px nama="gajah-mada" /><Px nama="malahayati" /><Px nama="habibie" />
        </div>
      </div>
      <h1>Taklukkan MTK,<br /><b>bangun kerajaanmu!</b></h1>
      <p className="tengah">Soal yang kamu kuasai jadi bata, emas, dan rempah untuk kerajaanmu.</p>
      <div className="masuk-fitur">
        <div className="panel"><Px nama="keraton" tinggi={40} /><p className="sk">Bangun kerajaan</p></div>
        <div className="panel"><Px nama="ki-hajar" tinggi={40} /><p className="sk">{konten().tokoh.length} tokoh</p></div>
        <div className="panel"><Px nama="yupa" tinggi={40} /><p className="sk">Pecahkan misteri</p></div>
      </div>
      <button className="tombol emas penuh besar" onClick={async () => {
        try { await data.masukGoogle(); await muatUlang(); } catch (e) { setGalat(`Gagal masuk: ${(e as Error).message}`); }
      }}>▶ Masuk dengan Google</button>
      {masukGuruDemo && <p><button className="tombol penuh" onClick={async () => { masukGuruDemo(); await muatUlang(); }}>Masuk sebagai Guru (demo)</button></p>}
      {galat && <p className="galat">{galat}</p>}
      <p className="redup tengah">Kami hanya menyimpan nama, email, dan jawabanmu untuk gurumu. Tanpa iklan.</p>
    </main>
  );
}
