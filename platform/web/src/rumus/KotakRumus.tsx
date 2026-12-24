import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { rapikan, sunting, type Kunci } from "./editor";
import Rumus, { Kursor } from "./Rumus";

/** Keadaan penyunting: teks milik induk, kursor milik kotak. */
export function usePenyunting(nilai: string, ubah: (v: string) => void, nonaktif = false) {
  const [k, setK] = useState(nilai.length);
  const kursor = Math.min(k, nilai.length);
  return {
    kursor, setKursor: setK,
    tekan(kunci: Kunci) {
      if (nonaktif) return;
      const h = sunting({ s: nilai, k: kursor }, kunci);
      setK(h.k);
      if (h.s !== nilai) ubah(h.s);
    },
  };
}
export type Penyunting = ReturnType<typeof usePenyunting>;

/** Indeks teks di titik yang diketuk (tiap potongan membawa data-i). */
function indeksKetuk(e: PointerEvent, akhir: number): number {
  const el = (e.target as Element).closest<HTMLElement>("[data-i]");
  if (!el) return akhir;
  const kotak = el.getBoundingClientRect(), n = el.textContent?.length ?? 0;
  return Number(el.dataset.i) + (kotak.width ? Math.round(((e.clientX - kotak.left) / kotak.width) * n) : 0);
}

/**
 * Kotak jawaban ala Equation: yang tampil rumus bertingkat; <input> asli tak terlihat menerima papan ketik fisik.
 * inputMode="none": papan ketik HP tidak menutupi layar karena semua tombol ada di PapanBantu.
 */
export default function KotakRumus({ id, nilai, ubah, sunting: p, nonaktif, contoh, enter }: {
  id: string; nilai: string; ubah(v: string): void; sunting: Penyunting; nonaktif?: boolean; contoh: string; /** tombol Enter; tanpa ini Enter mengirim formulir */ enter?(): void;
}) {
  const ref = useRef<HTMLInputElement>(null), tampil = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && document.activeElement === el && (el.selectionStart !== p.kursor || el.selectionEnd !== p.kursor)) el.setSelectionRange(p.kursor, p.kursor);
    // Rumus panjang: jaga kursor tetap terlihat.
    const t = tampil.current, c = t?.querySelector<HTMLElement>(".kursor");
    if (!t || !c) return;
    const a = c.getBoundingClientRect(), b = t.getBoundingClientRect();
    if (a.right > b.right - 8) t.scrollLeft += a.right - b.right + 24; else if (a.left < b.left + 4) t.scrollLeft -= b.left - a.left + 24;
  }, [nilai, p.kursor]);

  function ketuk(e: PointerEvent) {
    e.preventDefault();
    if (nonaktif) return;
    p.setKursor(indeksKetuk(e, nilai.length));
    ref.current?.focus({ preventScroll: true });
  }
  function tombol(e: KeyboardEvent<HTMLInputElement>) {
    const el = e.currentTarget;
    if (e.key === "[" || e.key === "]") return e.preventDefault(); // tanda kotak hanya dari tombol bentuk
    if (e.key === "Enter" && enter) { e.preventDefault(); return enter(); }
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || el.selectionStart !== el.selectionEnd) return;
    const kunci = ({ ArrowLeft: "kiri", ArrowRight: "kanan", Backspace: "hapus", Delete: "hapusDepan" } as const)[e.key as "Backspace"];
    if (kunci) { e.preventDefault(); p.tekan(kunci); }
  }
  return (
    <div className={`isian isian-rumus${nonaktif ? " nonaktif" : ""}`} onPointerDown={ketuk}>
      <input id={id} ref={ref} value={nilai} disabled={nonaktif} maxLength={500} inputMode="none" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
        onChange={(e) => { const v = rapikan(e.target.value); ubah(v); p.setKursor(Math.min(v.length, e.target.selectionStart ?? v.length)); }}
        onSelect={(e) => { const x = e.currentTarget; if (x.selectionStart === x.selectionEnd && x.selectionStart !== null) p.setKursor(x.selectionStart); }}
        onPaste={(e) => { e.preventDefault(); p.tekan({ ketik: e.clipboardData.getData("text").replace(/[[\]\n]/g, "").trim() }); }}
        onKeyDown={tombol} />
      <div className="isian-tampil" ref={tampil} aria-hidden="true" data-testid={`${id}-tampil`}>
        {nilai ? <Rumus teks={nilai} jawaban kursor={nonaktif ? undefined : p.kursor} /> : <>{!nonaktif && <Kursor />}<span className="contoh">{contoh}</span></>}
      </div>
    </div>
  );
}
