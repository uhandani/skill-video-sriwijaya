import { useCallback, useEffect, useState } from "react";
import { buatUrutan } from "../urutan";
import { Link, useParams } from "react-router-dom";
import { persamaanSoal } from "../../../server/latihan";
import { useApp } from "../konteks";
import { infoSimpul } from "../konten";
import { simpulLatihanBerikut } from "../latihan";
import { GalatDitinggalkan, GalatLayanan, jawabSabar } from "../sinyal";
import type { HasilJawab, SoalTampil } from "../data/layanan";
import { Judul, Px } from "../game/Piksel";
import Arena from "../game/Arena";
import IsianJawaban from "./IsianJawaban";
import KartuModul from "./KartuModul";
import HadiahChip from "./HadiahChip";

type Catatan = { benar: boolean };

/** Kunci per simpul: pindah simpul = layar latihan baru. */
export default function LatihanSimpul() {
  const { simpul = "" } = useParams();
  return <Latihan key={simpul} />;
}

const pesanGalat = (e: unknown) =>
  e instanceof GalatLayanan && e.status === 401 ? "Sesi masuk berakhir. Silakan keluar lalu masuk lagi." : "Maaf, ada gangguan. Coba lagi sebentar lagi.";

/** Latihan: soal & penilaian dari server; layar hanya menampilkan teks soal dan umpan. */
function Latihan() {
  const { simpul = "" } = useParams();

  const { data, layanan, contohPola, aturDompet } = useApp();
  const info = infoSimpul(simpul);
  const [riwayat, setRiwayat] = useState<Catatan[] | null>(null);
  const [lihatModul, setLihatModul] = useState(true);
  const [soal, setSoal] = useState<SoalTampil | null>(null);
  const [contoh, setContoh] = useState<string | null>(null);
  const [mulai, setMulai] = useState(Date.now());
  const [jawab, setJawab] = useState("");
  const [langkahMode, setLangkahMode] = useState(false);
  const [langkah, setLangkah] = useState("");
  const [hasil, setHasil] = useState<HasilJawab | null>(null);
  const [tunjuk, setTunjuk] = useState(false);
  const [lancar, setLancar] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");
  const [galat, setGalat] = useState("");
  const [urutan] = useState(buatUrutan);

  useEffect(() => {
    void data.riwayatSaya().then((r) =>
      setRiwayat(r.filter((x) => x.mode !== "diagnostik" && x.simpul === simpul).map((x) => ({ benar: x.status === "benar" }))),
    ).catch(() => setRiwayat([]));
  }, [data, simpul]);

  // Soal lama dikosongkan dulu (tak bisa dijawab ulang selama soal baru dimuat); jawaban terlambat diabaikan.
  const soalBaru = useCallback(async () => {
    if (!layanan || !info) return;
    const tetap = urutan.mulai();
    setSoal(null); setContoh(null); setJawab(""); setLangkah(""); setHasil(null); setTunjuk(false);
    try {
      const s = await layanan.soalBaru(simpul, "latihan");
      const c = contohPola ? await contohPola(s.soalId) : null;
      if (!tetap()) return;
      setSoal(s); setContoh(c); setMulai(Date.now());
    } catch (e) { if (tetap() && !(e instanceof GalatDitinggalkan)) setGalat(pesanGalat(e)); }
  }, [layanan, info, simpul, contohPola, urutan]);

  useEffect(() => { void soalBaru(); return () => urutan.batal(); }, [soalBaru, urutan]);

  if (!info) return <p>Simpul tidak dikenal. <Link to="/">Kembali</Link></p>;
  if (galat) return <main><Judul>{info.nama}</Judul><p className="galat" role="alert">{galat}</p></main>;
  if (!riwayat) return <p className="redup">Memuat…</p>;
  const awalPersamaan = soal && simpul.startsWith("J12") ? persamaanSoal(soal.teks) : null;

  async function periksa(isi: { teks?: string; langkah?: string[] }) {
    if (!layanan || !soal) return;
    setSibuk(true); setPesan("");
    try {
      const h = await jawabSabar(layanan, soal.soalId, isi, Math.round((Date.now() - mulai) / 100) / 10);
      aturDompet(h.dompet);
      setHasil(h);
      if (h.status === "tak-terbaca") return;
      setRiwayat((r) => [...(r ?? []), { benar: h.status === "benar" }]);
      if (h.lancar) { setLancar(true); return; }
      if (h.remedi) setLihatModul(true);
    } catch (e) {
      if (e instanceof GalatLayanan && (e.galat === "kedaluwarsa" || e.galat === "tidak-ada")) {
        setPesan("Soal tadi sudah kedaluwarsa — ini soal baru.");
        await soalBaru();
      } else if (!(e instanceof GalatDitinggalkan)) setGalat(pesanGalat(e));
    } finally { setSibuk(false); }
  }

  if (lancar) {
    const status = { [simpul]: "kuasai" as const };
    return (
      <main>
        <section className="menang">
          <div className="sinar" aria-hidden="true" />
          <h2>Lancar!</h2>
          <Px nama="baju-udeng" className="lompat" tinggi={180} />
          <p>Kamu sudah menguasai <b>{info.nama}</b>. Satu anak tangga terisi.</p>
          {hasil && <HadiahChip hadiah={hasil.hadiah} kepingKerajaan={hasil.kepingKerajaan} />}
        </section>
        <LanjutSimpul jalur={info.jalur} statusTambahan={status} />
      </main>
    );
  }

  const benarSimpul = riwayat.slice(-10).filter((r) => r.benar).length;
  return (
    <main>
      <Judul kecil={`Simpul ${simpul}`}>{info.nama}</Judul>
      <Arena jalur={info.jalur} benar={benarSimpul} target={10} />
      <p className="redup tengah">Benar {benarSimpul}/10 terakhir · target &lt; {info.targetDetik} detik per soal</p>
      {pesan && <p className="redup" role="status">{pesan}</p>}
      {lihatModul ? (
        <KartuModul simpul={simpul}>
          <button className="tombol emas penuh" onClick={() => { setLihatModul(false); setMulai(Date.now()); }}>Mulai soal</button>
        </KartuModul>
      ) : !soal ? (
        <section className="kartu"><p className="redup" data-testid="memuat-soal">Memuat soal…</p></section>
      ) : (
        <section className="papan-soal">
          <div className="kertas">
            <p className="sk">Soal</p>
            <p className="soal" data-testid="soal" data-soal-id={soal.soalId} data-pola-contoh={contoh ?? undefined}>{soal.teks}</p>
          </div>
          {!hasil && !langkahMode && (
            <IsianJawaban nilai={jawab} ubah={setJawab} kirim={() => void periksa({ teks: jawab })} nonaktif={sibuk} />
          )}
          {!hasil && langkahMode && awalPersamaan && (
            <form onSubmit={(e) => {
              e.preventDefault();
              void periksa({ langkah: langkah.split("\n").map((s) => s.trim().replace(/−/g, "-")).filter(Boolean) });
            }}>
              <label htmlFor="langkah" className="redup">Satu langkah per baris, akhiri dengan x = …</label>
              <textarea id="langkah" className="isian" rows={4} maxLength={500} value={langkah} onChange={(e) => setLangkah(e.target.value)} placeholder={"2x = 8\nx = 4"} disabled={sibuk} />
              <p><button className="tombol penuh" disabled={sibuk || !langkah.trim()}>Periksa</button></p>
            </form>
          )}
          {!hasil && awalPersamaan && (
            <p><button className="tombol garis" type="button" onClick={() => setLangkahMode(!langkahMode)}>{langkahMode ? "Jawab langsung" : "Tulis langkah"}</button></p>
          )}
          {hasil && <Umpan hasil={hasil} tunjuk={tunjuk} setTunjuk={setTunjuk} soalBaru={() => void soalBaru()} ulangi={() => setHasil(null)} />}
          <p><button className="tombol garis" type="button" onClick={() => setLihatModul(true)}>Lihat modul</button></p>
        </section>
      )}
    </main>
  );
}

function Umpan({ hasil, tunjuk, setTunjuk, soalBaru, ulangi }: {
  hasil: HasilJawab; tunjuk: boolean; setTunjuk(b: boolean): void; soalBaru(): void; ulangi(): void;
}) {
  if (hasil.status === "benar") return (
    <div className="umpan baik">
      <p className="besar"><b>✔ Benar!</b></p>
      <HadiahChip hadiah={hasil.hadiah} kepingKerajaan={hasil.kepingKerajaan} />
      <button className="tombol hijau penuh" onClick={soalBaru}>Soal berikutnya</button>
    </div>
  );
  if (hasil.status === "tak-terbaca") return (
    <div className="umpan">
      <p>Jawabanmu belum terbaca. Contoh penulisan: <code>3/4</code>, <code>1 1/2</code>, <code>-2</code>, <code>s/v</code>, <code>√(2E/m)</code>.</p>
      <button className="tombol penuh" onClick={ulangi}>Perbaiki jawaban</button>
    </div>
  );
  if (hasil.status === "pola" && hasil.umpan) return (
    <div className="umpan">
      <div className="umpan-kepala"><Px nama="kartini" tinggi={64} /><b>Kenapa salah?</b></div>
      {hasil.jatuhDi !== null && <p className="redup">Langkah ke-{hasil.jatuhDi + 1} meleset.</p>}
      <p data-testid="umpan-sebut">{hasil.umpan.sebut}</p>
      {!tunjuk && <button className="tombol garis" onClick={() => setTunjuk(true)}>Tunjukkan</button>}
      {tunjuk && <p data-testid="umpan-tunjukkan">{hasil.umpan.tunjukkan}</p>}
      <p><button className="tombol emas penuh" onClick={soalBaru}>Coba soal kembar</button></p>
    </div>
  );
  return (
    <div className="umpan">
      {hasil.jatuhDi !== null && <p className="redup">Langkah ke-{hasil.jatuhDi + 1} meleset.</p>}
      <p>Hmm, jawabanmu belum tepat dan belum kami kenali polanya. Gurumu akan melihatnya untuk membantu. Coba cek lagi langkahmu.</p>
      <button className="tombol emas penuh" onClick={soalBaru}>Coba soal lain</button>
    </div>
  );
}

function LanjutSimpul({ jalur, statusTambahan }: { jalur: string; statusTambahan: Record<string, "kuasai"> }) {
  const { data } = useApp();
  const [berikut, setBerikut] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    void data.statusSaya().catch(() => ({})).then((s) => setBerikut(simpulLatihanBerikut(jalur, { ...s, ...statusTambahan })));
  }, [data, jalur, statusTambahan]);
  if (berikut === undefined) return null;
  return berikut
    ? <p><Link className="tombol emas penuh" to={`/latihan/${berikut}`}>Lanjut ke simpul berikut</Link></p>
    : <p><b>Seluruh jalur ini sudah kuasai!</b> <Link to="/">Kembali ke beranda</Link></p>;
}
