import Rumus from "../rumus/Rumus";
import KotakRumus, { usePenyunting } from "../rumus/KotakRumus";
import { hurufRumus } from "../rumus/urai";
import PapanBantu from "./PapanBantu";

/** Jawaban satu baris. `nilai` boleh memuat kotak isian [ ]; ubah ke teks server dengan `keLinear` saat dikirim. */
export default function IsianJawaban({ soal, nilai, ubah, kirim, nonaktif }: { soal: string; nilai: string; ubah(v: string): void; kirim(): void; nonaktif?: boolean }) {
  const p = usePenyunting(nilai, ubah, nonaktif);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (nilai.trim()) kirim(); }}>
      <label htmlFor="jawaban" className="tersembunyi">Jawaban</label>
      <div className="baris-jawab">
        <KotakRumus id="jawaban" nilai={nilai} ubah={ubah} sunting={p} nonaktif={nonaktif} contoh="Jawabanmu" />
        <button className="tombol hijau" disabled={nonaktif || !nilai.trim()}>⚔ Periksa</button>
      </div>
      <PapanBantu tekan={p.tekan} huruf={hurufRumus(soal)} />
    </form>
  );
}

/** Jawaban langkah demi langkah: baris terakhir disunting, baris sebelumnya tampil sebagai rumus. Hapus di baris kosong = kembali ke baris atas. */
export function IsianLangkah({ nilai, ubah, kirim, nonaktif }: { nilai: string; ubah(v: string): void; kirim(): void; nonaktif?: boolean }) {
  const baris = nilai.split("\n"), kini = baris.at(-1)!, lalu = baris.slice(0, -1);
  const tulis = (v: string) => ubah([...lalu, v].join("\n"));
  const p = usePenyunting(kini, tulis, nonaktif);
  const tambah = () => { if (kini.trim() && baris.length < 12) { ubah(`${nilai}\n`); p.setKursor(0); } };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (nilai.trim()) kirim(); }}>
      <label htmlFor="langkah" className="redup">Satu langkah per baris, akhiri dengan x = …</label>
      {lalu.length > 0 && <ol className="langkah-lalu" data-testid="langkah-lalu">{lalu.map((b, i) => <li key={i}><Rumus jawaban teks={b} /></li>)}</ol>}
      <div className="baris-jawab">
        <KotakRumus id="langkah" nilai={kini} ubah={tulis} sunting={p} nonaktif={nonaktif} contoh={lalu.length ? "x = …" : "2x = 8"} enter={tambah} />
        <button type="button" className="tombol" disabled={nonaktif || !kini.trim()} onClick={tambah}>↵ Baris</button>
      </div>
      <PapanBantu tekan={(k) => {
        if (k === "hapus" && !kini && lalu.length) { ubah(lalu.join("\n")); p.setKursor(lalu.at(-1)!.length); } else p.tekan(k);
      }} />
      <p><button className="tombol hijau penuh" disabled={nonaktif || !nilai.trim()}>⚔ Periksa</button></p>
    </form>
  );
}
