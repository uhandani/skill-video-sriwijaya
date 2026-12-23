import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import HadiahChip from "../src/siswa/HadiahChip";

const teks = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("HadiahChip", () => {
  it("XP, material, dan kepingan kerajaan", () => {
    const t = teks(renderToStaticMarkup(h(HadiahChip, { hadiah: { xp: 40, bintang: 1, material: { bata: 6 } }, kepingKerajaan: "sriwijaya" })));
    expect(t).toContain("+40 XP");
    expect(t).toContain("+6 bata");
    expect(t).toContain("🧩 +1 kepingan misteri Sriwijaya");
  });
  it("hasil lama tanpa kepingKerajaan → tanpa chip kepingan", () => {
    const t = teks(renderToStaticMarkup(h(HadiahChip, { hadiah: { xp: 10, bintang: 1, material: { kayu: 3 } } })));
    expect(t).toContain("+3 kayu");
    expect(t).not.toContain("kepingan");
  });
  it("tanpa hadiah → tidak tampil", () => {
    expect(renderToStaticMarkup(h(HadiahChip, { hadiah: { xp: 0, bintang: 0, material: {} }, kepingKerajaan: null }))).toBe("");
  });
});
