import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { gudangMemori, type GudangMemori } from "../../server/gudangMemori";
import { dataMemori } from "./data/memori";
import { dataSupabase } from "./data/supabase";
import { layananServer } from "./data/layananServer";
import type { Dompet, Klasemen, Layanan, LayananDemo, ProfilGame } from "./data/layanan";
import type { Data, Kelas, Pengguna } from "./data/tipe";
import { buatKendali, layananBersinyal, sekaliCoba } from "./sinyal";

export const DEMO_KODE = "KAWUNG7";

type Pilihan = { data: Data | null; demo: boolean; gudang?: GudangMemori; layanan?: Layanan };

function pilihData(): Pilihan {
  const q = new URLSearchParams(location.search);
  // Build pratinjau (npm run build:pratinjau): selalu demo siswa, tanpa query/sessionStorage.
  const paksa = import.meta.env.VITE_DEMO_PAKSA === "1";
  let demo = paksa;
  if (!paksa) try {
    if (q.get("demo") === "1") sessionStorage.setItem("udcation-demo", q.get("peran") === "guru" ? "guru" : "siswa");
    demo = !!sessionStorage.getItem("udcation-demo");
  } catch { demo = q.get("demo") === "1"; }
  if (demo) {
    const sebagaiGuru = !paksa && (q.get("peran") === "guru" || (() => { try { return sessionStorage.getItem("udcation-demo") === "guru"; } catch { return false; } })());
    const gudang = gudangMemori();
    const d = dataMemori({
      guruDiizinkan: ["guru-demo@udcation.id"],
      temanContoh: true,
      kelasAwal: [{ nama: "Kelas Demo", kode: DEMO_KODE, guruId: "demo-guru" }],
    }, gudang);
    if (sebagaiGuru) d._masukSebagai({ id: "demo-guru", nama: "Guru Demo", email: "guru-demo@udcation.id" });
    return { data: d, demo: true, gudang };
  }
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const kunci = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !kunci) return { data: null, demo: false };
  const d = dataSupabase(url, kunci);
  return { data: d, demo: false, layanan: layananServer(url, kunci, () => d.tokenAkses()) };
}

type Konteks = {
  data: Data; demo: boolean; pengguna: Pengguna | null; kelas: Kelas | null; siap: boolean;
  muatUlang(): Promise<void>;
  /** Layanan server (sudah dibungkus penjaga sinyal); null selama layanan demo dimuat. */
  layanan: Layanan | null;
  /** Khusus demo: contoh jawaban pola salah untuk soal ini. */
  contohPola?: (soalId: string) => Promise<string | null>;
  /** Profil game, satu percobaan tanpa lapisan sinyal (data latar lobby/peta); null selama layanan dimuat. */
  profilLatar: (() => Promise<ProfilGame>) | null;
  /** Klasemen kelas, satu percobaan tanpa lapisan sinyal (data latar lobby). */
  klasemenLatar: (() => Promise<Klasemen>) | null;
  dompet: Dompet | null;
  aturDompet(d: Dompet): void;
  /** Khusus build pratinjau: masuk sebagai guru demo (pengganti `?peran=guru`). */
  masukGuruDemo?: () => void;
};
const K = createContext<Konteks | null>(null);
export const useApp = () => { const k = useContext(K); if (!k) throw new Error("di luar penyedia"); return k; };

type Sinyal = {
  /** true selama ada panggilan server yang menunggu sinyal. */
  putus: boolean;
  /** true bila sudah terlalu lama putus: tawarkan jalan keluar. */
  menyerah: boolean;
  cobaLagi(): void;
  tinggalkan(): void;
};
const SinyalK = createContext<Sinyal>({ putus: false, menyerah: false, cobaLagi: () => {}, tinggalkan: () => {} });
export const useSinyal = () => useContext(SinyalK);

export function PenyediaApp({ children }: { children: ReactNode }) {
  const [pilihan] = useState(pilihData);
  const { data, demo } = pilihan;
  const [pengguna, setPengguna] = useState<Pengguna | null>(null);
  const [kelas, setKelas] = useState<Kelas | null>(null);
  const [siap, setSiap] = useState(false);
  const [mentah, setMentah] = useState<Layanan | LayananDemo | null>(pilihan.layanan ?? null);
  const [nPutus, setNPutus] = useState(0);
  const [nMenyerah, setNMenyerah] = useState(0);
  const [kendali] = useState(buatKendali);
  const [dompet, setDompet] = useState<Dompet | null>(null);

  // Demo: server palsu (templat + kunci) dimuat terpisah supaya tidak masuk chunk utama produksi.
  useEffect(() => {
    const { gudang } = pilihan;
    if (!gudang || !data) return;
    let hidup = true;
    void import("./data/layananDemo").then(({ layananDemo }) => {
      if (!hidup) return;
      const l = layananDemo(gudang, async () => {
        const p = await data.pengguna();
        const k = p?.peran === "siswa" ? await data.kelasSaya() : null;
        return p ? { id: p.id, kelasId: k?.id ?? "" } : null;
      });
      setMentah(l);
    });
    return () => { hidup = false; };
  }, [pilihan, data]);

  const saatPutus = useCallback((b: boolean) => setNPutus((n) => Math.max(0, n + (b ? 1 : -1))), []);
  const saatMenyerah = useCallback((b: boolean) => setNMenyerah((n) => Math.max(0, n + (b ? 1 : -1))), []);
  const layanan = useMemo(
    () => (mentah ? layananBersinyal(mentah, saatPutus, { saatMenyerah, kendali }) : null),
    [mentah, saatPutus, saatMenyerah, kendali],
  );
  const profilLatar = useMemo(() => (mentah ? () => sekaliCoba(() => mentah.profil()) : null), [mentah]);
  const klasemenLatar = useMemo(() => (mentah ? () => sekaliCoba(() => mentah.klasemen()) : null), [mentah]);
  const contohPola = useMemo(() => (mentah && "contohPola" in mentah ? (id: string) => mentah.contohPola(id) : undefined), [mentah]);

  const muatUlang = useCallback(async () => {
    if (!data) return;
    const p = await data.pengguna().catch(() => null);
    setPengguna(p);
    setKelas(p?.peran === "siswa" ? await data.kelasSaya().catch(() => null) : null);
    setSiap(true);
  }, [data]);

  useEffect(() => { void muatUlang(); }, [muatUlang]);
  useEffect(() => {
    setDompet(null);
    if (!layanan || pengguna?.peran !== "siswa" || !kelas) return;
    let hidup = true;
    layanan.dompet().then((d) => { if (hidup) setDompet(d); }, () => { /* dompet hanya hiasan kepala */ });
    return () => { hidup = false; };
  }, [layanan, pengguna, kelas]);

  if (!data) return (
    <div className="kartu">
      <h2>Belum terhubung ke server</h2>
      <p>Aplikasi ini belum disambungkan ke database. Coba <a href="/?demo=1">mode demo</a>.</p>
    </div>
  );

  const masukGuruDemo = import.meta.env.VITE_DEMO_PAKSA === "1" && "_masukSebagai" in data
    ? () => (data as Data & { _masukSebagai(p: Omit<Pengguna, "peran">): void })._masukSebagai({ id: "demo-guru", nama: "Guru Demo", email: "guru-demo@udcation.id" })
    : undefined;
  const nilai: Konteks = { data, demo, pengguna, kelas, siap, muatUlang, layanan, profilLatar, klasemenLatar, contohPola, dompet, aturDompet: setDompet, masukGuruDemo };
  return (
    <K.Provider value={nilai}>
      <SinyalK.Provider value={{ putus: nPutus > 0, menyerah: nMenyerah > 0, cobaLagi: kendali.cobaLagi, tinggalkan: kendali.tinggalkan }}>
        {children}
      </SinyalK.Provider>
    </K.Provider>
  );
}
