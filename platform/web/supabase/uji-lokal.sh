#!/usr/bin/env bash
# Uji skema + RLS di Postgres lokal sementara (tanpa Supabase). Pakai: bash supabase/uji-lokal.sh
set -euo pipefail
DIR=$(cd "$(dirname "$0")" && pwd)
# Fungsi atomik ditulis di dua berkas (proyek baru & migrasi): isinya harus sama.
blok() { sed -n "/^create or replace function public\.$1/,/^end \\\$\\\$;/p" "$2"; }
sama() {
  [ -n "$(blok "$1" "$DIR/skema.sql")" ] || { echo "$1 tidak ditemukan di skema.sql"; exit 1; }
  diff <(blok "$1" "$DIR/skema.sql") <(blok "$1" "$DIR/$2") \
    || { echo "$1 berbeda antara skema.sql dan $2"; exit 1; }
}
sama rekam_jawaban migrasi-02-server.sql
sama terapkan_aksi migrasi-03-game.sql
TMP=$(mktemp -d /tmp/udcation-pg-XXXX); chmod 777 "$TMP"
BIN=/usr/lib/postgresql/16/bin
jalan() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$*"; else bash -c "$*"; fi; }
jalan "$BIN/initdb -D $TMP/data -A trust -U postgres >/dev/null"
jalan "$BIN/pg_ctl -D $TMP/data -o '-p 54329 -k $TMP -c listen_addresses=' -l $TMP/log -w start >/dev/null"
trap 'jalan "$BIN/pg_ctl -D $TMP/data -m immediate stop >/dev/null" || true' EXIT
PSQL="psql -h $TMP -p 54329 -U postgres -v ON_ERROR_STOP=1 -q"
GAME="public.terapkan_aksi(jsonb); drop table if exists public.bangunan_milik, public.avatar, public.titah_klaim, public.event_klaim"

# siapkan <db> <baru|lama>: baru = skema.sql (proyek baru); lama = skema sebelum migrasi-03 (tabel game dibuang),
# lalu migrasi-03 diterapkan. Keduanya diakhiri migrasi-02 & -03 sekali lagi: harus aman diulang.
siapkan() {
  $PSQL -d postgres -c "create database $1" >/dev/null
  local P="$PSQL -d $1"
  $P -f "$DIR/stub-auth-lokal.sql" >/dev/null
  PGOPTIONS="-c client_min_messages=warning" $P -f "$DIR/skema.sql" >/dev/null
  # Meniru hak bawaan Supabase atas tabel baru di skema public (anon/authenticated/service_role mendapat semua).
  $P -c "grant all on all tables in schema public to anon, authenticated, service_role; grant execute on function public.gabung_kelas(text) to authenticated;" >/dev/null
  if [ "$2" = lama ]; then
    $P -c "drop function $GAME" >/dev/null
    PGOPTIONS="-c client_min_messages=warning" $P -f "$DIR/migrasi-03-game.sql" >/dev/null
  fi
  # Migrasi dijalankan lagi di atas skema yang sudah memuatnya: harus aman diulang (dan mencabut hak tulis HP seperti di jarak jauh).
  PGOPTIONS="-c client_min_messages=warning" $P -f "$DIR/migrasi-02-server.sql" >/dev/null
  PGOPTIONS="-c client_min_messages=warning" $P -f "$DIR/migrasi-03-game.sql" >/dev/null
}

uji() {
  local HASIL
  HASIL=$($PSQL -d "$1" -f "$DIR/uji-rls.sql" 2>&1 || true)
  echo "$HASIL" | grep -E "NOTICE|ERROR|exception" | sed "s/^/[$1] /" || true
  echo "$HASIL" | grep -q "RLS: LULUS" || { echo "RLS: GAGAL ($1)"; exit 1; }
}

# Aksi serentak siswa yang sama: sesi 1 memegang transaksi terbuka setelah terapkan_aksi, sesi 2 harus menunggu
# lalu melihat hasil sesi 1 → tepat satu 'ok'. Dua klaim titah sama → ok + sudah; dua bangunan yang sama-sama
# menghabiskan bata → ok + kurang.
serentak() {
  local P="$PSQL -d $1 -At" C=00000000-0000-0000-0000-0000000000b3 a b
  $P -c "update dompet set bata = 10 where siswa_id = '$C'" >/dev/null
  aksi() { echo "select terapkan_aksi(jsonb_build_object('siswaId', '$C', 'perubahan', '$1'::jsonb))"; }
  dua() {
    $P -c "begin" -c "set local role service_role" -c "$(aksi "$1")" -c "select pg_sleep(0.7)" -c "commit" \
      | grep -v '^$' | head -1 > "$TMP/s1" &
    sleep 0.25
    $P -c "set role service_role" -c "$(aksi "$2")" | grep -v '^$' > "$TMP/s2"
    wait
    sort "$TMP/s1" "$TMP/s2" | tr '\n' ' '
  }
  a=$(dua '{"biaya":{},"tambah":{"xp":5},"titah":{"tanggal":"2027-01-02","id":"benar-5"}}' \
          '{"biaya":{},"tambah":{"xp":5},"titah":{"tanggal":"2027-01-02","id":"benar-5"}}')
  [ "$a" = "ok sudah " ] || { echo "SERENTAK GAGAL ($1): klaim titah ganda → $a"; exit 1; }
  b=$(dua '{"biaya":{"bata":10},"tambah":{},"bangunan":{"id":"candi","level":1,"petak":4}}' \
          '{"biaya":{"bata":10},"tambah":{},"bangunan":{"id":"pura","level":1,"petak":5}}')
  [ "$b" = "kurang ok " ] || { echo "SERENTAK GAGAL ($1): dua bangunan → $b"; exit 1; }
  [ "$($P -c "select row(xp, bata)::text from dompet where siswa_id = '$C'")" = "(8,0)" ] \
    || { echo "SERENTAK GAGAL ($1): dompet $($P -c "select row(d.*)::text from dompet d where siswa_id = '$C'")"; exit 1; }
  echo "[$1] SERENTAK: LULUS"
}

siapkan baru baru
siapkan lama lama
uji baru
uji lama
serentak baru
echo "RLS: LULUS"
