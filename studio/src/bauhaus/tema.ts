import { continueRender, delayRender, staticFile } from "remotion";

/**
 * Gaya "Bauhaus" UDcation (teaser Ruang Semesta Part 1):
 * kertas krem bergaris, blok biru, lingkaran hijau, kotak kuning, segitiga tinta,
 * kartu putih berbingkai tinta dengan bayangan tegas, maskot pixel hijau.
 */
export const B = {
  kertas: "#F7F5F1",
  garis: "#E6E2DA",
  putih: "#FFFFFF",
  biru: "#2237C9",
  kuning: "#F3DF4B",
  hijau: "#0C9D78",
  hijauTua: "#08795C",
  tinta: "#1B1F3B",
  abu: "#9EA3B5",
  abuMuda: "#EEEDF0",
  merah: "#E0675A",
};

const FONTS = [
  { family: "UD Jakarta", file: "fonts/PlusJakartaSans-latin.woff2", style: "normal" },
  { family: "UD Jakarta", file: "fonts/PlusJakartaSans-latin-italic.woff2", style: "italic" },
];

if (typeof document !== "undefined") {
  const handle = delayRender("Memuat font Bauhaus");
  Promise.all(
    FONTS.map((f) => {
      const face = new FontFace(f.family, `url(${staticFile(f.file)}) format("woff2")`, { weight: "200 800", style: f.style });
      document.fonts.add(face);
      return face.load();
    }),
  )
    .then(() => continueRender(handle))
    .catch((e) => {
      console.error(e);
      continueRender(handle);
    });
}

export const jakarta = '"UD Jakarta", "Plus Jakarta Sans", "Helvetica Neue", Arial, sans-serif';
export const monoB = '"UD Plex", "IBM Plex Mono", Menlo, monospace';
