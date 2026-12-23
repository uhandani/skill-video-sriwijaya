import { useCallback, useRef, useState } from "react";
import { useApp } from "../konteks";
import type { Aksi, ProfilGame } from "../data/layanan";
import { GalatDitinggalkan, GalatLayanan } from "../sinyal";
import type { Syarat } from "../../../server/kontenGame";
import { pesanGalat } from "./tampil";

// Galat yang berarti profil di layar sudah usang (mis. diubah dari HP lain): muat ulang profil.
const USANG = new Set(["sudah", "sudah-dibangun", "petak-terisi", "level-maks", "belum-dibangun"]);

/**
 * Jalankan aksi game lewat layanan berpenjaga sinyal. Penjaga ref sinkron menahan ketuk ganda sebelum tombol
 * sempat nonaktif; `berjalan` = kunci aksi yang sedang dikirim (untuk menonaktifkan tombol). Galat → pesan ramah.
 */
export function useAksi(atur: (p: ProfilGame) => void) {
  const { layanan } = useApp();
  const kunci = useRef(false);
  const [berjalan, setBerjalan] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");

  const jalankan = useCallback(async (id: string, a: Aksi, syarat?: Syarat): Promise<boolean> => {
    if (!layanan || kunci.current) return false;
    kunci.current = true; setBerjalan(id); setPesan("");
    try {
      atur(await layanan.aksi(a));
      return true;
    } catch (e) {
      if (e instanceof GalatDitinggalkan) return false;
      if (e instanceof GalatLayanan) {
        setPesan(pesanGalat(e.galat, syarat));
        if (USANG.has(e.galat)) { const p = await layanan.profil().catch(() => null); if (p) atur(p); }
      } else setPesan(pesanGalat(""));
      return false;
    } finally { kunci.current = false; setBerjalan(null); }
  }, [layanan, atur]);

  return { jalankan, berjalan, pesan, hapusPesan: useCallback(() => setPesan(""), []) };
}
