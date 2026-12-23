import type { ProfilGame } from "../data/layanan";
import { konten, type Pakaian } from "../../../server/kontenGame";
import { ikonPakaian, teksSyarat } from "../game/tampil";
import { useAksi } from "../game/useAksi";
import LayarGame from "./LayarGame";

type Jenis = "pakaian" | "bingkai";

function Isi({ profil, atur }: { profil: ProfilGame; atur: (p: ProfilGame) => void }) {
  const { jalankan, berjalan, pesan } = useAksi(atur);
  const bingkai = konten().bingkai.find((b) => b.id === profil.avatar.bingkai);

  const daftar = (jenis: Jenis, isi: Pakaian[]) => (
    <ul className="daftar-avatar">
      {isi.map((x) => {
        const terbuka = !!profil[jenis].find((d) => d.id === x.id)?.terbuka;
        const dipakai = profil.avatar[jenis] === x.id;
        const syarat = teksSyarat(x.syarat);
        return (
          <li key={x.id} className={`pilihan${terbuka ? "" : " terkunci"}`} data-testid={jenis} data-id={x.id}>
            <div className="pilihan-baris">
              <span><b aria-hidden="true">{terbuka ? x.ikon : "🔒"}</b> {x.nama} <small className="redup">· {x.daerah}</small></span>
              {dipakai ? <span className="selesai-cap">✓ Dipakai</span>
                : terbuka ? <button className="tombol garis" disabled={berjalan !== null}
                  onClick={() => void jalankan(x.id, { jenis: "pakai", [jenis]: x.id }, x.syarat)}>{berjalan === x.id ? "Memakai…" : "Pakai"}</button>
                : null}
            </div>
            {!terbuka && syarat && <p className="syarat">🔒 Syarat: {syarat}</p>}
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <h2>👘 Avatar</h2>
      <section className="kartu avatar-tampil">
        <div className={`avatar besar${bingkai ? ` bingkai-${bingkai.id}` : ""}`} data-testid="avatar-besar" aria-label="Avatar sekarang">
          {ikonPakaian(profil.avatar.pakaian)}
        </div>
        <p className="redup">{bingkai ? `${bingkai.ikon} ${bingkai.nama}` : "Tanpa bingkai"}</p>
      </section>
      <section className="kartu"><h3>Pakaian adat</h3>{daftar("pakaian", konten().pakaian)}</section>
      <section className="kartu"><h3>Bingkai</h3>{daftar("bingkai", konten().bingkai)}</section>
      {pesan && <p className="galat" role="alert">{pesan}</p>}
    </>
  );
}

export default function Avatar() {
  return <LayarGame nama="Avatar" isi={(p, atur) => <Isi profil={p} atur={atur} />} />;
}
