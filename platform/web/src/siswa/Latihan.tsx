import { useCallback, useEffect, useState } from "react";
import { buatUrutan } from "../urutan";
import { Link, useLocation, useParams } from "react-router-dom";
import { persamaanSoal } from "../../../server/latihan";
import { useApp } from "../konteks";
import { infoSimpul } from "../konten";
import { simpulLatihanBerikut } from "../latihan";
import { GalatDitinggalkan, GalatLayanan, jawabSabar } from "../sinyal";
import type { HasilJawab, SoalTampil } from "../data/layanan";
import { penantang } from "../game/gambar";
import { Judul, Px } from "../game/Piksel";
import Arena from "../game/Arena";
import Percikan from "../game/Percikan";
import { bunyi } from "../game/suara";
import { batasKritis, serang, tarungBaru, type Tarung } from "../game/tarung";
import { BagikanKartu } from "./KartuRapor";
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
  // Tarung pertama dari lobby langsung ke soal (tanpa kartu modul dulu).
  const langsung = (useLocation().state as { langsung?: boolean } | null)?.langsung === true;
  const [lihatModul, setLihatModul] = useState(!langsung);
  const [tarung, setTarung] = useState<Tarung>(tarungBaru);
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
      window.scrollTo(0, 0); // arena & soal terlihat lagi setelah membaca umpan
    } catch (e) { if (tetap() && !(e instanceof GalatDitinggalkan)) setGalat(pesanGalat(e)); }
  }, [layanan, info, simpul, contohPola, urutan]);

  useEffect(() => { void soalBaru(); return () => urutan.batal(); }, [soalBaru, urutan]);

  if (!info) return <p>Simpul tidak dikenal. <Link to="/">Kembali</Link></p>;
  if (galat) return <main><Judul>{info.nama}</Judul><p className="galat" role="alert">{galat}</p></main>;
  if (!riwayat) return <p className="redup">Memuat…</p>;
  const awalPersamaan = soal && simpul.startsWith("J12") ? persamaanSoal(soal.teks) : null;

  async function periksa(isi: { teks?: string; langkah?: string[] }) {
    if (!layanan || !soal || !info) return;
    setSibuk(true); setPesan("");
    try {
      const detik = Math.round((Date.now() - mulai) / 100) / 10;
      const h = await jawabSabar(layanan, soal.soalId, isi, detik);
      aturDompet(h.dompet);
      setHasil(h);
      if (h.status === "tak-terbaca") return;
      setTarung((t) => serang(t, h, detik, info.targetDetik));
      setRiwayat((r) => [...(r ?? []), { benar: h.status === "benar" }]);
      if (h.lancar) { setLancar(true); bunyi("menang"); return; }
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
          <Percikan picu={1} y={0.35} jumlah={90} warna={["#f2b93b", "#ffe08a", "#3fbf77", "#e0566a", "#fff3d6"]} />
          <h2>Lancar!</h2>
          <Px nama="baju-udeng" className="lompat" tinggi={180} />
          <p>Kamu sudah menguasai <b>{info.nama}</b>. Satu anak tangga terisi.</p>
          {hasil && <HadiahChip hadiah={hasil.hadiah} kepingKerajaan={hasil.kepingKerajaan} />}
        </section>
        <LanjutSimpul jalur={info.jalur} statusTambahan={status} />
        <BagikanKartu />
      </main>
    );
  }

  const benarSimpul = riwayat.slice(-10).filter((r) => r.benar).length;
  return (
    <main className="tarung">
      <Judul kecil={`Simpul ${simpul}`}>{info.nama}</Judul>
      <Arena jalur={info.jalur} tarung={tarung} musikNyala={!lihatModul} />
      <p className="redup tengah arena-ket">Kuasai: benar <b>{benarSimpul}/10</b> · di bawah {batasKritis(info.targetDetik)} detik = <b>KRITIS</b></p>
      {pesan && <p className="redup" role="status">{pesan}</p>}
      {lihatModul ? (
        <KartuModul simpul={simpul}>
          <button className="tombol emas penuh" onClick={() => { setLihatModul(false); setMulai(Date.now()); }}>Mulai soal</button>
        </KartuModul>
      ) : !soal ? (
        <section className="kartu"><p className="redup" data-testid="memuat-soal">Memuat soal…</p></section>
      ) : (
        <section className="papan-soal">
          {tarung.tangkis && !hasil && <p className="pita-tangkis sk" role="status">Tangkis balik! Benar = setengah serangan</p>}
          <div className="kertas">
            <p className="sk">Soal</p>
            <p className="soal" data-testid="soal" data-soal-id={soal.soalId} data-pola-contoh={contoh ?? undefined}>{soal.teks}</p>
            {!hasil && <div className="bilah-kritis" key={mulai} aria-hidden="true"><span style={{ animationDuration: `${batasKritis(info.targetDetik)}s` }} /></div>}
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
          {hasil && <Umpan hasil={hasil} tarung={tarung} bos={penantang(info.jalur)} tunjuk={tunjuk} setTunjuk={setTunjuk} soalBaru={() => void soalBaru()} ulangi={() => setHasil(null)} />}
          <p><button className="tombol garis" type="button" onClick={() => setLihatModul(true)}>Lihat modul</button></p>
        </section>
      )}
    </main>
  );
}

function Umpan({ hasil, tarung, bos, tunjuk, setTunjuk, soalBaru, ulangi }: {
  hasil: HasilJawab; tarung: Tarung; bos: { gambar: string; nama: string }; tunjuk: boolean; setTunjuk(b: boolean): void; soalBaru(): void; ulangi(): void;
}) {
  const aksi = tarung.aksi;
  if (hasil.status === "benar") return (
    <div className={`umpan baik${hasil.sakti ? " sakti" : ""}`}>
      <p className="besar"><b>✔ Benar!</b>{aksi && <> {aksi.menang ? `${bos.nama} kalah di ronde ini!` : `${aksi.jenis === "kritis" ? "Serangan kritis" : aksi.jenis === "tangkis" ? "Tangkis balik" : "Serangan"} -${aksi.rusak} HP`}</>}</p>
      {hasil.sakti && <p className="sk emas">Mode Sakti: XP soal ×2</p>}
      <HadiahChip hadiah={hasil.hadiah} kepingKerajaan={hasil.kepingKerajaan} bonus={hasil.bonusKerajaan} />
      <button className="tombol hijau penuh besar" onClick={soalBaru}>Soal berikutnya</button>
    </div>
  );
  if (hasil.status === "tak-terbaca") return (
    <div className="umpan">
      <p>Jawabanmu belum terbaca. Contoh penulisan: <code>3/4</code>, <code>1 1/2</code>, <code>-2</code>, <code>s/v</code>, <code>√(2E/m)</code>.</p>
      <button className="tombol penuh" onClick={ulangi}>Perbaiki jawaban</button>
    </div>
  );
  const balasan = aksi?.jurus && (
    <div className="jurus-bos" data-testid="jurus-bos">
      <span className="jurus-potret"><Px nama={bos.gambar} /></span>
      <div className="balon">
        <p className="sk">{bos.nama} · Jurus {aksi.jurus.jurus}</p>
        <p>“{aksi.jurus.dialog}”</p>
      </div>
    </div>
  );
  const tenaga = aksi && (
    <p className="sk redup">{aksi.jenis === "tertahan" ? "Perisaimu menahan serangan." : aksi.tumbang ? "Tenagamu habis, lalu dipulihkan separuh. Lihat modul dulu, yuk." : `Kamu kena -${aksi.rusak} HP.`} Dialog rekaan game.</p>
  );
  if (hasil.status === "pola" && hasil.umpan) return (
    <div className="umpan">
      {balasan}
      {tenaga}
      {hasil.jatuhDi !== null && <p className="redup">Langkah ke-{hasil.jatuhDi + 1} meleset.</p>}
      <p data-testid="umpan-sebut">{hasil.umpan.sebut}</p>
      {!tunjuk && <button className="tombol garis" onClick={() => setTunjuk(true)}>Tunjukkan caranya</button>}
      {tunjuk && <p data-testid="umpan-tunjukkan">{hasil.umpan.tunjukkan}</p>}
      <p><button className="tombol emas penuh besar" onClick={soalBaru}>⛨ Tangkis Balik (Coba Lagi)</button></p>
    </div>
  );
  return (
    <div className="umpan">
      {balasan}
      {tenaga}
      {hasil.jatuhDi !== null && <p className="redup">Langkah ke-{hasil.jatuhDi + 1} meleset.</p>}
      <p>Jawabanmu belum tepat, dan polanya belum kami kenali. Gurumu akan melihatnya untuk membantu.</p>
      <button className="tombol emas penuh besar" onClick={soalBaru}>Coba soal lain</button>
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
