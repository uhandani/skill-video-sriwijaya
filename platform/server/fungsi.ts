// Router HTTP murni untuk Edge Function `udcation`: tangani(Request, deps) → Response.
// Tanpa Deno/Node/supabase-js: semua yang bergantung lingkungan masuk lewat `deps` (lihat entriFungsi.ts).
import type { Gudang } from "./gudang";
import { buatInti } from "./inti";

export type DepsFungsi = {
  /** Token JWT → pengguna; null bila tak sah. */
  ambilPengguna(token: string): Promise<{ id: string } | null>;
  gudang: Gudang;
  /** Kelas siswa; null bila bukan siswa (inti menolak dengan `bukan-siswa`). */
  kelasId(siswaId: string): Promise<string | null>;
  opsiInti?: Parameters<typeof buatInti>[1];
};

const ORIGIN_SAH = ["https://udcation.vercel.app", "http://localhost:5173"];
const MAKS_BODY = 64 * 1024;

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin");
  const h: Record<string, string> = { vary: "Origin" };
  if (origin && ORIGIN_SAH.includes(origin)) {
    h["access-control-allow-origin"] = origin;
    h["access-control-allow-headers"] = "authorization, content-type, apikey, x-client-info";
    h["access-control-allow-methods"] = "GET, POST, OPTIONS";
    h["access-control-max-age"] = "86400";
  }
  return h;
}

const json = (req: Request, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "content-type": "application/json; charset=utf-8" } });
const galat = (req: Request, status: number, kode: string) => json(req, status, { galat: kode });

class Masukan extends Error {}
const tolak = (kode: string): never => { throw new Masukan(kode); };
const teksWajib = (x: unknown, nama: string): string => (typeof x === "string" && x.length > 0 && x.length <= 200 ? x : tolak(`${nama}-tidak-valid`));

async function bacaBody(req: Request): Promise<Record<string, unknown>> {
  const mentah = await req.text();
  if (mentah.length > MAKS_BODY) tolak("terlalu-besar");
  let x: unknown;
  try { x = JSON.parse(mentah); } catch { return tolak("json-rusak"); }
  return x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : tolak("json-rusak");
}

export async function tangani(req: Request, deps: DepsFungsi): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });

  const url = new URL(req.url);
  // Dipanggil sebagai /udcation/<rute> (atau /functions/v1/udcation/<rute> di belakang gerbang).
  const rute = url.pathname.replace(/^.*?\/udcation(?=\/|$)/, "").replace(/\/+$/, "");
  const ada = (m: string, r: string) => req.method === m && rute === r;
  if (!ada("GET", "/dompet") && !ada("GET", "/profil") && !ada("GET", "/klasemen") && !ada("POST", "/duel") && !ada("POST", "/soal") && !ada("POST", "/jawab")
    && !ada("POST", "/diagnostik") && !ada("POST", "/aksi"))
    return galat(req, 404, "rute-tak-dikenal");

  const auth = req.headers.get("authorization") ?? "";
  const token = /^Bearer\s+(.+)$/i.exec(auth)?.[1]?.trim();
  if (!token) return galat(req, 401, "belum-masuk");

  try {
    const pengguna = await deps.ambilPengguna(token);
    if (!pengguna?.id) return galat(req, 401, "belum-masuk");
    const inti = buatInti(deps.gudang, deps.opsiInti);
    const siswa = { id: pengguna.id, kelasId: (await deps.kelasId(pengguna.id)) ?? "" };
    const hasil = (x: unknown) => (x && typeof x === "object" && "galat" in x ? galat(req, 400, String((x as { galat: unknown }).galat)) : json(req, 200, x));

    if (ada("GET", "/dompet")) return json(req, 200, await deps.gudang.dompet(pengguna.id));
    // Tanggal selalu dari jam server; tidak ada masukan klien yang diteruskan.
    if (ada("GET", "/profil")) return json(req, 200, await inti.profil(siswa));

    if (ada("GET", "/klasemen")) return hasil(await inti.klasemen(siswa));
    if (rute === "/duel") return hasil(await inti.duelMulai(siswa));

    const b = await bacaBody(req);
    if (rute === "/aksi") return hasil(await inti.aksi(siswa, b));
    if (rute === "/soal") {
      const mode = b.mode === "latihan" || b.mode === "langkah" ? b.mode : tolak("mode-tidak-valid");
      return hasil(await inti.soalBaru(siswa, teksWajib(b.simpul, "simpul"), mode));
    }
    if (rute === "/diagnostik") return hasil(await inti.diagnostikMulai(siswa, teksWajib(b.jalur, "jalur")));

    // /jawab
    const soalId = teksWajib(b.soalId, "soalId");
    const detik = typeof b.detik === "number" && Number.isFinite(b.detik) ? b.detik : tolak("detik-tidak-valid");
    if (b.teks !== undefined && typeof b.teks !== "string") tolak("teks-tidak-valid");
    if (b.langkah !== undefined && !(Array.isArray(b.langkah) && b.langkah.every((x) => typeof x === "string"))) tolak("langkah-tidak-valid");
    return hasil(await inti.jawab(siswa, soalId, { teks: b.teks as string | undefined, langkah: b.langkah as string[] | undefined }, detik));
  } catch (e) {
    if (e instanceof Masukan) return galat(req, 400, e.message);
    console.error("udcation: galat tak terduga", e); // rincian hanya di log server
    return galat(req, 500, "galat-server");
  }
}
