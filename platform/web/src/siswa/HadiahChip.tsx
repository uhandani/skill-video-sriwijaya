import type { HasilJawab } from "../data/layanan";
import { MATERIAL, namaKerajaan } from "../game/tampil";

/** Chip hadiah setelah jawab benar. `kepingKerajaan` bisa tidak ada pada hasil lama. */
export default function HadiahChip({ hadiah, kepingKerajaan }: { hadiah: HasilJawab["hadiah"]; kepingKerajaan?: string | null }) {
  const chip: { kunci: string; teks: string; kelas?: string }[] = [];
  if (hadiah.xp > 0) chip.push({ kunci: "xp", teks: `⭐ +${hadiah.xp} XP` });
  if (hadiah.bintang > 0) chip.push({ kunci: "bintang", teks: `🌟 +${hadiah.bintang} bintang` });
  for (const m of MATERIAL) {
    const n = hadiah.material?.[m.id] ?? 0;
    if (n > 0) chip.push({ kunci: m.id, teks: `${m.ikon} +${n} ${m.nama}` });
  }
  if (kepingKerajaan) chip.push({ kunci: "keping", teks: `🧩 +1 kepingan misteri ${namaKerajaan(kepingKerajaan)}`, kelas: "keping" });
  if (!chip.length) return null;
  return (
    <p className="chip-hadiah" aria-label="Hadiah">
      {chip.map((c) => <span key={c.kunci} className={`chip ${c.kelas ?? ""}`} data-testid="hadiah-chip">{c.teks}</span>)}
    </p>
  );
}
