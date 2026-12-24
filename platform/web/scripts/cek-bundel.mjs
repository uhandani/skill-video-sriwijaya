// Gagal bila supabase/functions/udcation/index.ts tidak sama dengan hasil bundel sumber sekarang.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const skrip = dirname(fileURLToPath(import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), "udcation-bundel-"));
let sama = false;
try {
  const baru = join(tmp, "index.ts");
  execFileSync(process.execPath, [join(skrip, "bundel-fungsi.mjs"), baru], { stdio: "pipe" });
  sama = readFileSync(baru).equals(readFileSync(resolve(skrip, "../supabase/functions/udcation/index.ts")));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
if (!sama) {
  console.error("Bundel fungsi usang: jalankan npm run bundel-fungsi");
  process.exit(1);
}
console.log("cek-bundel: bundel fungsi sesuai sumber");
