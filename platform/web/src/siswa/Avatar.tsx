import type { ProfilGame } from "../data/layanan";
import { konten, type Pakaian } from "../../../server/kontenGame";
import { ikonPakaian, teksSyarat } from "../game/tampil";
import { useAksi } from "../game/useAksi";
import { gambarPakaian, pakaianDigambar } from "../game/gambar";
import { Judul, Px } from "../game/Piksel";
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
          <li key={x.id} className={`pakaian${terbuka ? "" : " terkunci"}${dipakai ? " dipakai" : ""}`} data-testid={jenis} data-id={x.id}>
            <div className="pakaian-gambar">
              {jenis === "pakaian" ? <Px nama={gambarPakaian(x.id)} /> : <span className={`contoh-bingkai ${x.id}`} />}
              {jenis === "pakaian" && !pakaianDigambar(x.id) && <span className="ikon-cadangan" aria-hidden="true">{x.ikon}</span>}
            </div>
            <b>{x.nama}</b>
            <small className="redup">{x.daerah}</small>
            {dipakai ? <span className="selesai-cap">✓ Dipakai</span>
              : terbuka ? <button className="tombol emas kecil" disabled={berjalan !== null}
                onClick={() => void jalankan(x.id, { jenis: "pakai", [jenis]: x.id }, x.syarat)}>{berjalan === x.id ? "Memakai…" : "Pakai"}</button>
              : <span className="syarat">Terkunci{syarat && `: ${syarat}`}</span>}
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <Judul>Avatar</Judul>
      <section className="panggung-avatar">
        <div className={`avatar-besar ${bingkai?.id ?? ""}`} data-testid="avatar-besar" data-pakaian={profil.avatar.pakaian ?? ""} aria-label="Avatar sekarang">
          <Px nama={gambarPakaian(profil.avatar.pakaian)} className="lompat" />
          {profil.avatar.pakaian && !pakaianDigambar(profil.avatar.pakaian) && <span className="ikon-cadangan" aria-hidden="true">{ikonPakaian(profil.avatar.pakaian)}</span>}
        </div>
        <p className="papan-nama">{profil.gelar.nama} · {bingkai ? bingkai.nama : "Tanpa bingkai"}</p>
      </section>
      <section><h3>Pakaian adat</h3>{daftar("pakaian", konten().pakaian)}</section>
      <section><h3>Bingkai</h3>{daftar("bingkai", konten().bingkai)}</section>
      {pesan && <p className="galat" role="alert">{pesan}</p>}
    </>
  );
}

export default function Avatar() {
  return <LayarGame nama="Avatar" isi={(p, atur) => <Isi profil={p} atur={atur} />} />;
}
