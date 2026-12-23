import type { Dompet } from "../data/layanan";
import { MATERIAL } from "./tampil";
import { Px } from "./Piksel";

/** Lima material milik siswa. */
export default function Material({ dompet }: { dompet: Dompet }) {
  return (
    <ul className="sumber-daya" aria-label="Material">
      {MATERIAL.map((m) => <li key={m.id} title={m.nama} className="panel"><Px nama={m.id} tinggi={26} alt={m.nama} /> {dompet[m.id]}</li>)}
    </ul>
  );
}
