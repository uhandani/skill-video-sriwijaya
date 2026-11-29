import type { Isyarat, LayarBaris, LayarKlip, SceneVO } from "../storyboard/types";

/** Bentuk latar Bauhaus (koordinat px kanvas 1080×1920). */
export type Bentuk = {
  jenis: "kotakBiru" | "bulatHijau" | "kotakKuning" | "segitiga";
  x: number;
  y: number;
  w: number;
  h?: number;
  /** dari mana bentuk meluncur masuk */
  dari?: "kiri" | "kanan" | "atas" | "bawah";
};

/** Kartu sorotan (judul besar): kata dalam *bintang* jadi biru. */
export type Sorot = Isyarat & { kecil?: string; judul: string; sub?: string; at?: number; y?: number };

export type KartuAlur = Isyarat & { judul: string; ket?: string; warna?: "biru" | "hijau" | "kuning" | "tinta"; at?: number };
export type Tag = Isyarat & { teks: string; at?: number; warna?: "biru" | "hijau" | "kuning" };

export type BauhausScene = {
  id: string;
  durasi: number;
  narasi: string;
  tts?: string;
  transisi?: "none";
  vo?: SceneVO;
  /** chip bab di atas: nomor + label */
  bab?: { no: string; teks: string };
  bentuk?: Bentuk[];
  maskot?: { x: number; y: number; skala?: number; senang?: boolean; balok?: boolean };
  type: "layar" | "alur" | "penutup" | "sumber";
  props: {
    // layar
    judulJendela?: string;
    klip?: LayarKlip[];
    ketik?: { teks: string; at?: number; cps?: number; balasan?: LayarBaris[] };
    daftar?: { judul?: string; baris: LayarBaris[] };
    sorot?: Sorot[];
    chip?: Tag[];
    /** tinggi area jendela (px) — default 16:9 */
    jendelaY?: number;
    // alur
    kartu?: KartuAlur[];
    tag?: Tag[];
    // penutup
    profil?: { nama: string; bio: string[]; statistik: [string, string][] };
    pengingat?: Isyarat & { kecil: string; teks: string; at?: number };
    momen?: (Isyarat & { nama: "ikuti"; at?: number })[];
    // sumber
    daftarSumber?: string[];
    catatan?: string;
  };
};

export type BauhausStoryboard = {
  id: string;
  judul: string;
  gaya: "bauhaus";
  pilar: "Ruang Hitung" | "Ruang Semesta" | "Ruang Nusantara" | "Fakta Unik";
  handle?: string;
  kpd?: number;
  sumber: string[];
  /** thumbnail: hook (kata *bintang* = biru), pita kuning, gambar layar (path public/) */
  thumbnail?: { hook: string; sub: string; gambar: string };
  scenes: BauhausScene[];
};
