import { useState } from "react";
import type { ProfilGame } from "../data/layanan";
import { konten, PETAK, type Bangunan } from "../../../server/kontenGame";
import { rincianBiaya, teksSyarat } from "../game/tampil";
import { useAksi } from "../game/useAksi";
import Material from "../game/Material";
import { Judul, Px } from "../game/Piksel";
import LayarGame from "./LayarGame";

function Biaya({ biaya, dompet }: { biaya: Bangunan["level"][number]["biaya"]; dompet: ProfilGame["dompet"] }) {
  const r = rincianBiaya(biaya, dompet);
  const cukup = r.every((x) => x.cukup);
  return (
    <p className="biaya">
      {r.map((x) => <span key={x.id} className={x.cukup ? "cukup" : "kurang"} title={x.nama}><Px nama={x.id} tinggi={22} alt={x.nama} /> {x.punya}/{x.perlu}</span>)}
      <b className={cukup ? "cukup" : "kurang"}>{cukup ? "✓ cukup" : "✗ kurang"}</b>
    </p>
  );
}

const cukupBangun = (b: Bangunan, p: ProfilGame) => rincianBiaya(b.level[0].biaya, p.dompet).every((x) => x.cukup);

function Isi({ profil, atur }: { profil: ProfilGame; atur: (p: ProfilGame) => void }) {
  const [pilih, setPilih] = useState<number | null>(null);
  const { jalankan, berjalan, pesan, hapusPesan } = useAksi(atur);
  const daftar = konten().bangunan;
  const milik = (petak: number) => profil.bangunan.find((b) => b.petak === petak);
  const terpilih = pilih === null ? undefined : milik(pilih);
  const pilihPetak = (n: number) => { hapusPesan(); setPilih(pilih === n ? null : n); };

  return (
    <>
      <Judul kanan={<span className="kemakmuran" data-testid="kemakmuran">Kemakmuran <b>{profil.kemakmuran}</b></span>}>Kerajaanku</Judul>
      <Material dompet={profil.dompet} />
      <section className="laut">
        <div className="pulau" role="group" aria-label="Pulau 3×3">
          {Array.from({ length: PETAK }, (_, n) => {
            const b = milik(n);
            const info = b && daftar.find((x) => x.id === b.id);
            return (
              <button key={n} type="button" data-testid="petak" data-petak={n} aria-pressed={pilih === n}
                className={`petak${b ? " terisi" : ""}${pilih === n ? " dipilih" : ""}`}
                aria-label={b ? `Petak ${n + 1}: ${info?.nama ?? b.id} level ${b.level}` : `Petak ${n + 1} kosong`}
                onClick={() => pilihPetak(n)}>
                {b ? <><Px nama={b.id} /><span className="sk">{info?.nama ?? b.id} Lv{b.level}</span></> : <span className="tambah" aria-hidden="true">+</span>}
              </button>
            );
          })}
        </div>
      </section>
      {pilih === null && <p className="redup tengah">Ketuk petak kosong untuk membangun. Materialnya dari belajar.</p>}

      {pilih !== null && !terpilih && (
        <section className="kartu">
          <h3>Bangun di petak {pilih + 1}</h3>
          {daftar.map((b) => {
            const ada = profil.bangunan.some((x) => x.id === b.id);
            const lv = b.level[0];
            const syarat = teksSyarat(lv.syarat);
            return (
              <div key={b.id} className="pilihan" data-testid="pilihan-bangunan" data-id={b.id}>
                <div className="pilihan-baris">
                  <span className="dengan-gambar"><Px nama={b.id} className={cukupBangun(b, profil) && !ada ? "" : "pudar"} />{b.nama}</span>
                  {ada ? <span className="redup">sudah dibangun</span>
                    : <button className="tombol emas" disabled={berjalan !== null}
                      onClick={() => void jalankan(b.id, { jenis: "bangun", bangunan: b.id, petak: pilih }, lv.syarat).then((ok) => ok && setPilih(null))}>
                      {berjalan === b.id ? "Membangun…" : `Bangun ${b.nama}`}
                    </button>}
                </div>
                {!ada && <Biaya biaya={lv.biaya} dompet={profil.dompet} />}
                {!ada && syarat && <p className="syarat">Syarat: {syarat}</p>}
              </div>
            );
          })}
        </section>
      )}

      {terpilih && (() => {
        const b = daftar.find((x) => x.id === terpilih.id);
        if (!b) return null;
        const lv = b.level[terpilih.level]; // level berikut
        const syarat = lv && teksSyarat(lv.syarat);
        return (
          <section className="kartu" data-testid="detail-bangunan">
            <h3 className="dengan-gambar"><Px nama={b.id} />{b.nama} · Level {terpilih.level}/{b.level.length}</h3>
            {lv ? (
              <>
                <p>Naik ke level {terpilih.level + 1}:</p>
                <Biaya biaya={lv.biaya} dompet={profil.dompet} />
                {syarat && <p className="syarat">Syarat: {syarat}</p>}
                <button className="tombol emas" disabled={berjalan !== null}
                  onClick={() => void jalankan(b.id, { jenis: "naikkan", bangunan: b.id }, lv.syarat)}>
                  {berjalan === b.id ? "Menaikkan…" : `Naikkan ke level ${terpilih.level + 1}`}
                </button>
              </>
            ) : <p className="selesai-cap">★ Level tertinggi</p>}
          </section>
        );
      })()}
      {pesan && <p className="galat" role="alert">{pesan}</p>}
    </>
  );
}

export default function Kerajaanku() {
  return <LayarGame nama="Kerajaanku" isi={(p, atur) => <Isi profil={p} atur={atur} />} />;
}
