import type { HasilJawab } from "../data/layanan";
import { MATERIAL, namaKerajaan, teksBonus } from "../game/tampil";
import { Px } from "../game/Piksel";

/** Chip hadiah setelah jawab benar. `kepingKerajaan` bisa tidak ada pada hasil lama. */
export default function HadiahChip({ hadiah, kepingKerajaan, bonus }: { hadiah: HasilJawab["hadiah"]; kepingKerajaan?: string | null; bonus?: HasilJawab["bonusKerajaan"] }) {
  const chip: { kunci: string; teks: string; gambar?: string }[] = [];
  if (hadiah.xp > 0) chip.push({ kunci: "xp", teks: `+${hadiah.xp} XP` });
  if (hadiah.bintang > 0) chip.push({ kunci: "bintang", teks: `★ +${hadiah.bintang} bintang` });
  for (const m of MATERIAL) {
    const n = hadiah.material?.[m.id] ?? 0;
    if (n > 0) chip.push({ kunci: m.id, teks: `+${n} ${m.nama}`, gambar: m.id });
  }
  if (kepingKerajaan) chip.push({ kunci: "keping", teks: `+1 kepingan misteri ${namaKerajaan(kepingKerajaan)}`, gambar: "yupa" });
  if (!chip.length) return null;
  return (<>
    <p className="chip-hadiah" aria-label="Hadiah">
      {chip.map((c) => <span key={c.kunci} className={`chip ${c.kunci}`} data-testid="hadiah-chip">{c.gambar && <Px nama={c.gambar} tinggi={24} />}{c.teks}</span>)}
    </p>
    {bonus && <p className="sk hijau bonus-kerajaan">Termasuk dari Kerajaanku: {teksBonus(bonus)}</p>}
  </>);
}

/** Hadiah titah/event sebaris: "+50 XP +15 [gambar]". */
export function HadiahBaris({ hadiah }: { hadiah: { xp?: number; material?: Partial<Record<(typeof MATERIAL)[number]["id"], number>> } }) {
  return (
    <span className="hadiah-baris">
      {!!hadiah.xp && <b>+{hadiah.xp} XP</b>}
      {MATERIAL.filter((m) => hadiah.material?.[m.id]).map((m) => <b key={m.id}>+{hadiah.material![m.id]}<Px nama={m.id} tinggi={22} alt={m.nama} /></b>)}
    </span>
  );
}
