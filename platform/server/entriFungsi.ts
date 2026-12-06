// Titik masuk Edge Function (Deno). SATU-SATUNYA berkas yang menyentuh Deno, Deno.env, dan supabase-js.
// Dikecualikan dari tsconfig (tipe Deno tak ada di sini); dibundel oleh web/scripts/bundel-fungsi.mjs.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { tangani } from "./fungsi";
import { buatGudangSupabase, type KlienDb } from "./gudangSupabase";

declare const Deno: {
  env: { get(k: string): string | undefined };
  serve(h: (req: Request) => Response | Promise<Response>): unknown;
};

const url = Deno.env.get("SUPABASE_URL");
const kunciServer = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !kunciServer) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diset");

const klien = createClient(url, kunciServer, { auth: { persistSession: false, autoRefreshToken: false } });
const gudang = buatGudangSupabase(klien as unknown as KlienDb);

Deno.serve((req) =>
  tangani(req, {
    gudang,
    kelasId: (id) => gudang.kelasId(id),
    ambilPengguna: async (token) => {
      const { data, error } = await klien.auth.getUser(token);
      return error || !data.user ? null : { id: data.user.id };
    },
  }),
);
