// Layanan produksi: memanggil Edge Function `udcation` di Supabase.
import { GalatLayanan } from "../sinyal";
import type { Layanan, ProfilGame } from "./layanan";

/**
 * `url` = VITE_SUPABASE_URL, `kunci` = kunci anon/publishable (header `apikey`), `token` = access token sesi pengguna.
 * 4xx → GalatLayanan (jawaban pasti, tidak diulang); 408, 429, 5xx & galat jaringan → Error biasa (penjaga sinyal mengulang).
 * 200 yang isinya bukan JSON → GalatLayanan "balasan-tak-sah" (dilempar, tidak diulang).
 */
export function layananServer(url: string, kunci: string, token: () => Promise<string | null>, ambil: typeof fetch = (...a) => fetch(...a)): Layanan {
  const dasar = `${url.replace(/\/+$/, "")}/functions/v1/udcation`;

  async function panggil<T>(metode: "GET" | "POST", rute: string, body?: unknown): Promise<T> {
    const t = await token();
    if (!t) throw new GalatLayanan(401, "belum-masuk");
    const r = await ambil(`${dasar}${rute}`, {
      method: metode,
      headers: { authorization: `Bearer ${t}`, apikey: kunci, ...(body === undefined ? {} : { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (r.ok) {
      const teks = await r.text(); // putus di tengah badan → Error jaringan → diulang
      try { return JSON.parse(teks) as T; } catch { throw new GalatLayanan(r.status, "balasan-tak-sah"); }
    }
    if (r.status >= 500 || r.status === 408 || r.status === 429) throw new Error(`server ${r.status}`);
    const isi = (await r.json().catch(() => null)) as { galat?: unknown } | null;
    throw new GalatLayanan(r.status, typeof isi?.galat === "string" ? isi.galat : `http-${r.status}`);
  }

  return {
    soalBaru: (simpul, mode) => panggil("POST", "/soal", { simpul, mode }),
    jawab: (soalId, isi, detik) => panggil("POST", "/jawab", { soalId, ...isi, detik }),
    diagnostikMulai: (jalur) => panggil("POST", "/diagnostik", { jalur }),
    duelMulai: () => panggil("POST", "/duel", {}),
    klasemen: () => panggil("GET", "/klasemen"),
    dompet: () => panggil("GET", "/dompet"),
    profil: () => panggil("GET", "/profil"),
    aksi: async (a) => (await panggil<{ profil: ProfilGame }>("POST", "/aksi", a)).profil,
  };
}
