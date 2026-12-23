import { useProfil } from "./useProfil";
import { gambarPakaian, penantang } from "./gambar";
import { Px } from "./Piksel";
import { useApp } from "../konteks";

/** Panggung latihan: avatar siswa berhadapan dengan tokoh jalur. `benar` dari `target` jawaban terakhir. */
export default function Arena({ jalur, benar, target }: { jalur: string; benar: number; target: number }) {
  const { pengguna } = useApp();
  const { profil } = useProfil();
  const lawan = penantang(jalur);
  const maju = Math.round((Math.min(benar, target) / target) * 100);
  return (
    <div className="arena" aria-hidden="true">
      <Px nama="candi" className="arena-latar" />
      <div className="arena-info kiri"><b>{pengguna?.nama.split(" ")[0]}</b><div className="nyawa"><span style={{ width: `${maju}%` }} /></div></div>
      <div className="arena-info kanan"><b>{lawan.nama}</b><div className="nyawa lawan"><span style={{ width: `${100 - maju}%` }} /></div></div>
      <Px nama={gambarPakaian(profil?.avatar.pakaian ?? null)} className="arena-aku" />
      <span className="arena-vs">VS</span>
      <Px nama={lawan.gambar} className="arena-lawan" />
    </div>
  );
}
