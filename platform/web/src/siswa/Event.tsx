import type { ProfilGame } from "../data/layanan";
import { konten } from "../../../server/kontenGame";
import { tanggalWIB } from "../../../server/tanggal";
import { statusEvent, teksJadwal, teksTanggal } from "../game/tampil";
import { useAksi } from "../game/useAksi";
import { gambarPakaian } from "../game/gambar";
import { Judul, Px } from "../game/Piksel";
import { HadiahBaris } from "./HadiahChip";
import LayarGame from "./LayarGame";

const STATUS = { aktif: "Sedang berlangsung", belum: "Belum mulai", selesai: "Sudah selesai" } as const;

function Isi({ profil, atur }: { profil: ProfilGame; atur: (p: ProfilGame) => void }) {
  const { jalankan, berjalan, pesan } = useAksi(atur);
  const hariIni = tanggalWIB(Date.now());
  const k = konten();
  return (
    <>
      <Judul>Event</Judul>
      {profil.event.map((e) => {
        const status = statusEvent(e, hariIni);
        const maks = e.tingkat.at(-1)?.poin ?? 1;
        const jalur = k.event.find((x) => x.id === e.id)?.jalur ?? [];
        return (
          <section key={e.id} className="kartu event" data-testid="event" data-id={e.id}>
            <Px nama="kartini" className="event-tokoh lompat" />
            <h3>{e.nama}</h3>
            <p className="sk" data-testid="jadwal">{teksJadwal(e.mulai, e.selesai)}</p>
            <p data-testid="status-event" className={`cap-keadaan status-${status}`}>{STATUS[status]}</p>
            {status === "belum" && <p className="redup">Event dibuka {teksTanggal(e.mulai)}. Poin dihitung dari jawaban benar selama event.</p>}
            <p>Poin: <b data-testid="poin">{e.poin}</b> · dari jawaban benar di jalur {jalur.join(", ")}</p>
            <div className="bilah"><span style={{ width: `${Math.round((Math.min(e.poin, maks) / maks) * 100)}%` }} /></div>
            {e.tingkat.map((t, n) => {
              const pakaian = t.pakaian ? k.pakaian.find((x) => x.id === t.pakaian) : undefined;
              const tokoh = t.tokoh ? k.tokoh.find((x) => x.id === t.tokoh) : undefined;
              const bisa = e.aktif && t.tercapai && !t.diklaim;
              return (
                <div key={n} className="titah panel" data-testid="tingkat-event">
                  <div className="titah-baris">
                    <span>Tingkat {n + 1} · {t.poin} poin</span>
                    {t.diklaim ? <span className="selesai-cap">✓ Diklaim</span>
                      : <button className="tombol emas" disabled={!bisa || berjalan !== null}
                        onClick={() => void jalankan(`${e.id}-${n}`, { jenis: "klaim-event", event: e.id, tingkat: n })}>
                        {berjalan === `${e.id}-${n}` ? "Mengklaim…" : "Klaim"}
                      </button>}
                  </div>
                  <div className="hadiah-event redup">
                    <HadiahBaris hadiah={t.hadiah} />
                    {pakaian && <span className="dengan-gambar kecil"><Px nama={gambarPakaian(pakaian.id)} />{pakaian.nama}</span>}
                    {tokoh && <span className="dengan-gambar kecil"><Px nama="kartini" />Kartu {tokoh.nama}</span>}
                    {!t.tercapai && <span>{Math.max(0, t.poin - e.poin)} poin lagi</span>}
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}
      {pesan && <p className="galat" role="alert">{pesan}</p>}
    </>
  );
}

export default function Event() {
  return <LayarGame nama="Event" isi={(p, atur) => <Isi profil={p} atur={atur} />} />;
}
