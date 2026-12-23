import { konten } from "../../../server/kontenGame";
import { gambarPeninggalan } from "../game/gambar";
import { Blok, Judul, Px } from "../game/Piksel";
import LayarGame from "./LayarGame";

/** Misteri & Museum: kepingan peninggalan per kerajaan (dari jawaban benar soal sulit); yang utuh membuka "Tahukah kamu?". */
export default function Museum() {
  return (
    <LayarGame nama="Museum" isi={(profil) => {
      const utuh = profil.peninggalan.filter((p) => p.utuh).length;
      return (
        <div className="museum">
          <Judul kecil="Misteri Nusantara" kanan={<span className="sk" data-testid="ensiklopedia">{utuh}/{profil.peninggalan.length} utuh</span>}>Museum</Judul>
          <div className="sapa rapat">
            <Px nama="malahayati" tinggi={96} />
            <p className="balon">Jawab benar soal sulit (tingkat 4 ke atas) untuk mengumpulkan kepingan misteri kerajaan pemilik jalurnya.</p>
          </div>
          {konten().kerajaan.map((k) => (
            <section key={k.id} className="rak">
              <h3>{k.nama}</h3>
              <div className="rak-isi">
                {profil.peninggalan.filter((p) => p.kerajaan === k.id).map((p) => (
                  <div key={p.id} className={`peninggalan${p.utuh ? " utuh" : ""}`} data-testid="peninggalan" data-id={p.id}>
                    <div className="kaca"><Px nama={p.utuh ? gambarPeninggalan(p.id) : "yupa"} />{!p.utuh && <span aria-hidden="true">?</span>}</div>
                    <b>{p.utuh ? p.nama : "Peninggalan misteri"}</b>
                    <div role="progressbar" aria-valuenow={p.keping} aria-valuemax={p.perlu} aria-label={`Kepingan ${p.utuh ? p.nama : "peninggalan misteri"}`}><Blok n={p.keping} total={p.perlu} /></div>
                    <span className="sk redup" data-testid="keping">{p.keping}/{p.perlu}</span>
                    {p.utuh && (
                      <div className="tahukah">
                        <b>Tahukah kamu?</b>
                        <p>{p.konon && <span className="cap-konon">konon</span>} {p.fakta}</p>
                        <p className="sumber">Sumber: {p.sumber}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      );
    }} />
  );
}
