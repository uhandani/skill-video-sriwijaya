// Manfaat bangunan Kerajaanku untuk tiap jawaban benar. Murni: aman untuk browser & Deno.
import { materialJalur, tambahHadiah, type Hadiah } from "./hadiah";
import { konten, type Manfaat } from "./kontenGame";

const nol = (): Hadiah => ({ xp: 0, bintang: 0, material: {} });

/** Total bonus semua bangunan milik siswa pada satu jawaban benar; nol bila tidak ada. */
export function bonusBangunan(milik: { id: string; level: number }[], i: { jalur: string; belajarDariSalah: boolean }): Hadiah {
  return milik.reduce((jumlah, b) => {
    const m: Manfaat | undefined = konten().bangunan.find((x) => x.id === b.id)?.manfaat;
    if (!m) return jumlah;
    const material: Hadiah["material"] = Object.fromEntries(Object.entries(m.material ?? {}).map(([k, n]) => [k, n * b.level]));
    let h: Hadiah = { xp: ((m.xp ?? 0) + (i.belajarDariSalah ? m.xpBelajarDariSalah ?? 0 : 0)) * b.level, bintang: 0, material };
    if (m.materialJalur) h = tambahHadiah(h, { xp: 0, bintang: 0, material: { [materialJalur(i.jalur)]: m.materialJalur * b.level } });
    return tambahHadiah(jumlah, h);
  }, nol());
}

export const hadiahKosong = (h: Hadiah): boolean => h.xp === 0 && h.bintang === 0 && !Object.values(h.material).some(Boolean);
