#!/usr/bin/env bash
# Uji skema + RLS di Postgres lokal sementara (tanpa Supabase). Pakai: bash supabase/uji-lokal.sh
set -euo pipefail
DIR=$(cd "$(dirname "$0")" && pwd)
# rekam_jawaban ditulis di dua berkas (proyek baru & migrasi): isinya harus sama.
blok() { sed -n '/^create or replace function public\.rekam_jawaban/,/^end \$\$;/p' "$1"; }
[ -n "$(blok "$DIR/skema.sql")" ] || { echo "rekam_jawaban tidak ditemukan di skema.sql"; exit 1; }
diff <(blok "$DIR/skema.sql") <(blok "$DIR/migrasi-02-server.sql") \
  || { echo "rekam_jawaban berbeda antara skema.sql dan migrasi-02-server.sql"; exit 1; }
TMP=$(mktemp -d /tmp/udcation-pg-XXXX); chmod 777 "$TMP"
BIN=/usr/lib/postgresql/16/bin
jalan() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$*"; else bash -c "$*"; fi; }
jalan "$BIN/initdb -D $TMP/data -A trust -U postgres >/dev/null"
jalan "$BIN/pg_ctl -D $TMP/data -o '-p 54329 -k $TMP -c listen_addresses=' -l $TMP/log -w start >/dev/null"
trap 'jalan "$BIN/pg_ctl -D $TMP/data -m immediate stop >/dev/null" || true' EXIT
P="psql -h $TMP -p 54329 -U postgres -v ON_ERROR_STOP=1 -q"
$P -f "$DIR/stub-auth-lokal.sql" >/dev/null
$P -f "$DIR/skema.sql" >/dev/null
# Meniru hak bawaan Supabase atas tabel baru di skema public (anon/authenticated/service_role mendapat semua).
$P -c "grant all on all tables in schema public to anon, authenticated, service_role; grant execute on function public.gabung_kelas(text) to authenticated;" >/dev/null
# Migrasi dijalankan lagi di atas skema yang sudah memuatnya: harus aman diulang (dan mencabut hak tulis HP seperti di jarak jauh).
PGOPTIONS="-c client_min_messages=warning" $P -f "$DIR/migrasi-02-server.sql" >/dev/null
HASIL=$($P -f "$DIR/uji-rls.sql" 2>&1 || true)
echo "$HASIL" | grep -E "NOTICE|ERROR|exception" || true
echo "$HASIL" | grep -q "RLS: LULUS" || { echo "RLS: GAGAL"; exit 1; }
