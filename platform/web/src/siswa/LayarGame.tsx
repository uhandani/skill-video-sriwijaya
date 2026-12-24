import type { ReactNode } from "react";
import type { ProfilGame } from "../data/layanan";
import { useProfil } from "../game/useProfil";
import { Judul } from "../game/Piksel";

/** Judul layar (dengan tombol kembali) ditulis tiap layar lewat <Judul>. Kerangka layar game: muat profil (satu percobaan senyap + "Coba lagi"), lalu isi layar. */
export default function LayarGame({ nama, isi }: {
  nama: string;
  isi: (p: ProfilGame, atur: (p: ProfilGame) => void) => ReactNode;
}) {
  const { profil, galat, atur, cobaLagi } = useProfil();
  if (galat && !profil) return (
    <main>
      <Judul>{nama}</Judul>
      <p className="redup" role="status">{nama} belum bisa dimuat (sinyal lemah?).</p>
      <p><button className="tombol garis" onClick={cobaLagi}>Coba lagi</button></p>
    </main>
  );
  if (!profil) return <p className="redup">Memuat {nama.toLowerCase()}…</p>;
  return <main>{isi(profil, atur)}</main>;
}
