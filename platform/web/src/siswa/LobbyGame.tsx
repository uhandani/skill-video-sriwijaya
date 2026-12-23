import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../konteks";
import { GalatDitinggalkan, GalatLayanan } from "../sinyal";
import { ikonPakaian, kemajuanGelar, kemajuanTitah, MATERIAL } from "../game/tampil";
import { useProfil } from "../game/useProfil";
import type { ProfilGame } from "../data/layanan";

/** Menu game; `siap: false` = layar menyusul (belum ada rute). */
const MENU = [
  { ke: "/peta", ikon: "🗺️", nama: "Peta", siap: true },
  { ke: "/kerajaan", ikon: "🏯", nama: "Kerajaanku", siap: false },
  { ke: "/tokoh", ikon: "🎴", nama: "Tokoh", siap: false },
  { ke: "/museum", ikon: "🏛️", nama: "Museum", siap: false },
  { ke: "/avatar", ikon: "👘", nama: "Avatar", siap: false },
  { ke: "/event", ikon: "🎉", nama: "Event", siap: false },
];

const teksHadiah = (h: ProfilGame["titah"][number]["hadiah"]) =>
  [h.xp ? `+${h.xp} XP` : "", ...MATERIAL.filter((m) => h.material?.[m.id]).map((m) => `+${h.material![m.id]} ${m.ikon}`)].filter(Boolean).join(" ");

export default function LobbyGame() {
  const { layanan } = useApp();
  const { profil, galat, atur, cobaLagi } = useProfil();
  const [klaim, setKlaim] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");
  const berjalan = useRef(false); // ketuk ganda sebelum layar sempat menonaktifkan tombol

  if (galat && !profil) return (
    <section className="kartu">
      <p className="redup" role="status">Data game belum bisa dimuat (sinyal lemah?).</p>
      <button className="tombol garis" onClick={cobaLagi}>Coba lagi</button>
    </section>
  );
  if (!profil) return <section className="kartu"><p className="redup">Memuat istana…</p></section>;

  async function klaimTitah(id: string) {
    if (!layanan || berjalan.current) return;
    berjalan.current = true; setKlaim(id); setPesan("");
    try {
      atur(await layanan.aksi({ jenis: "klaim-titah", titah: id }));
    } catch (e) {
      if (e instanceof GalatLayanan && e.galat === "sudah") {
        atur(await layanan.profil().catch(() => profil!));
      } else if (!(e instanceof GalatDitinggalkan)) setPesan("Klaim gagal. Coba lagi sebentar lagi.");
    } finally { berjalan.current = false; setKlaim(null); }
  }

  const d = profil.dompet;
  const xpGelar = kemajuanGelar(d.xp, profil.gelar, profil.gelarBerikut);
  return (
    <>
      <section className="kartu">
        <div className="lobby-kepala">
          <div className="avatar" aria-label="Avatar">{ikonPakaian(profil.avatar.pakaian)}</div>
          <div style={{ flex: 1 }}>
            <p className="gelar" data-testid="gelar">{profil.gelar.nama}</p>
            {xpGelar && profil.gelarBerikut ? (
              <>
                <div className="bilah" role="progressbar" aria-valuenow={xpGelar.n} aria-valuemax={xpGelar.target} aria-label={`XP ke ${profil.gelarBerikut.nama}`}>
                  <span style={{ width: `${xpGelar.persen}%` }} />
                </div>
                <p className="redup" style={{ margin: 0 }}>{xpGelar.n}/{xpGelar.target} XP ke {profil.gelarBerikut.nama}</p>
              </>
            ) : <p className="redup" style={{ margin: 0 }}>Gelar tertinggi!</p>}
          </div>
        </div>
        <ul className="sumber-daya" aria-label="Sumber daya">
          <li title="Api Obor">🔥 {d.apiObor}</li>
          <li title="XP">⭐ {d.xp} XP</li>
          <li title="Bintang">🌟 {d.bintang}</li>
          {MATERIAL.map((m) => <li key={m.id} title={m.nama}>{m.ikon} {d[m.id]}</li>)}
        </ul>
      </section>

      <section className="kartu">
        <h3>📜 Titah Raja</h3>
        <p className="redup">Tiga titah hari ini, berganti tiap pukul 00.00 WIB.</p>
        {profil.titah.map((t) => {
          const k = kemajuanTitah(t);
          return (
            <div className="titah" key={t.id} data-testid="titah" data-jenis={t.jenis}>
              <div className="titah-baris">
                <span>{t.teks}</span>
                {t.diklaim ? <span className="selesai-cap">✓ Diklaim</span>
                  : t.selesai ? <button className="tombol emas" disabled={klaim !== null} onClick={() => void klaimTitah(t.id)}>{klaim === t.id ? "Mengklaim…" : "Klaim"}</button>
                  : null}
              </div>
              <div className="bilah"><span style={{ width: `${k.persen}%` }} /></div>
              <p className="redup" style={{ margin: 0 }}><span data-testid="kemajuan">{k.n}/{k.target}</span> · hadiah {teksHadiah(t.hadiah)}</p>
            </div>
          );
        })}
        {pesan && <p className="galat" role="alert">{pesan}</p>}
      </section>

      <nav className="menu-game" aria-label="Menu game">
        {MENU.map((m) => m.siap
          ? <Link key={m.ke} to={m.ke}><b aria-hidden="true">{m.ikon}</b>{m.nama}</Link>
          : <span key={m.ke} aria-disabled="true"><b aria-hidden="true">{m.ikon}</b>{m.nama}<small>segera</small></span>)}
      </nav>
    </>
  );
}
