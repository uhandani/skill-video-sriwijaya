import { useEffect, useRef, type ReactNode } from "react";
import { useProfil } from "./useProfil";
import { gambarPakaian, penantang } from "./gambar";
import { Px } from "./Piksel";
import Percikan, { gerak, guncang } from "./Percikan";
import { bunyi, musik } from "./suara";
import { HP, PERISAI_MAKS, type Tarung } from "./tarung";
import { useApp } from "../konteks";

function Bar({ nama, n, kelas, children }: { nama?: string; n: number; kelas: "aku" | "lawan"; children?: ReactNode }) {
  return (
    <div className={`arena-info ${kelas === "aku" ? "kiri" : "kanan"}`}>
      <b>{nama}</b>{children}
      <div className={`nyawa ${kelas}${n <= 30 ? " gawat" : ""}`}><span style={{ width: `${(n / HP) * 100}%` }} /><em>{n}</em></div>
    </div>
  );
}

const TEKS = { serang: "", kritis: "KRITIS!", tangkis: "TANGKIS BALIK!", kena: "", tertahan: "TERTAHAN!" };

/** Panggung tarung: HP, perisai, combo, angka serangan, guncangan. Semua keadaan dari `tarung` (murni); hanya hiasan bagi pembaca layar. */
export default function Arena({ jalur, tarung, musikNyala }: { jalur: string; tarung: Tarung; musikNyala: boolean }) {
  const { pengguna } = useApp();
  const { profil } = useProfil();
  const lawan = penantang(jalur);
  const panggung = useRef<HTMLDivElement>(null), aku = useRef<HTMLSpanElement>(null), bos = useRef<HTMLSpanElement>(null);
  const { aksi, sakti, combo } = tarung;
  const saktiLama = useRef(false);

  useEffect(() => { musik(musikNyala ? (sakti ? "sakti" : "tanding") : null); }, [musikNyala, sakti]);
  useEffect(() => () => musik(null), []);
  useEffect(() => {
    if (!aksi) return;
    const maju = (el: HTMLElement | null, arah: number) => gerak(el, [{ transform: "none" }, { transform: `translateX(${arah * 34}px)` }, { transform: "none" }], 320);
    const kilat = (el: HTMLElement | null) => gerak(el, [{ filter: "brightness(3) saturate(0)" }, { filter: "none" }, { filter: "brightness(3) saturate(0)" }, { filter: "none" }], 420, 4);
    if (aksi.jenis === "kena" || aksi.jenis === "tertahan") {
      maju(bos.current, -1); if (aksi.jenis === "kena") kilat(aku.current);
      guncang(panggung.current, aksi.jenis === "kena" ? 8 : 3);
      bunyi(aksi.tumbang ? "tumbang" : aksi.jenis);
    } else {
      maju(aku.current, 1); kilat(bos.current);
      if (aksi.jenis !== "serang" || aksi.menang) guncang(document.querySelector("main"), aksi.jenis === "kritis" ? 9 : 5);
      bunyi(aksi.menang ? "menang" : aksi.sakti && !saktiLama.current ? "sakti" : aksi.jenis);
    }
    saktiLama.current = aksi.sakti;
  }, [aksi]);

  const keAku = aksi?.jenis === "kena" || aksi?.jenis === "tertahan";
  return (
    <div className={`arena${sakti ? " sakti" : ""}`} data-testid="arena" data-bos={tarung.bos} data-aku={tarung.aku} data-combo={combo} data-ronde={tarung.ronde} data-aksi={aksi?.jenis ?? ""} aria-hidden="true">
      <div className="arena-dalam" ref={panggung}>
        <Px nama="candi" className="arena-latar" />
        <Bar nama={pengguna?.nama.split(" ")[0]} n={tarung.aku} kelas="aku">
          <span className="arena-perisai">{Array.from({ length: PERISAI_MAKS }, (_, i) => <i key={i} className={i < tarung.perisai ? "isi" : ""} />)}</span>
        </Bar>
        <Bar nama={lawan.nama} n={tarung.bos} kelas="lawan" />
        <span className="arena-ronde"><small>Ronde</small>{tarung.ronde}</span>
        <span className="arena-aku" ref={aku}><Px nama={gambarPakaian(profil?.avatar.pakaian ?? null)} /></span>
        <span className="arena-lawan" ref={bos}><Px nama={lawan.gambar} /></span>
        {combo > 0 && <span className="arena-combo" key={`c${combo}`}>{sakti ? <><b>SAKTI!</b> XP ×2</> : <><b>{combo}×</b> combo</>}</span>}
        {aksi && (
          <span className={`rusak ${aksi.jenis} ${keAku ? "ke-aku" : "ke-bos"}`} key={aksi.n}>
            {TEKS[aksi.jenis] && <small>{TEKS[aksi.jenis]}</small>}
            {aksi.rusak > 0 && `-${aksi.rusak}`}
          </span>
        )}
        <Percikan picu={aksi?.n ?? 0} x={keAku ? 0.2 : 0.8} y={0.6} jumlah={aksi?.jenis === "kritis" || aksi?.menang ? 46 : 20}
          warna={keAku ? ["#e0566a", "#ff9aa8", "#fff3d6"] : ["#f2b93b", "#ffe08a", "#fff3d6", "#ff8a3b"]} />
      </div>
    </div>
  );
}
