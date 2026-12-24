/**
 * Penjaga urutan permintaan: `mulai()` menandai permintaan baru dan mengembalikan `masihTerbaru()`.
 * Jawaban yang datang terlambat (sudah ada permintaan lebih baru) diabaikan pemanggil.
 */
export function buatUrutan() {
  let n = 0;
  return {
    mulai(): () => boolean { const id = ++n; return () => id === n; },
    /** Batalkan semua permintaan yang sedang jalan (mis. saat layar ditutup). */
    batal(): void { n++; },
  };
}
