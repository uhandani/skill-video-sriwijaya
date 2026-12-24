// Gambar pixel (src/aset/piksel) & pemetaan id isi game → gambar. Id tanpa gambar memakai cadangan yang netral.
const berkas = import.meta.glob("../aset/piksel/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const url: Record<string, string> = Object.fromEntries(Object.entries(berkas).map(([k, v]) => [k.split("/").pop()!.replace(".png", ""), v]));

export const gambar = (nama: string): string => url[nama] ?? "";
export const adaGambar = (nama: string): boolean => nama in url;

const PAKAIAN: Record<string, string> = {
  beskap: "baju-blangkon", "baju-kurung": "baju-kurung", ulos: "baju-ulos", "baju-bodo": "baju-bodo",
  "payas-agung": "baju-udeng", "kebaya-kartini": "baju-kebaya",
};
/** Pakaian baru yang belum digambar memakai sosok netral; layar menambahkan ikonnya. */
export const gambarPakaian = (id: string | null): string => (id && PAKAIAN[id]) || "baju-songkok";
export const pakaianDigambar = (id: string): boolean => id in PAKAIAN;

/** Tokoh baru yang belum digambar tampil sebagai mahkota. */
export const gambarTokoh = (id: string): string => (adaGambar(id) ? id : "mahkota");
/** Peninggalan memakai gambar bernama sama dengan id-nya; dua yang lama punya nama berkas sendiri. */
const PENINGGALAN: Record<string, string> = { "prasasti-yupa": "yupa", "kitab-negarakertagama": "lontar" };
export const gambarPeninggalan = (id: string): string => PENINGGALAN[id] ?? (adaGambar(id) ? id : "yupa");

const PENANTANG: Record<string, { gambar: string; nama: string }> = {
  J07: { gambar: "malahayati", nama: "Malahayati" },
  J12: { gambar: "gajah-mada", nama: "Gajah Mada" },
  J13: { gambar: "habibie", nama: "B.J. Habibie" },
};
/** Tokoh pendamping di panggung latihan sebuah jalur. */
export const penantang = (jalur: string) => PENANTANG[jalur] ?? { gambar: "sultan-agung", nama: "Sultan Agung" };
