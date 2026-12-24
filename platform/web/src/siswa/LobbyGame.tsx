import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../konteks";
import { GalatDitinggalkan, GalatLayanan } from "../sinyal";
import { tanggalWIB } from "../../../server/tanggal";
import type { Status } from "../data/tipe";
import { NAMA_JALUR, simpulJalur } from "../konten";
import { tujuanMain } from "../latihan";
import { gambarPakaian, penantang } from "../game/gambar";
import Material from "../game/Material";
import { Px } from "../game/Piksel";
import { keadaanApi, kemajuanGelar, kemajuanTitah, statusEvent, teksJadwal } from "../game/tampil";
import { Api } from "../game/sprit";
import { bunyi } from "../game/suara";
import { HadiahBaris } from "./HadiahChip";
import PapanKlasemen from "./PapanKlasemen";
import PetiHarian from "./PetiHarian";
import { useProfil } from "../game/useProfil";

const MENU = [
  { ke: "/peta", gambar: "gapura", nama: "Peta" },
  { ke: "/kerajaan", gambar: "keraton", nama: "Kerajaanku" },
  { ke: "/tokoh", gambar: "wayang", nama: "Kartu Tokoh" },
  { ke: "/museum", gambar: "yupa", nama: "Museum" },
  { ke: "/avatar", gambar: "baju-kebaya", nama: "Avatar" },
  { ke: "/event", gambar: "kartini", nama: "Event" },
];

export default function LobbyGame({ status }: { status: Record<string, Status> }) {
  const { layanan, pengguna, kelas } = useApp();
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
      atur(await layanan.aksi({ jenis: "klaim-titah", titah: id })); bunyi("sakti");
    } catch (e) {
      if (e instanceof GalatLayanan && e.galat === "sudah") {
        atur(await layanan.profil().catch(() => profil!));
      } else if (!(e instanceof GalatDitinggalkan)) setPesan("Klaim gagal. Coba lagi sebentar lagi.");
    } finally { berjalan.current = false; setKlaim(null); }
  }

  const d = profil.dompet;
  const xpGelar = kemajuanGelar(d.xp, profil.gelar, profil.gelarBerikut);
  const main = tujuanMain(status);
  const tokohMain = penantang(main.jalur ?? "");
  const kerajaan = profil.kerajaan.find((k) => main.jalur && k.jalur.includes(main.jalur));
  const simpul = main.jalur ? simpulJalur(main.jalur) : [];
  const kuasai = simpul.filter((s) => status[s.id] === "kuasai").length;
  const hariIni = tanggalWIB(Date.now());
  const api = keadaanApi(d, hariIni);
  const baru = d.xp === 0 && Object.keys(status).length === 0; // pemain baru: langsung satu tarungan, tes belakangan
  return (
    <>
      <section className="panel lobby-kepala">
        <div className="bingkai-avatar" aria-label="Avatar" data-pakaian={profil.avatar.pakaian ?? ""}><Px nama={gambarPakaian(profil.avatar.pakaian)} /></div>
        <div className="lobby-profil">
          <p className="lobby-nama">{pengguna?.nama.split(" ")[0]} <span className="sk emas" data-testid="gelar">{profil.gelar.nama}</span></p>
          {xpGelar && profil.gelarBerikut ? (
            <>
              <div className="bilah" role="progressbar" aria-valuenow={xpGelar.n} aria-valuemax={xpGelar.target} aria-label={`XP ke ${profil.gelarBerikut.nama}`}>
                <span style={{ width: `${xpGelar.persen}%` }} />
              </div>
              <p className="sk redup">{xpGelar.n}/{xpGelar.target} XP ke {profil.gelarBerikut.nama}</p>
            </>
          ) : <p className="sk redup">Gelar tertinggi!</p>}
          <p className="sk redup">{kelas?.nama}</p>
        </div>
        <div className="lobby-lencana">
          <span className="bintang" title="Bintang">★ {d.bintang}</span>
        </div>
      </section>
      <section className={`panel api-baris ${api.nyala}`} data-testid="api" data-nyala={api.nyala}>
        <Api skala={3} padam={api.nyala === "padam"} />
        <div>
          <b>Api Nusantara: {api.n} hari</b>
          <div className="bilah" aria-hidden="true"><span style={{ width: `${Math.min(100, (api.n / api.target) * 100)}%` }} /></div>
          <p className="redup">{api.pesan} Target {api.target} hari.</p>
        </div>
      </section>
      <Material dompet={d} />

      <Link to={baru ? "/latihan/J07-01" : "/latihan"} state={baru ? { langsung: true } : undefined} className="spanduk" data-testid="spanduk">
        <Px nama="peta" className="spanduk-peta" />
        <Px nama={tokohMain.gambar} className="spanduk-tokoh lompat" />
        <div>
          <p className="sk hijau">Babak 1{kerajaan && ` · ${kerajaan.nama}`}</p>
          <p className="spanduk-judul">{baru ? "Berani lawan aku?" : main.jalur ? `Jalur ${NAMA_JALUR[main.jalur]}` : "Semua jalur tuntas!"}</p>
          <p>{baru ? "Satu soal, satu serangan. Siap?" : main.jalur ? `${kuasai} dari ${simpul.length} simpul kuasai. ${tokohMain.nama} menunggu!` : "Jelajahi peta untuk kerajaan berikutnya."}</p>
          <span className="tombol emas kecil">{baru ? "⚔ Lawan sekarang" : "▶ Main"}</span>
        </div>
      </Link>
      <Link to="/duel" className="spanduk-event duel-ajak">
        <Px nama="gong" tinggi={44} />
        <span><b>Duel Cepat 60 Detik</b><small className="sk">Adu skor sekelas hari ini</small></span>
        <b aria-hidden="true">▶</b>
      </Link>

      <section className="panel">
        <div className="titah-baris"><h3>Titah Raja</h3><span className="sk redup">Ganti 00.00 WIB</span></div>
        {profil.titah.map((t) => {
          const k = kemajuanTitah(t);
          return (
            <div className="titah" key={t.id} data-testid="titah" data-jenis={t.jenis}>
              <div className="titah-baris">
                <span className={`kotak${t.selesai ? " isi" : ""}`} aria-hidden="true" />
                <span className="titah-teks">{t.teks}</span>
                {t.diklaim ? <span className="selesai-cap">✓ Diklaim</span>
                  : t.selesai ? <button className="tombol emas kecil" disabled={klaim !== null} onClick={() => void klaimTitah(t.id)}>{klaim === t.id ? "Mengklaim…" : "Klaim"}</button>
                  : null}
              </div>
              <div className="titah-baris titah-bawah">
                <div className="bilah"><span style={{ width: `${k.persen}%` }} /></div>
                <span className="sk" data-testid="kemajuan">{k.n}/{k.target}</span>
                <HadiahBaris hadiah={t.hadiah} />
              </div>
            </div>
          );
        })}
        {pesan && <p className="galat" role="alert">{pesan}</p>}
        <PetiHarian profil={profil} atur={atur} />
      </section>
      <PapanKlasemen />

      <nav className="menu-game" aria-label="Menu game">
        {MENU.map((m) => <Link key={m.ke} to={m.ke} className="panel"><Px nama={m.gambar} tinggi={54} />{m.nama}</Link>)}
      </nav>

      {profil.event.filter((e) => statusEvent(e, hariIni) !== "selesai").map((e) => (
        <Link key={e.id} to="/event" className="spanduk-event">
          <Px nama="kartini" tinggi={48} />
          <span><b>{e.nama}</b><small className="sk">{e.aktif ? `${e.poin} poin · sedang berlangsung` : teksJadwal(e.mulai, e.selesai)}</small></span>
          <b aria-hidden="true">▶</b>
        </Link>
      ))}
    </>
  );
}
