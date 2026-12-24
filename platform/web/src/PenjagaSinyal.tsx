import { useNavigate } from "react-router-dom";
import { useSinyal } from "./konteks";

/**
 * Lapisan penuh "Menunggu sinyal…" selama panggilan server putus; hilang sendiri saat tersambung lagi.
 * Bila terlalu lama, muncul tombol "Coba lagi" & "Kembali ke beranda" (ulang otomatis tetap berjalan).
 */
export default function PenjagaSinyal() {
  const { putus, menyerah, cobaLagi, tinggalkan } = useSinyal();
  const nav = useNavigate();
  if (!putus) return null;
  return (
    <div className="penjaga-sinyal" role="alertdialog" aria-modal="true" aria-live="assertive" aria-label="Menunggu sinyal">
      <div className="kartu">
        <p className="penjaga-ikon" aria-hidden="true">📡</p>
        <h2>Menunggu sinyal…</h2>
        <p className="redup">Sambungan ke server terputus. Jawabanmu belum hilang — kami lanjutkan otomatis begitu sinyal kembali.</p>
        {menyerah && (
          <>
            <p><button className="tombol penuh" type="button" onClick={cobaLagi}>Coba lagi</button></p>
            <p><button className="tombol garis penuh" type="button" onClick={() => { tinggalkan(); nav("/"); }}>Kembali ke beranda</button></p>
          </>
        )}
      </div>
    </div>
  );
}
