import { describe, expect, it } from "vitest";
import { tangani, type DepsFungsi } from "../server/fungsi";
import { gudangMemori } from "../server/gudangMemori";

function siapkan(kelas: string | null = "kelas-1") {
  const g = gudangMemori();
  g.catatSiswa({ siswaId: "siswa-1", nama: "Uji Coba Panjang", kelasId: "kelas-1" });
  g.catatSiswa({ siswaId: "siswa-9", nama: "Kelas Lain", kelasId: "kelas-2" });
  const deps: DepsFungsi = {
    ambilPengguna: async (t) => (t === "token-1" ? { id: "siswa-1" } : null), gudang: g, kelasId: async () => kelas,
    opsiInti: { sekarang: () => Date.parse("2026-12-24T03:00:00Z"), acak: () => 0.5 },
  };
  return (metode: string, jalur: string, token = "token-1") =>
    tangani(new Request(`https://x.supabase.co/functions/v1/udcation${jalur}`, { method: metode, headers: { authorization: `Bearer ${token}` }, body: metode === "POST" ? "{}" : undefined }), deps);
}

describe("rute duel & klasemen", () => {
  it("perlu masuk", async () => {
    const p = siapkan();
    expect((await p("GET", "/klasemen", "palsu")).status).toBe(401);
    expect((await p("POST", "/duel", "palsu")).status).toBe(401);
  });
  it("klasemen hanya sekelas dan nama dipendekkan", async () => {
    const r = await siapkan()("GET", "/klasemen");
    expect(r.status).toBe(200);
    const k = await r.json();
    expect(k.minggu).toHaveLength(1);
    expect(k.minggu[0]).toMatchObject({ saya: true, peringkat: 1, nilai: 0 });
    expect(JSON.stringify(k)).not.toMatch(/Kelas Lain|Panjang|siswa-/);
  });
  it("duel mengirim soal tanpa kunci", async () => {
    const r = await siapkan()("POST", "/duel");
    expect(r.status).toBe(200);
    expect(JSON.stringify(await r.json())).not.toMatch(/kunci|seed|templat/i);
  });
  it("metode salah → 404", async () => {
    expect((await siapkan()("GET", "/duel")).status).toBe(404);
  });
});
