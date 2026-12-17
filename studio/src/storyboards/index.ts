import type { Storyboard } from "../storyboard/types";
import pythagoras from "./pythagoras-345.json";
import parabola from "./gerak-parabola-45.json";
import asalUsulX from "./asal-usul-x.json";
import bulan from "./bulan-tidak-jatuh.json";
import pinisi from "./pinisi-terapung.json";
import borobudur from "./borobudur-tanpa-semen.json";
import lambang1 from "./lambang-fisika-part1.json";
import lambang2 from "./lambang-fisika-part2.json";
import lambang3 from "./lambang-fisika-part3.json";
import lambang4 from "./lambang-fisika-part4.json";
import lambang5 from "./lambang-fisika-part5.json";
import lambang6 from "./lambang-fisika-part6.json";
import lambang7 from "./lambang-fisika-part7.json";
import pindahRuas1 from "./pindah-ruas-part1.json";
import pindahRuas2 from "./pindah-ruas-part2.json";
import pindahRuas3 from "./pindah-ruas-part3.json";
import jogloPuhti from "./joglo-puhti.json";

/**
 * Daftar semua video. Video baru = tambah file JSON di folder ini
 * lalu tambahkan satu baris import + entri di array ini.
 */
export const STORYBOARDS: Storyboard[] = [pythagoras as Storyboard, parabola as Storyboard, asalUsulX as Storyboard, bulan as Storyboard, pinisi as Storyboard, borobudur as Storyboard, lambang1 as Storyboard, lambang2 as Storyboard, lambang3 as Storyboard, lambang4 as Storyboard, lambang5 as Storyboard, lambang6 as Storyboard, lambang7 as Storyboard, pindahRuas1 as Storyboard, pindahRuas2 as Storyboard, pindahRuas3 as Storyboard, jogloPuhti as Storyboard];
