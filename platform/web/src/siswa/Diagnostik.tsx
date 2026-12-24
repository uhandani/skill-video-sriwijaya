import { useCallback, useEffect, useState } from "react";
import { buatUrutan } from "../urutan";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../konteks";
import { JALUR_UJI, NAMA_JALUR } from "../konten";
import { GalatDitinggalkan, GalatLayanan, jawabSabar } from "../sinyal";
import type { SoalTampil } from "../data/layanan";
import { Judul, Px } from "../game/Piksel";
import { SoalTeks } from "../rumus/Rumus";
import { keLinear } from "../rumus/urai";
import IsianJawaban from "./IsianJawaban";

const pesanGalat = (e: unknown) =>
  e instanceof GalatLayanan && e.status === 401 ? "Sesi masuk berakhir. Silakan keluar lalu masuk lagi." : "Maaf, ada gangguan. Coba lagi sebentar lagi.";

/** Tes Pondasi: sesi, soal, dan penilaian di server; layar hanya menampilkan teks soal. */
export default function Diagnostik() {
  const { jalur = "" } = useParams();
  const nav = useNavigate();
  const { layanan, aturDompet } = useApp();
  const [soal, setSoal] = useState<(SoalTampil & { nomor: number }) | null>(null);
  const [mulai, setMulai] = useState(Date.now());
  const [jawab, setJawab] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");
  const [galat, setGalat] = useState("");
  const [urutan] = useState(buatUrutan);

  const muatSoal = useCallback(async () => {
    if (!layanan) return;
    const tetap = urutan.mulai();
    try {
      const s = await layanan.diagnostikMulai(jalur);
      if (!tetap()) return;
      setSoal(s); setMulai(Date.now()); setJawab("");
    } catch (e) { if (tetap() && !(e instanceof GalatDitinggalkan)) setGalat(pesanGalat(e)); }
  }, [layanan, jalur, urutan]);

  useEffect(() => {
    if (!(JALUR_UJI as readonly string[]).includes(jalur)) { nav("/"); return; }
    void muatSoal();
    return () => urutan.batal();
  }, [jalur, nav, muatSoal, urutan]);

  if (galat) return <main><p className="galat" role="alert">{galat}</p></main>;
  if (!soal) return <p className="redup">Menyiapkan tes…</p>;

  async function periksa() {
    if (!soal || !layanan) return;
    setSibuk(true); setPesan("");
    try {
      const h = await jawabSabar(layanan, soal.soalId, { teks: keLinear(jawab) }, Math.round((Date.now() - mulai) / 100) / 10);
      aturDompet(h.dompet);
      if (h.berikut) {
        setSoal({ ...h.berikut, nomor: soal.nomor + 1 });
        setMulai(Date.now()); setJawab("");
      } else {
        nav(`/hasil/${jalur}`, { state: h.ringkasan });
        return;
      }
    } catch (e) {
      if (e instanceof GalatLayanan && (e.galat === "kedaluwarsa" || e.galat === "tidak-ada")) {
        setPesan("Soal tadi sudah kedaluwarsa — ini soal berikutnya.");
        await muatSoal();
      } else if (!(e instanceof GalatDitinggalkan)) setGalat(pesanGalat(e));
    }
    setSibuk(false);
  }

  return (
    <main className="tarung">
      <Judul kecil="Tes Pondasi">Tes {NAMA_JALUR[jalur]}</Judul>
      <div className="tangga">
        <i /><i /><i /><i className="bolong" />
        <Px nama="ki-hajar" className="lompat" />
        <p className="balon">Kerjakan sebisamu. Tidak apa-apa salah — kita cari anak tangga yang perlu diisi ulang.</p>
      </div>
      {pesan && <p className="redup" role="status">{pesan}</p>}
      <section className="papan-soal">
        <div className="kertas">
          <p className="sk">Soal {soal.nomor}</p>
          <p className="soal" data-testid="soal"><SoalTeks teks={soal.teks} /></p>
        </div>
        <IsianJawaban soal={soal.teks} nilai={jawab} ubah={setJawab} kirim={() => void periksa()} nonaktif={sibuk} />
      </section>
    </main>
  );
}
