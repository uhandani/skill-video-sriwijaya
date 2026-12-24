import { useEffect, useRef, useState } from "react";
import type { ProfilGame } from "../data/layanan";
import { MATERIAL } from "../game/tampil";
import { Px } from "../game/Piksel";
import Percikan from "../game/Percikan";
import { Sprit } from "../game/sprit";
import { bunyi } from "../game/suara";
import { useAksi } from "../game/useAksi";

/** Peti harta harian: gratis, sekali sehari, isinya ditentukan server (tidak ada undian ulang). */
export default function PetiHarian({ profil, atur }: { profil: ProfilGame; atur(p: ProfilGame): void }) {
  const { jalankan, berjalan, pesan } = useAksi(atur);
  const [layar, setLayar] = useState<"tutup" | "goyang" | "buka">("tutup");
  const tombol = useRef<HTMLButtonElement>(null);
  const { peti } = profil;
  useEffect(() => { if (layar === "buka") tombol.current?.focus(); }, [layar]);
  useEffect(() => {
    if (layar !== "goyang") return;
    const t = setTimeout(() => { setLayar("buka"); bunyi("peti"); }, 700);
    return () => clearTimeout(t);
  }, [layar]);
  const buka = async () => { if (await jalankan("peti", { jenis: "buka-peti" })) setLayar("goyang"); };
  return (
    <div className={`peti-baris${peti.siap && !peti.dibuka ? " siap" : ""}`} data-testid="peti">
      <Sprit nama={peti.dibuka ? "peti-buka" : "peti-tutup"} skala={3} />
      <div>
        <b>Peti Harta Harian</b>
        <p className="redup">
          {peti.dibuka ? "Sudah dibuka. Peti baru datang besok." : peti.siap ? "Petimu siap dibuka!" : `Selesaikan ${peti.perlu} titah untuk membukanya (${peti.selesai}/${peti.perlu}).`}
        </p>
      </div>
      {peti.siap && !peti.dibuka && <button className="tombol emas kecil" disabled={berjalan !== null} onClick={() => void buka()}>Buka Peti</button>}
      {pesan && <p className="galat" role="alert">{pesan}</p>}
      {layar !== "tutup" && peti.isi && (
        <div className="lembar" role="dialog" aria-modal="true" aria-label="Peti Harta Harian">
          <div className={`peti-panggung ${layar}`}>
            <div className="sinar" aria-hidden="true" />
            <Percikan picu={layar === "buka" ? 1 : 0} y={0.45} jumlah={80} warna={["#f2b93b", "#ffe08a", "#fff3d6", "#ff8a3b"]} />
            <Sprit nama={layar === "buka" ? "peti-buka" : "peti-tutup"} skala={9} className="peti-besar" />
            {layar === "buka" && (
              <>
                <h2>{peti.isi.nama}!</h2>
                <ul className="isi-peti" aria-label="Isi peti">
                  {MATERIAL.filter((m) => peti.isi!.material[m.id]).map((m, i) => (
                    <li key={m.id} className="panel" style={{ animationDelay: `${0.15 + i * 0.18}s` }}><Px nama={m.id} tinggi={44} /><b>+{peti.isi!.material[m.id]}</b> {m.nama}</li>
                  ))}
                </ul>
                <button ref={tombol} className="tombol emas penuh besar" onClick={() => setLayar("tutup")}>Simpan ke lumbung</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
