import type { RefObject } from "react";

const TOMBOL = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "/", "−", ",", "(", ")", "²", "√", "x", "="];

/** Papan tombol: angka & simbol disisipkan di posisi kursor; tanpa fokus di isian, di akhir (papan ketik HP tidak ikut terbuka). */
export default function PapanBantu({ isian, nilai, ubah }: { isian: RefObject<HTMLInputElement | null>; nilai: string; ubah(v: string): void }) {
  function sunting(sisip: string | null) {
    const el = isian.current;
    if (el?.disabled) return;
    const fokus = !!el && document.activeElement === el;
    let a = fokus ? el.selectionStart ?? nilai.length : nilai.length;
    const b = fokus ? el.selectionEnd ?? nilai.length : nilai.length;
    if (sisip === null && a === b) a = Math.max(0, a - 1);
    const kini = nilai.slice(0, a) + (sisip ?? "") + nilai.slice(b);
    if (kini.length > 500) return;
    ubah(kini);
    const k = a + (sisip?.length ?? 0);
    if (fokus) requestAnimationFrame(() => el.setSelectionRange(k, k));
  }
  return (
    // mousedown dicegah agar isian tidak kehilangan fokus & kursor
    <div className="papan" onMouseDown={(e) => e.preventDefault()}>
      {TOMBOL.map((t) => <button key={t} type="button" onClick={() => sunting(t === "−" ? "-" : t)}>{t}</button>)}
      <button type="button" aria-label="Hapus" className="hapus" onClick={() => sunting(null)}>◀</button>
    </div>
  );
}
