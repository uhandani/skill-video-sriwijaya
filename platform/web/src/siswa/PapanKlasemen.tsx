import { useEffect, useState } from "react";
import type { BarisKlasemen, Klasemen } from "../data/layanan";
import { useApp } from "../konteks";
import { alamatMain, bagikanTeks } from "../game/tampil";

export function DaftarPeringkat({ baris, satuan, label }: { baris: BarisKlasemen[]; satuan: string; label: string }) {
  return (
    <ol className="peringkat" aria-label={label} data-testid="peringkat">
      {baris.map((b, i) => (
        <li key={b.peringkat} className={`${b.saya ? "saya" : ""}${i > 0 && b.peringkat > baris[i - 1].peringkat + 1 ? " lompat-peringkat" : ""}`}>
          <b className={`no no-${b.peringkat}`}>{b.peringkat}</b><span>{b.saya ? "Kamu" : b.nama}</span><b>{b.nilai} {satuan}</b>
        </li>
      ))}
    </ol>
  );
}

/** Tombol "Tantang Teman": menu berbagi HP, atau salin teks bila tidak ada. */
export function TantangTeman({ teks }: { teks: string }) {
  const { demo } = useApp();
  const [pesan, setPesan] = useState("");
  return (
    <>
      <p><button className="tombol penuh" type="button" onClick={() => void bagikanTeks(`${teks} ${alamatMain(demo)}`.trim()).then(setPesan)}>⚔ Tantang Teman</button></p>
      {pesan && <p className="redup" role="status">{pesan}</p>}
    </>
  );
}

/** Selisih ke orang tepat di atasmu; null bila sudah pertama. */
export function kejar(baris: BarisKlasemen[]): { nama: string; kurang: number } | null {
  const i = baris.findIndex((b) => b.saya);
  return i > 0 ? { nama: baris[i - 1].nama, kurang: baris[i - 1].nilai - baris[i].nilai + 1 } : null;
}

/** Klasemen kelas di lobby: XP minggu ini, jadi yang rajin bisa menyalip. */
export default function PapanKlasemen() {
  const { klasemenLatar, demo, kelas } = useApp();
  const [k, setK] = useState<Klasemen | null>(null);
  const [galat, setGalat] = useState(false);
  useEffect(() => {
    if (!klasemenLatar) return;
    let hidup = true;
    klasemenLatar().then((x) => { if (hidup) setK(x); }, () => { if (hidup) setGalat(true); });
    return () => { hidup = false; };
  }, [klasemenLatar]);
  const target = k && kejar(k.minggu);
  const xp = k?.minggu.find((b) => b.saya)?.nilai ?? 0;
  return (
    <section className="panel" data-testid="klasemen">
      <div className="titah-baris"><h3>Klasemen {kelas?.nama}</h3><span className="sk redup">XP sejak Senin</span></div>
      {galat ? <p className="redup">Klasemen belum bisa dimuat.</p> : !k ? <p className="redup">Memuat klasemen…</p> : (
        <>
          <DaftarPeringkat baris={k.minggu} satuan="XP" label="Klasemen XP minggu ini" />
          <p className="redup">{target ? <>Kurang <b>{target.kurang} XP</b> untuk menyalip {target.nama}</> : "Kamu di puncak. Pertahankan!"}</p>
          {demo && <p className="sk redup">Demo: nama teman hanya contoh.</p>}
          <TantangTeman teks={`Aku sudah kumpulkan ${xp} XP minggu ini di UDcation. Berani salip aku?`} />
        </>
      )}
    </section>
  );
}
