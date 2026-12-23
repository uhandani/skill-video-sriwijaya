import { useCallback, useEffect, useState } from "react";
import { useApp } from "../konteks";
import type { ProfilGame } from "../data/layanan";
import { GalatDitinggalkan } from "../sinyal";
import { buatUrutan } from "../urutan";

/**
 * Profil game untuk layar lobby/peta. Muat awal = satu percobaan senyap (tanpa lapisan "Menunggu sinyal",
 * agar "Kembali ke beranda" saat putus tidak langsung memunculkan lapisan lagi). Gagal → `galat`; `cobaLagi`
 * memakai layanan berpenjaga sinyal. `atur` dipakai setelah aksi. Dompet kepala ikut diperbarui.
 */
export function useProfil() {
  const { layanan, profilLatar, aturDompet } = useApp();
  const [profil, setProfil] = useState<ProfilGame | null>(null);
  const [galat, setGalat] = useState(false);
  const [urutan] = useState(buatUrutan);

  const muat = useCallback(async (ambil: () => Promise<ProfilGame>) => {
    const tetap = urutan.mulai();
    setGalat(false);
    try {
      const p = await ambil();
      if (tetap()) { setProfil(p); aturDompet(p.dompet); }
    } catch (e) {
      if (tetap() && !(e instanceof GalatDitinggalkan)) setGalat(true);
    }
  }, [urutan, aturDompet]);

  useEffect(() => {
    if (profilLatar) void muat(profilLatar);
    return () => urutan.batal();
  }, [profilLatar, muat, urutan]);

  const atur = useCallback((p: ProfilGame) => { urutan.batal(); setProfil(p); aturDompet(p.dompet); }, [urutan, aturDompet]);
  const cobaLagi = useCallback(() => { if (layanan) void muat(() => layanan.profil()); }, [layanan, muat]);
  return { profil, galat, atur, cobaLagi };
}
