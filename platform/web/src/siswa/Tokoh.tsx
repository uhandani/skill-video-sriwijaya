import { konten, type Tokoh as T } from "../../../server/kontenGame";
import { syaratTokoh, teksSyarat } from "../game/tampil";
import LayarGame from "./LayarGame";

const IKON: Record<string, string> = { raja: "👑", ratu: "👸", patih: "⚔️", pendidikan: "📚", ilmuwan: "🔭", pahlawan: "🎖️" };
const NAMA_TINGKAT: Record<T["tingkat"], string> = { perunggu: "Perunggu", perak: "Perak", emas: "Emas", legenda: "Legenda" };

/** Koleksi tokoh: kartu per tokoh, warna bingkai menurut tingkat; terbuka menampilkan fakta & sumber. */
export default function Tokoh() {
  return (
    <LayarGame nama="Tokoh" isi={(profil) => {
      const n = profil.tokoh.filter((t) => t.terbuka).length;
      return (
        <>
          <h2>🎴 Koleksi Tokoh</h2>
          <p className="redup">{n}/{konten().tokoh.length} kartu terbuka. Kuasai kerajaan untuk membuka tokoh penjaganya.</p>
          <div className="kartu-tokoh-daftar">
            {konten().tokoh.map((t) => {
              const terbuka = !!profil.tokoh.find((x) => x.id === t.id)?.terbuka;
              const syarat = teksSyarat(syaratTokoh(t));
              return (
                <article key={t.id} className={`kartu kartu-tokoh tingkat-${t.tingkat}${terbuka ? "" : " terkunci"}`} data-testid="tokoh" data-id={t.id}>
                  <div className="tokoh-kepala">
                    <b className="tokoh-ikon" aria-hidden="true">{terbuka ? IKON[t.kategori] ?? "🧑" : "❔"}</b>
                    <div>
                      <h3>{t.nama}</h3>
                      <span className="cap-tingkat">{NAMA_TINGKAT[t.tingkat]}</span>
                    </div>
                  </div>
                  {terbuka ? (
                    <>
                      <p>{t.konon && <span className="cap-konon">konon</span>} {t.fakta}</p>
                      <p className="sumber">Sumber: {t.sumber}</p>
                    </>
                  ) : <p className="syarat">🔒 {syarat ?? "Terkunci"}</p>}
                </article>
              );
            })}
          </div>
        </>
      );
    }} />
  );
}
