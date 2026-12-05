import { usePutus } from "./konteks";

/** Lapisan penuh "Menunggu sinyal…" selama panggilan server putus; hilang sendiri saat tersambung lagi. */
export default function PenjagaSinyal() {
  if (!usePutus()) return null;
  return (
    <div className="penjaga-sinyal" role="alertdialog" aria-modal="true" aria-live="assertive" aria-label="Menunggu sinyal">
      <div className="kartu">
        <p className="penjaga-ikon" aria-hidden="true">📡</p>
        <h2>Menunggu sinyal…</h2>
        <p className="redup">Sambungan ke server terputus. Jawabanmu belum hilang — kami lanjutkan otomatis begitu sinyal kembali.</p>
      </div>
    </div>
  );
}
