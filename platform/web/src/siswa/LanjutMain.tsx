import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useApp } from "../konteks";
import { tujuanMain } from "../latihan";

/** Tombol "Main": langsung ke latihan berikut; jalur yang belum dites diarahkan ke Tes Pondasi. */
export default function LanjutMain() {
  const { data } = useApp();
  const [ke, setKe] = useState<string | null>(null);
  useEffect(() => { void data.statusSaya().catch(() => ({})).then((s) => setKe(tujuanMain(s).ke)); }, [data]);
  return ke ? <Navigate to={ke} replace /> : <p className="redup">Memuat…</p>;
}
