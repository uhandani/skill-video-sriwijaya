import { useEffect, useState, type ReactNode } from "react";
import { modulSimpul } from "../konten";
import Rumus from "../rumus/Rumus";

/** Tampilkan modul markdown (subset sederhana); bagian "Latihan bertahap" disembunyikan dari siswa. */
function render(md: string): ReactNode[] {
  const out: ReactNode[] = [];
  let lewati = false;
  const inline = (t: string) => t.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map((x, i) =>
    x.startsWith("**") ? <b key={i}><Rumus teks={x.slice(2, -2)} /></b> : <Rumus key={i} teks={x.startsWith("`") ? x.slice(1, -1) : x} />);
  md.split("\n").forEach((baris, i) => {
    if (baris.startsWith("## ")) lewati = baris.includes("Latihan bertahap");
    if (lewati || !baris.trim()) return;
    if (baris.startsWith("# ")) out.push(<h1 key={i}><Rumus teks={baris.slice(2)} /></h1>);
    else if (baris.startsWith("## ")) out.push(<h3 key={i}>{baris.slice(3)}</h3>);
    else if (baris.startsWith("> ")) out.push(<p key={i} className="redup">{inline(baris.slice(2))}</p>);
    else if (/^\d+\. /.test(baris)) out.push(<p key={i}>• {inline(baris.replace(/^\d+\. /, ""))}</p>);
    else out.push(<p key={i}>{inline(baris)}</p>);
  });
  return out;
}

export default function KartuModul({ simpul, children }: { simpul: string; children?: ReactNode }) {
  const [md, setMd] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let hidup = true;
    modulSimpul(simpul).then((m) => { if (hidup) setMd(m); }, () => { if (hidup) setMd(null); });
    return () => { hidup = false; };
  }, [simpul]);
  return (
    <section className="kartu modul">
      {md === undefined ? <p className="redup">Memuat modul…</p> : md ? render(md) : <p>Modul belum tersedia.</p>}
      {children}
    </section>
  );
}
