import { konten, type Tokoh as T } from "../../../server/kontenGame";
import { adaGambar, gambarTokoh } from "../game/gambar";
import { Judul, Px } from "../game/Piksel";
import { syaratTokoh, teksSyarat } from "../game/tampil";
import LayarGame from "./LayarGame";

const NAMA_TINGKAT: Record<T["tingkat"], string> = { perunggu: "Perunggu", perak: "Perak", emas: "Emas", legenda: "Legenda" };

/** Koleksi tokoh: kartu per tokoh, warna bingkai menurut tingkat; terbuka menampilkan fakta & sumber. */
export default function Tokoh() {
  return (
    <LayarGame nama="Kartu Tokoh" isi={(profil) => {
      const terbuka = (id: string) => !!profil.tokoh.find((x) => x.id === id)?.terbuka;
      const daftar = [...konten().tokoh].sort((a, b) => Number(terbuka(b.id)) - Number(terbuka(a.id)));
      return (
        <>
          <Judul kanan={<span className="sk">{daftar.filter((t) => terbuka(t.id)).length} / {daftar.length}</span>}>Kartu Tokoh</Judul>
          <p className="redup">Kuasai kerajaan untuk membuka tokoh penjaganya. Gambar tokoh adalah kartun rekaan, bukan potret asli.</p>
          <div className="kartu-tokoh-daftar">
            {daftar.map((t) => {
              const buka = terbuka(t.id);
              return (
                <article key={t.id} className={`kartu-tokoh tingkat-${t.tingkat}${buka ? " terbuka" : " terkunci"}`} data-testid="tokoh" data-id={t.id}>
                  <div className="tokoh-potret">
                    <Px nama={gambarTokoh(t.id)} className={adaGambar(t.id) ? "" : "mahkota"} />
                    <span className="cap-tingkat">{NAMA_TINGKAT[t.tingkat]}</span>
                  </div>
                  <h3>{t.nama}</h3>
                  {buka ? (
                    <>
                      <p className="tokoh-fakta">{t.konon && <span className="cap-konon">konon</span>} {t.fakta}</p>
                      <p className="sumber">Sumber: {t.sumber}</p>
                    </>
                  ) : <p className="syarat">{teksSyarat(syaratTokoh(t)) ?? "Terkunci"}</p>}
                </article>
              );
            })}
          </div>
        </>
      );
    }} />
  );
}
