import { useEffect, useRef, useState } from "react";
import { useApp } from "../konteks";
import { infoSimpul } from "../konten";
import { alamatMain, namaKeadaan } from "../game/tampil";
import { julukan } from "../game/julukan";
import { gambarKartu, type IsiKartu } from "../game/kartuRapor";
import { bunyi } from "../game/suara";

const BERKAS = "rapor-pendekar-udcation.png";
/** Build pratinjau berjalan dalam bingkai artefak yang memblokir unduhan & menu berbagi. */
const PRATINJAU = import.meta.env.VITE_DEMO_PAKSA === "1";

/** Tombol "Bagikan Kartu" + lembar pratinjau: bagikan (menu HP), unduh PNG, atau tekan lama gambarnya. */
export function BagikanKartu({ teks = "Bagikan Kartu" }: { teks?: string }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <p><button className="tombol penuh" type="button" onClick={() => setBuka(true)}>★ {teks}</button></p>
      {buka && <Lembar tutup={() => setBuka(false)} />}
    </>
  );
}

function Lembar({ tutup }: { tutup(): void }) {
  const { data, layanan, pengguna, demo } = useApp();
  const [png, setPng] = useState<{ url: string; berkas: File } | null>(null);
  const [isi, setIsi] = useState<IsiKartu | null>(null);
  const [galat, setGalat] = useState(false);
  const [pesan, setPesan] = useState("");
  const tombolTutup = useRef<HTMLButtonElement>(null);
  const tutupRef = useRef(tutup);
  tutupRef.current = tutup;

  useEffect(() => {
    tombolTutup.current?.focus();
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") tutupRef.current(); };
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, []);

  useEffect(() => {
    if (!layanan) return;
    let hidup = true, url = "";
    void (async () => {
      const [p, riwayat, status] = await Promise.all([layanan.profil(), data.riwayatSaya(), data.statusSaya()]);
      const d: IsiKartu = {
        nama: pengguna?.nama.trim().split(/\s+/)[0] || "Pendekar", gelar: p.gelar.nama, pakaian: p.avatar.pakaian,
        julukan: julukan(riwayat, (s) => infoSimpul(s)?.targetDetik ?? 30, p.dompet.apiObor),
        xp: p.dompet.xp, api: p.dompet.apiObor, kuasai: Object.values(status).filter((s) => s === "kuasai").length,
        kerajaan: p.kerajaan.map((k) => ({ nama: k.nama, keadaan: namaKeadaan(k) })),
        alamat: alamatMain(demo).replace(/^https?:\/\//, "").replace(/\/.*$/, ""),
      };
      const c = document.createElement("canvas");
      await gambarKartu(c, d);
      const blob = await new Promise<Blob>((ok, gagal) => c.toBlob((b) => (b ? ok(b) : gagal(new Error("png"))), "image/png"));
      if (!hidup) return;
      url = URL.createObjectURL(blob);
      setIsi(d); setPng({ url, berkas: new File([blob], BERKAS, { type: "image/png" }) }); bunyi("sakti");
    })().catch(() => { if (hidup) setGalat(true); });
    return () => { hidup = false; if (url) URL.revokeObjectURL(url); };
  }, [data, layanan, pengguna, demo]);

  const bisaBagi = !PRATINJAU && !!png && typeof navigator.canShare === "function" && navigator.canShare({ files: [png.berkas] });
  async function bagikan() {
    if (!png || !isi) return;
    try {
      await navigator.share({ files: [png.berkas], text: `Julukanku di UDcation: ${isi.julukan}. Kalau kamu? ${alamatMain(demo)}`.trim() });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setPesan("Menu berbagi tidak bisa dibuka. Tekan lama gambarnya untuk menyimpan.");
    }
  }
  return (
    <div className="lembar" role="dialog" aria-modal="true" aria-label="Rapor Pendekar">
      <div className="lembar-isi panel">
        <div className="titah-baris"><h3>Rapor Pendekar</h3><button ref={tombolTutup} className="tombol garis kecil" onClick={tutup}>Tutup</button></div>
        {galat ? <p className="galat" role="alert">Kartu belum bisa dibuat. Coba lagi sebentar lagi.</p>
          : !png || !isi ? <p className="redup" role="status">Menggambar kartu…</p>
          : (
            <>
              <img className="kartu-rapor" data-testid="kartu-rapor" src={png.url} alt={`Rapor Pendekar ${isi.nama}: ${isi.gelar}, julukan ${isi.julukan}`} />
              {bisaBagi && <p><button className="tombol emas penuh" onClick={() => void bagikan()}>Bagikan ke Story / WA</button></p>}
              {!PRATINJAU && <p><a className={`tombol penuh${bisaBagi ? "" : " emas"}`} href={png.url} download={BERKAS}>Unduh PNG</a></p>}
              <p className="redup tengah">{PRATINJAU ? "Tekan lama gambarnya, lalu simpan." : "Atau tekan lama gambarnya, lalu simpan."} Kartu hanya memuat nama depanmu.</p>
              {pesan && <p className="redup" role="status">{pesan}</p>}
            </>
          )}
      </div>
    </div>
  );
}
