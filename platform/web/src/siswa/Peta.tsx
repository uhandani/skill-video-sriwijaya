import { Link } from "react-router-dom";
import { PETA } from "../konten";
import { adaSoal } from "../game/tampil";
import { useProfil } from "../game/useProfil";
import type { ProfilGame } from "../data/layanan";

type K = ProfilGame["kerajaan"][number];
const keadaan = (k: K) =>
  k.dikuasai ? { ikon: "👑", teks: "Dikuasai", kelas: "dikuasai" }
  : k.menyala ? { ikon: "🔥", teks: "Menyala", kelas: "menyala" }
  : { ikon: "🌑", teks: "Padam", kelas: "padam" };
const namaJalur = (j: string) => PETA.jalur.find((x) => x.id === j)?.nama ?? j;

/** Peta Babak 1: kerajaan urut isi JSON; menyala/dikuasai dihitung server dari status simpul. */
export default function Peta() {
  const { profil, galat, cobaLagi } = useProfil();
  if (galat && !profil) return (
    <main>
      <p className="redup" role="status">Peta belum bisa dimuat (sinyal lemah?).</p>
      <p><button className="tombol garis" onClick={cobaLagi}>Coba lagi</button></p>
      <p><Link to="/">← Beranda</Link></p>
    </main>
  );
  if (!profil) return <p className="redup">Memuat peta…</p>;
  return (
    <main>
      <h2>🗺️ Peta Babak 1</h2>
      <p className="redup">Kuasai simpul di jalur sebuah kerajaan untuk menyalakannya. Separuh simpul kuasai = menyala, semua = dikuasai.</p>
      {profil.kerajaan.map((k) => {
        const s = keadaan(k);
        const segera = !k.jalur.some(adaSoal);
        return (
          <section key={k.id} className={`kartu kerajaan ${s.kelas}${segera ? " segera" : ""}`} data-testid="kerajaan" data-id={k.id}>
            <h3><span aria-hidden="true">{s.ikon}</span> <span data-testid="nama-kerajaan">{k.nama}</span><span className="cap-keadaan">{s.teks}</span></h3>
            <p className="redup">{k.simpulKuasai}/{k.simpulTotal} simpul kuasai</p>
            {segera && <p><b>Segera hadir</b> — soal kerajaan ini sedang disiapkan.</p>}
            <ul className="daftar-jalur">
              {k.jalur.map((j) => (
                <li key={j}>
                  {adaSoal(j)
                    ? <Link className="tombol garis" to={`/tes/${j}`}>{j} · {namaJalur(j)}</Link>
                    : <span className="redup">{j} · {namaJalur(j)} (segera)</span>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <p><Link to="/" className="redup">← Beranda</Link></p>
    </main>
  );
}
