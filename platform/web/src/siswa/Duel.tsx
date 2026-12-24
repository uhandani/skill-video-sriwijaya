import { useCallback, useEffect, useRef, useState } from "react";
import { DUEL } from "../../../server/kontenGame";
import { useApp } from "../konteks";
import { infoSimpul, namaPola } from "../konten";
import { GalatDitinggalkan, GalatLayanan, jawabSabar } from "../sinyal";
import type { HasilJawab, Klasemen, SoalTampil } from "../data/layanan";
import { Judul, Px } from "../game/Piksel";
import Percikan, { guncang } from "../game/Percikan";
import { bunyi, musik } from "../game/suara";
import { batasKritis } from "../game/tarung";
import Rumus, { SoalTeks } from "../rumus/Rumus";
import { keLinear } from "../rumus/urai";
import IsianJawaban from "./IsianJawaban";
import { DaftarPeringkat, TantangTeman, kejar } from "./PapanKlasemen";

type Skor = NonNullable<HasilJawab["duel"]>;
const NOL: Skor = { skor: 0, benar: 0, salah: 0, combo: 0, comboMaks: 0, tambah: 0 };
type Kilas = { n: number; teks: string; baik: boolean };

/** Duel Cepat 60 Detik: soal pendek, skor & waktu dihitung server, adu skor harian sekelas. */
export default function Duel() {
  const { layanan, klasemenLatar, aturDompet, demo, contohPola } = useApp();
  const [fase, setFase] = useState<"siap" | "main" | "selesai">("siap");
  const [soal, setSoal] = useState<SoalTampil | null>(null);
  const [skor, setSkor] = useState<Skor>(NOL);
  const [xp, setXp] = useState(0);
  const [pola, setPola] = useState<string[]>([]);
  const [jawab, setJawab] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [kilas, setKilas] = useState<Kilas | null>(null);
  const [sisa, setSisa] = useState(DUEL.detik);
  const [klasemen, setKlasemen] = useState<Klasemen | null>(null);
  const [galat, setGalat] = useState("");
  const akhir = useRef(0), mulaiSoal = useRef(0), sesi = useRef(0);
  const panggung = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!klasemenLatar || fase === "main") return;
    let hidup = true;
    klasemenLatar().then((k) => { if (hidup) setKlasemen(k); }, () => { /* klasemen hanya pelengkap */ });
    return () => { hidup = false; };
  }, [klasemenLatar, fase]);
  useEffect(() => () => { sesi.current++; musik(null); }, []);

  const selesai = useCallback(() => { sesi.current++; setFase("selesai"); setSibuk(false); musik(null); bunyi("menang"); }, []);
  useEffect(() => {
    if (fase !== "main") return;
    let lalu = DUEL.detik;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((akhir.current - Date.now()) / 1000));
      if (s === lalu) return;
      lalu = s; setSisa(s);
      if (s <= 0) { clearInterval(t); selesai(); } else if (s <= 10) bunyi("detik");
    }, 100);
    return () => clearInterval(t);
  }, [fase, selesai]);

  const tangkap = (e: unknown) => {
    if (e instanceof GalatDitinggalkan) return;
    if (e instanceof GalatLayanan && e.galat === "waktu-habis") return selesai();
    musik(null); setFase("siap"); setGalat("Duel terputus. Coba mulai lagi, ya.");
  };

  async function mulai() {
    if (!layanan || sibuk) return;
    const s = ++sesi.current;
    setSibuk(true); setGalat("");
    try {
      const d = await layanan.duelMulai();
      if (s !== sesi.current) return;
      akhir.current = Date.now() + d.detik * 1000; mulaiSoal.current = Date.now();
      setSoal(d); setSkor(NOL); setXp(0); setPola([]); setJawab(""); setKilas(null); setSisa(d.detik); setFase("main");
      musik("tanding"); bunyi("sakti");
    } catch (e) { if (s === sesi.current) tangkap(e); } finally { if (s === sesi.current) setSibuk(false); }
  }

  async function periksa() {
    if (!layanan || !soal || sibuk) return;
    const s = sesi.current;
    setSibuk(true);
    try {
      const detik = Math.round((Date.now() - mulaiSoal.current) / 100) / 10;
      const h = await jawabSabar(layanan, soal.soalId, { teks: keLinear(jawab) }, detik);
      aturDompet(h.dompet); // hadiah tetap masuk walau waktu keburu habis
      if (s !== sesi.current) return;
      if (h.status === "tak-terbaca") { setKilas((k) => ({ n: (k?.n ?? 0) + 1, teks: "Belum terbaca. Contoh: 3/4", baik: false })); return; }
      if (!h.duel || !h.berikut) return selesai();
      const benar = h.status === "benar";
      const cepat = detik <= batasKritis(infoSimpul(soal.simpul)?.targetDetik ?? 20);
      setSkor(h.duel); setXp((n) => n + h.hadiah.xp);
      if (h.polaId) setPola((p) => (p.includes(h.polaId!) ? p : [...p, h.polaId!]));
      const d = h.duel;
      setKilas((k) => ({ n: (k?.n ?? 0) + 1, baik: benar, teks: benar ? `+${d.tambah}${d.combo > 1 ? ` · ${d.combo}× combo` : ""}` : h.polaId ? `Meleset! ${namaPola(h.polaId)}` : "Meleset! Lanjut terus!" }));
      bunyi(benar ? (cepat ? "kritis" : "serang") : "kena");
      if (!benar) guncang(panggung.current, 6);
      musik(h.sakti ? "sakti" : "tanding");
      setSoal(h.berikut); setJawab(""); mulaiSoal.current = Date.now();
    } catch (e) { if (s === sesi.current) tangkap(e); } finally { if (s === sesi.current) setSibuk(false); }
  }
  const [contoh, setContoh] = useState<string | null>(null);
  useEffect(() => {
    if (!soal || !contohPola) return;
    let hidup = true;
    void contohPola(soal.soalId).then((c) => { if (hidup) setContoh(c); });
    return () => { hidup = false; };
  }, [soal, contohPola]);

  if (fase === "main" && soal) return (
    <main ref={panggung} className="duel tarung">
      <div className="duel-kepala">
        <div className={`duel-sisa${sisa <= 10 ? " gawat" : ""}`} data-testid="duel-sisa" role="timer" aria-label="Sisa detik">{sisa}</div>
        <div className="duel-skor"><span className="sk redup">Skor</span><b data-testid="duel-skor">{skor.skor}</b></div>
        <div className="duel-skor"><span className="sk redup">Combo</span><b>{skor.combo}×</b></div>
      </div>
      <div className="bilah duel-bilah"><span style={{ width: `${(sisa / DUEL.detik) * 100}%` }} /></div>
      <p className={`duel-kilas${kilas ? (kilas.baik ? " baik" : " buruk") : ""}`} key={kilas?.n ?? 0} role="status" data-testid="duel-kilas">{kilas ? <Rumus teks={kilas.teks} /> : "Gas! Jawab sebanyak-banyaknya."}</p>
      <section className="papan-soal">
        <div className="kertas">
          <p className="sk">Soal {skor.benar + skor.salah + 1}</p>
          <p className="soal" data-testid="soal" data-soal-id={soal.soalId} data-pola-contoh={contoh ?? undefined}><SoalTeks teks={soal.teks} /></p>
        </div>
        <IsianJawaban soal={soal.teks} nilai={jawab} ubah={setJawab} kirim={() => void periksa()} nonaktif={sibuk} />
      </section>
    </main>
  );

  const papan = klasemen && (
    <section className="panel">
      <div className="titah-baris"><h3>Papan duel kelas</h3><span className="sk redup">Skor terbaik hari ini</span></div>
      <DaftarPeringkat baris={klasemen.duel} satuan="poin" label="Papan duel hari ini" />
      {demo && <p className="sk redup">Demo: nama teman hanya contoh.</p>}
    </section>
  );
  if (fase === "selesai") {
    const target = klasemen && kejar(klasemen.duel);
    return (
      <main>
        <Judul kecil="Duel Cepat 60 Detik">Waktu habis!</Judul>
        <section className="menang">
          <div className="sinar" aria-hidden="true" />
          <Percikan picu={1} y={0.3} jumlah={70} warna={["#f2b93b", "#ffe08a", "#3fbf77", "#fff3d6"]} />
          <h2 data-testid="duel-akhir">{skor.skor} poin</h2>
          <p>{skor.benar} benar · {skor.salah} meleset · combo terbaik {skor.comboMaks}×</p>
          {xp > 0 && <p className="chip-hadiah"><span className="chip">+{xp} XP</span></p>}
          <p>{!klasemen ? "" : target ? <>Kurang <b>{target.kurang} poin</b> untuk menyalip {target.nama}</> : "Kamu juara duel kelas hari ini!"}</p>
        </section>
        {pola.length > 0 && <p className="redup">Yang tadi menjebakmu: {pola.slice(0, 3).map(namaPola).join("; ")}.</p>}
        <p><button className="tombol emas penuh besar" disabled={sibuk} onClick={() => void mulai()}>▶ Main lagi</button></p>
        <TantangTeman teks={`Skorku ${skor.skor} di Duel Cepat 60 Detik UDcation (${skor.benar} benar, combo ${skor.comboMaks}×). Berani kalahkan aku hari ini?`} />
        {papan}
      </main>
    );
  }
  return (
    <main>
      <Judul kecil="Tantangan harian">Duel Cepat 60 Detik</Judul>
      <section className="duel-siap">
        <Px nama="gong" tinggi={96} className="lompat" />
        <p className="besar"><b>60 detik. Soal pendek. Skor tertinggi menang.</b></p>
        <p>Benar +{DUEL.poinBenar}, beruntun makin besar. Meleset tidak mengurangi skor.</p>
        <button className="tombol emas penuh besar" disabled={sibuk || !layanan} onClick={() => void mulai()}>▶ Mulai Duel</button>
        {galat && <p className="galat" role="alert">{galat}</p>}
      </section>
      {papan}
    </main>
  );
}
