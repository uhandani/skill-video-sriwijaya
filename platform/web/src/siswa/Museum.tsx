import { konten } from "../../../server/kontenGame";
import LayarGame from "./LayarGame";

/** Misteri & Museum: kepingan peninggalan per kerajaan (dari jawaban benar soal sulit); yang utuh membuka "Tahukah kamu?". */
export default function Museum() {
  return (
    <LayarGame nama="Museum" isi={(profil) => {
      const utuh = profil.peninggalan.filter((p) => p.utuh).length;
      return (
        <>
          <h2>🏛️ Museum Nusantara</h2>
          <p className="redup">Jawab benar soal sulit (tingkat 4 ke atas) untuk mengumpulkan kepingan misteri kerajaan pemilik jalurnya.</p>
          <p className="kartu ensiklopedia" data-testid="ensiklopedia">📖 Ensiklopedia <b>{utuh}/{profil.peninggalan.length}</b> peninggalan utuh</p>
          {konten().kerajaan.map((k) => (
            <section key={k.id} className="kartu">
              <h3>{k.nama}</h3>
              {profil.peninggalan.filter((p) => p.kerajaan === k.id).map((p) => (
                <div key={p.id} className={`peninggalan${p.utuh ? " utuh" : ""}`} data-testid="peninggalan" data-id={p.id}>
                  <div className="pilihan-baris">
                    <span><b aria-hidden="true">{p.utuh ? "🏺" : "🧩"}</b> {p.utuh ? p.nama : "Peninggalan misteri"}</span>
                    <span className="redup" data-testid="keping">{p.keping}/{p.perlu}</span>
                  </div>
                  <div className="bilah" role="progressbar" aria-valuenow={p.keping} aria-valuemax={p.perlu} aria-label={`Kepingan ${p.utuh ? p.nama : "peninggalan misteri"}`}>
                    <span style={{ width: `${Math.round((p.keping / p.perlu) * 100)}%` }} />
                  </div>
                  {p.utuh && (
                    <div className="tahukah">
                      <b>💡 Tahukah kamu?</b>
                      <p>{p.konon && <span className="cap-konon">konon</span>} {p.fakta}</p>
                      <p className="sumber">Sumber: {p.sumber}</p>
                    </div>
                  )}
                </div>
              ))}
            </section>
          ))}
        </>
      );
    }} />
  );
}
