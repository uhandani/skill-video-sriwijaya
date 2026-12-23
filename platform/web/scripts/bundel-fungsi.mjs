// Bundel Edge Function `udcation`: platform/server/entriFungsi.ts → supabase/functions/udcation/index.ts.
// Berkas JSON konten (peta, pola, hadiah, dst.) ikut disisipkan. Import `npm:` dibiarkan untuk Deno.
import { build } from "esbuild";
import { statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const web = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const masuk = resolve(web, "../server/entriFungsi.ts");
// Argumen opsional = tujuan lain (dipakai cek-bundel.mjs).
const keluar = resolve(process.argv[2] ?? resolve(web, "supabase/functions/udcation/index.ts"));

await build({
  entryPoints: [masuk],
  outfile: keluar,
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  minify: true,
  external: ["npm:*"],
  banner: { js: "// BERKAS HASIL BUNDEL - jangan diedit. Bangun ulang: cd platform/web && npm run bundel-fungsi" },
  legalComments: "none",
  logLevel: "info",
});
console.log(`bundel-fungsi: ${keluar} (${statSync(keluar).size} bita)`);
