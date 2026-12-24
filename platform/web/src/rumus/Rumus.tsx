// Tampilan rumus bertingkat (pecahan bersusun, akar beratap, pangkat). Pembaca layar membaca "3 per 7", "akar dari …".
import { Fragment, type ReactNode } from "react";
import { bagianSoal, urai, type Potongan } from "./urai";

type Letak = { n: Potongan; di: number | "sebelum" | "sesudah" } | null;
const anak = (p: Potongan): Potongan[][] => (p.k === "pecahan" ? [p.atas, p.bawah] : p.k === "akar" || p.k === "pangkat" ? [p.isi] : []);
/** Tempat kursor: di dalam teks/kotak bila ada, jika tidak tepat sesudah/sebelum sebuah bentuk. */
export function letakKursor(d: Potongan[], k: number): Letak {
  const semua: Potongan[] = [];
  const jalan = (x: Potongan[]) => x.forEach((p) => { anak(p).forEach(jalan); semua.push(p); });
  jalan(d);
  const daun = semua.filter((p) => (p.k === "teks" || p.k === "kosong") && p.a >= 0);
  const kena = daun.find((p) => p.a <= k && k <= p.z);
  if (kena) return { n: kena, di: k - kena.a };
  const sesudah = semua.find((p) => p.z === k), sebelum = semua.find((p) => p.a === k);
  if (sesudah) return { n: sesudah, di: "sesudah" };
  if (sebelum) return { n: sebelum, di: "sebelum" };
  const dekat = semua.filter((p) => p.z >= 0 && p.z < k).sort((x, y) => y.z - x.z)[0];
  return dekat ? { n: dekat, di: "sesudah" } : semua[0] ? { n: semua[0], di: "sebelum" } : null;
}

export const Kursor = () => <i className="kursor" aria-hidden="true" />;

function Teks({ p, jawaban, awal, letak }: { p: Extract<Potongan, { k: "teks" }>; jawaban: boolean; awal: boolean; letak: Letak }) {
  if (!jawaban) return <>{p.s}</>;
  // Jawaban diketik tanpa spasi: beri jarak di sekitar tanda hitung, dan tandai indeks untuk ketukan jari.
  const out: ReactNode[] = [], kursor = letak?.n === p && typeof letak.di === "number" ? letak.di : -1;
  let i = 0;
  for (const s of p.s.split(/([+−=×÷:·])/).filter(Boolean)) {
    const biner = /^[+−=×÷:·]$/.test(s) && !(i === 0 ? awal : /[(+−=×÷:·]$/.test(p.s.slice(0, i).trimEnd()));
    const potong = kursor > i && kursor < i + s.length ? kursor - i : 0;
    if (kursor === i) out.push(<Kursor key="k" />);
    const bagian = (t: string, a: number) => <span key={a} data-i={p.a + a} className={biner ? "op" : undefined}>{t}</span>;
    if (potong) out.push(bagian(s.slice(0, potong), i), <Kursor key="k" />, bagian(s.slice(potong), i + potong));
    else out.push(bagian(s, i));
    i += s.length;
  }
  if (kursor === i) out.push(<Kursor key="k" />);
  return <>{out}</>;
}

function Deret({ d, jawaban, letak }: { d: Potongan[]; jawaban: boolean; letak: Letak }) {
  const isi = (x: Potongan[]) => <Deret d={x} jawaban={jawaban} letak={letak} />;
  return (
    <>
      {d.map((p, i) => {
        let el: ReactNode;
        if (p.k === "teks") el = <Teks p={p} jawaban={jawaban} awal={i === 0} letak={letak} />;
        else if (p.k === "kosong") el = <span className="kotak-isi" data-i={p.a}>{letak?.n === p && <Kursor />}</span>;
        else if (p.k === "indeks") el = <sub>{p.s}</sub>;
        else if (p.k === "pangkat") el = <sup>{isi(p.isi)}</sup>;
        else if (p.k === "akar") el = (
          <span className="akar">
            <span className="tersembunyi">akar dari </span>
            <svg viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 12h2.5l3 7L9.2 1H10" /></svg>
            <span className="akar-isi">{isi(p.isi)}</span>
          </span>
        );
        else el = (
          <span className={`pecahan${p.campuran ? " campuran" : ""}`}>
            <span className="atas">{isi(p.atas)}</span><span className="tersembunyi"> per </span><span className="bawah">{isi(p.bawah)}</span>
          </span>
        );
        const di = letak?.n === p ? letak.di : null;
        return <Fragment key={i}>{di === "sebelum" && <Kursor />}{el}{di === "sesudah" && <Kursor />}</Fragment>;
      })}
    </>
  );
}

/** Satukan potongan yang menempel (2 1/3, "(1/2", "3/4.") supaya tidak terpisah di ujung baris. */
function gumpal(d: Potongan[]): Potongan[][] {
  const out: Potongan[][] = [];
  let kini: Potongan[] = [];
  const tutup = () => { if (kini.length) out.push(kini); kini = []; };
  for (const p of d) {
    if (p.k !== "teks") { kini.push(p); continue; }
    const kepala = /^\S*/.exec(p.s)![0], ekor = kepala.length < p.s.length ? /\S*$/.exec(p.s)![0] : "", tengah = p.s.slice(kepala.length, p.s.length - ekor.length);
    if (kepala) kini.push({ ...p, s: kepala });
    if (tengah) { tutup(); out.push([{ ...p, s: tengah }]); }
    if (ekor) kini.push({ ...p, s: ekor });
  }
  tutup();
  return out;
}

/** Teks yang memuat operasi MTK. `jawaban` = tulisan siswa (tiap huruf variabel); `kursor` hanya untuk kotak isian. */
export default function Rumus({ teks, jawaban = false, kursor }: { teks: string; jawaban?: boolean; kursor?: number }) {
  const d = urai(teks, { jawaban });
  if (!jawaban) return <>{gumpal(d).map((g, i) => {
    const isi = <Deret key={i} d={g} jawaban={false} letak={null} />;
    return g.length > 1 ? <span key={i} className="tak-putus">{isi}</span> : isi;
  })}</>;
  return <Deret d={d} jawaban letak={kursor === undefined ? null : letakKursor(d, kursor)} />;
}

/** Jawaban siswa yang tersimpan; mode langkah tersimpan satu langkah per baris. */
export function JawabanTeks({ teks }: { teks: string }) {
  return <>{teks.split("\n").map((b, i) => <span key={i} className="tak-putus">{i > 0 && " → "}<Rumus teks={b} jawaban /></span>)}</>;
}

/** Isi soal: rumus utama tampil besar di baris sendiri, perintah & catatan lebih kecil. */
export function SoalTeks({ teks }: { teks: string }) {
  const b = bagianSoal(teks);
  if (!b) return <Rumus teks={teks} />;
  return (
    <>
      <span className="soal-kecil">{b.perintah}: </span>
      <span className="soal-rumus"><Rumus teks={b.rumus} /></span>
      {b.catatan.map((c) => <span key={c} className="soal-kecil"> <Rumus teks={c} /></span>)}
    </>
  );
}
