-- Uji keamanan (RLS). Jalankan setelah skema.sql. Gagal = RAISE EXCEPTION; semua lulus = NOTICE 'RLS: LULUS'.
\set ON_ERROR_STOP on
insert into guru_diizinkan values ('guru1@uji.id'), ('guru2@uji.id'), ('guru3@uji.id');
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'guru1@uji.id', '{"full_name":"Guru Satu"}', '{"provider":"google"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'GURU2@uji.id', '{"full_name":"Guru Dua"}', '{"provider":"google"}'),
  -- daftar lewat email/password memakai email guru: TIDAK boleh jadi guru
  ('00000000-0000-0000-0000-0000000000a3', 'guru3@uji.id', '{}', '{"provider":"email"}');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000b1', 'a@uji.id', '{"full_name":"Siswa A"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'b@uji.id', '{"name":"Siswa B"}'),
  ('00000000-0000-0000-0000-0000000000b3', 'c@uji.id', '{}');

do $$ begin
  if (select peran from profil where id = '00000000-0000-0000-0000-0000000000a2') <> 'guru' then raise exception 'email guru (huruf besar) tidak jadi guru'; end if;
  if (select peran from profil where id = '00000000-0000-0000-0000-0000000000b1') <> 'siswa' then raise exception 'siswa salah peran'; end if;
  if (select peran from profil where id = '00000000-0000-0000-0000-0000000000a3') <> 'siswa' then raise exception 'akun non-Google dengan email guru menjadi guru'; end if;
  if (select nama from profil where id = '00000000-0000-0000-0000-0000000000b2') <> 'Siswa B' then raise exception 'nama dari meta name'; end if;
end $$;

-- Guru 1 & 2 membuat kelas
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1"}';
insert into kelas (nama, kode, guru_id) values ('XI IPA 2', 'KAWUNG7', '00000000-0000-0000-0000-0000000000a1'); commit;
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2"}';
insert into kelas (nama, kode, guru_id) values ('X IPA 1', 'PARANG3', '00000000-0000-0000-0000-0000000000a2'); commit;

-- Siswa A & B bergabung ke kelas guru 1 dan menjawab
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1"}';
do $$ declare r jsonb; begin
  r := gabung_kelas('ZZZZZZZ'); if r->>'alasan' <> 'tidak-ada' then raise exception 'kode salah: %', r; end if;
  r := gabung_kelas('KAWUNG7'); if (r->>'ok')::bool is not true then raise exception 'gabung gagal: %', r; end if;
  r := gabung_kelas('KAWUNG7'); if r->>'alasan' <> 'sudah-punya-kelas' then raise exception 'gabung ganda: %', r; end if;
end $$;
commit;
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2"}';
select gabung_kelas('KAWUNG7');
commit;

-- Data awal jawaban/status ditulis server (bukan HP): di sini sebagai pemilik basis data.
insert into jawaban (id, siswa_id, kelas_id, mode, simpul, templat_id, seed, teks_jawaban, status, detik)
  select gen_random_uuid(), '00000000-0000-0000-0000-0000000000b1', id, 'latihan', 'J07-01', 'T-J07-01-A', 1, '1/2', 'benar', 5 from kelas where kode = 'KAWUNG7';
insert into status_simpul (siswa_id, simpul, status, sumber) values ('00000000-0000-0000-0000-0000000000b1', 'J07-01', 'bolong', 'diagnostik');
insert into jawaban (id, siswa_id, kelas_id, mode, simpul, templat_id, seed, teks_jawaban, status, detik)
  select '11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-0000000000b2', id, 'latihan', 'J07-01', 'T-J07-01-A', 2, '2/5', 'pola', 7 from kelas where kode = 'KAWUNG7';

-- Bantu uji: perintah (tulis atau baca) harus ditolak (izin ditolak / RLS) atau tidak mengenai baris mana pun.
create function public.uji_harus_ditolak(q text) returns void language plpgsql as $$
declare n int;
begin
  begin
    execute q;
    get diagnostics n = row_count;
  exception when insufficient_privilege then return;
  end;
  if n <> 0 then raise exception 'SEHARUSNYA DITOLAK (% baris): %', n, q; end if;
end $$;
grant execute on function public.uji_harus_ditolak(text) to anon, authenticated;

-- Siswa A: hanya melihat miliknya, tidak bisa jadi guru, tidak bisa buat kelas, tidak bisa menulis atas nama B
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1"}';
do $$ begin
  if (select count(*) from jawaban) <> 1 then raise exception 'A melihat jawaban siswa lain'; end if;
  if (select count(*) from profil) <> 1 then raise exception 'A melihat profil lain'; end if;
  if (select count(*) from status_simpul) <> 1 then raise exception 'A melihat status lain'; end if;
  if (select count(*) from kelas) <> 1 then raise exception 'A melihat kelas lain'; end if;
  update profil set peran = 'guru' where id = auth.uid();
  if (select peran from profil where id = auth.uid()) <> 'siswa' then raise exception 'A berhasil menjadi guru'; end if;
  begin
    insert into kelas (nama, kode, guru_id) values ('Palsu', 'QQQQQQ2', auth.uid());
    raise exception 'SEHARUSNYA GAGAL: siswa membuat kelas';
  exception when insufficient_privilege then null; end;
  begin
    insert into jawaban (id, siswa_id, kelas_id, mode, simpul, templat_id, seed, teks_jawaban, status, detik)
      select gen_random_uuid(), '00000000-0000-0000-0000-0000000000b2', id, 'latihan', 'J07-01', 'T', 1, 'x', 'benar', 1 from kelas;
    raise exception 'SEHARUSNYA GAGAL: menulis atas nama B';
  exception when insufficient_privilege then null; end;
  perform uji_harus_ditolak($q$update jawaban set teks_jawaban = 'curang' where id = '11111111-1111-1111-1111-111111111111'$q$);
  if (select count(*) from guru_diizinkan) <> 0 then raise exception 'A membaca daftar guru'; end if;
end $$;
commit;

-- Guru 1 melihat semua kelasnya; Guru 2 tidak melihat apa pun dari kelas guru 1
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1"}';
do $$ begin
  if (select count(*) from jawaban) <> 2 then raise exception 'guru1 tidak melihat 2 jawaban'; end if;
  if (select count(*) from profil where peran = 'siswa') <> 2 then raise exception 'guru1 tidak melihat 2 siswa'; end if;
  if (select count(*) from status_simpul) <> 1 then raise exception 'guru1 tidak melihat status'; end if;
  update kelas set aktif = false where kode = 'KAWUNG7';
end $$; commit;
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2"}';
do $$ begin
  if (select count(*) from jawaban) <> 0 then raise exception 'guru2 melihat jawaban kelas lain'; end if;
  if (select count(*) from profil) <> 1 then raise exception 'guru2 melihat profil lain'; end if;
  update kelas set aktif = true where kode = 'KAWUNG7';
  if (select aktif from kelas where kode = 'PARANG3') is not true then raise exception 'kelas sendiri hilang'; end if;
end $$; commit;

-- Siswa C: kelas nonaktif ditolak (dan guru2 tidak berhasil membukanya)
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b3"}';
do $$ declare r jsonb; begin
  r := gabung_kelas('KAWUNG7'); if r->>'alasan' <> 'nonaktif' then raise exception 'kelas nonaktif: %', r; end if;
end $$; commit;

-- Pengunjung tanpa login
begin; set local role anon;
do $$ begin
  if (select count(*) from jawaban) <> 0 or (select count(*) from profil) <> 0 or (select count(*) from kelas) <> 0 then raise exception 'anon melihat data'; end if;
  begin
    perform public.gabung_kelas('KAWUNG7');
    raise exception 'SEHARUSNYA GAGAL: anon memanggil gabung_kelas';
  exception when insufficient_privilege then null; end;
end $$; commit;

-- ═══ Server game: soal_aktif, sesi_diagnostik, dompet, rekam_jawaban ═══
-- Bantu uji: argumen rekam_jawaban persis seperti Gudang.rekam (kunci camelCase).
create function public.uji_p(soal uuid, siswa uuid, xp int, bata int, emas int, obor int, tgl text, st text) returns jsonb
language sql as $$
  select jsonb_build_object(
    'soalId', soal, 'siswaId', siswa, 'kelasId', a.kelas_id,
    'baris', jsonb_build_object('siswaId', siswa, 'kelasId', a.kelas_id, 'mode', 'latihan', 'simpul', 'J07-01',
      'templatId', 'T-J07-01-A', 'seed', 42, 'teksJawaban', '3/4', 'status', 'benar', 'polaId', null,
      'detik', 4.5, 'dibuat', tgl || 'T03:00:00.000Z'),
    'hasil', jsonb_build_object('status', 'benar', 'polaId', null, 'umpan', null, 'jatuhDi', null,
      'hadiah', jsonb_build_object('xp', xp, 'bintang', 1, 'material', jsonb_strip_nulls(jsonb_build_object('bata', nullif(bata, 0), 'emas', nullif(emas, 0)))),
      'dompet', '{}'::jsonb, 'lancar', false, 'remedi', false, 'berikut', null, 'ringkasan', null),
    -- dompetBaru sengaja berisi angka "basi" untuk penghitung: yang dipakai hanya apiObor & terakhirBelajar.
    'dompetBaru', jsonb_build_object('xp', 1, 'bintang', 1, 'bata', 1, 'kayu', 1, 'emas', 1, 'rempah', 1, 'songket', 1,
      'apiObor', obor, 'terakhirBelajar', tgl),
    'status', jsonb_build_array(jsonb_build_object('simpul', 'J07-01', 'status', st, 'sumber', 'latihan')))
  from anggota a where a.siswa_id = siswa
$$;
grant execute on function public.uji_p(uuid, uuid, int, int, int, int, text, text) to service_role;

-- Server (service_role) menyimpan soal aktif & sesi diagnostik
begin; set local role service_role;
insert into soal_aktif (id, siswa_id, templat_id, seed, simpul, mode) values
  ('22222222-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 'T-J07-01-A', 42, 'J07-01', 'latihan'),
  ('22222222-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000b1', 'T-J07-01-A', 43, 'J07-01', 'latihan'),
  ('22222222-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000b2', 'T-J07-01-A', 44, 'J07-01', 'latihan');
insert into sesi_diagnostik (id, siswa_id, jalur, state) values
  ('33333333-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 'J07', '{"versi":1}');
do $$ declare r text; begin
  r := rekam_jawaban(uji_p('22222222-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 30, 4, 0, 1, '2026-12-01', 'rapuh'));
  if r <> 'ok' then raise exception 'rekam pertama: %', r; end if;
  -- kirim ulang soal sama (hadiah lain) → sudah-dijawab, tidak ada yang berubah
  r := rekam_jawaban(uji_p('22222222-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 999, 99, 99, 9, '2026-12-09', 'kuasai'));
  if r <> 'sudah-dijawab' then raise exception 'rekam ganda: %', r; end if;
  if (select count(*) from jawaban where id = '22222222-0000-0000-0000-000000000001') <> 1 then raise exception 'jawaban ganda'; end if;
  if (select xp from dompet where siswa_id = '00000000-0000-0000-0000-0000000000b1') <> 30 then raise exception 'xp berubah saat rekam ganda'; end if;
  if (select status from status_simpul where siswa_id = '00000000-0000-0000-0000-0000000000b1' and simpul = 'J07-01') <> 'rapuh' then
    raise exception 'status berubah saat rekam ganda'; end if;
  -- soal lain → hadiah DITAMBAHKAN (bukan ditimpa), api obor & tanggal DISET dari dompetBaru
  r := rekam_jawaban(uji_p('22222222-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000b1', 12, 0, 5, 2, '2026-12-02', 'kuasai'));
  if r <> 'ok' then raise exception 'rekam soal kedua: %', r; end if;
  if (select row(xp, bintang, bata, kayu, emas, rempah, songket, api_obor, terakhir_belajar)::text from dompet
      where siswa_id = '00000000-0000-0000-0000-0000000000b1') <> '(42,2,4,0,5,0,0,2,2026-12-02)' then
    raise exception 'dompet salah: %', (select row(d.*)::text from dompet d where siswa_id = '00000000-0000-0000-0000-0000000000b1'); end if;
  if (select row(siswa_id, kelas_id = (select id from kelas where kode = 'KAWUNG7'), mode, simpul, templat_id, seed, teks_jawaban, status, pola_id, detik, dibuat)::text
      from jawaban where id = '22222222-0000-0000-0000-000000000002')
      <> '(00000000-0000-0000-0000-0000000000b1,t,latihan,J07-01,T-J07-01-A,42,3/4,benar,,4.5,"2026-12-02 03:00:00+00")' then
    raise exception 'baris jawaban salah: %', (select row(j.*)::text from jawaban j where id = '22222222-0000-0000-0000-000000000002'); end if;
  if (select row(status, sumber)::text from status_simpul where siswa_id = '00000000-0000-0000-0000-0000000000b1' and simpul = 'J07-01') <> '(kuasai,latihan)' then
    raise exception 'status simpul tidak diperbarui'; end if;
  if (select hasil->'hadiah'->>'xp' from soal_aktif where id = '22222222-0000-0000-0000-000000000002') <> '12' then raise exception 'hasil soal tidak tersimpan'; end if;
  r := rekam_jawaban(uji_p('22222222-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000b2', 7, 3, 0, 1, '2026-12-01', 'bolong'));
  if r <> 'ok' then raise exception 'rekam B: %', r; end if;
  -- soal yang tidak ada / bukan milik siswa itu → galat, bukan 'sudah-dijawab'
  begin
    r := rekam_jawaban(uji_p('22222222-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000b1', 1, 0, 0, 1, '2026-12-01', 'bolong'));
    raise exception 'SEHARUSNYA GAGAL: rekam soal milik siswa lain (%)', r;
  exception when no_data_found then null; end;
end $$;
commit;

-- Siswa A: hanya BACA miliknya (soal_aktif sama sekali tidak); semua tulis ke tabel server ditolak; tidak bisa memanggil rekam_jawaban
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1"}';
do $$ begin
  if (select count(*) from dompet) <> 1 then raise exception 'A tidak melihat tepat 1 dompet'; end if;
  if (select count(*) from dompet where siswa_id = '00000000-0000-0000-0000-0000000000b2') <> 0 then raise exception 'A melihat dompet B'; end if;
  -- soal_aktif hanya untuk server: templat_id + seed = kunci jawaban, tidak boleh terbaca HP
  perform uji_harus_ditolak($q$select templat_id, seed from soal_aktif where hasil is null$q$);
  perform uji_harus_ditolak($q$select * from soal_aktif$q$);
  if (select count(*) from sesi_diagnostik) <> 1 then raise exception 'A tidak melihat sesinya'; end if;
  perform uji_harus_ditolak($q$insert into dompet (siswa_id, xp) values (auth.uid(), 99999)$q$);
  perform uji_harus_ditolak($q$update dompet set xp = 99999$q$);
  perform uji_harus_ditolak($q$delete from dompet$q$);
  perform uji_harus_ditolak($q$insert into jawaban (id, siswa_id, kelas_id, mode, simpul, templat_id, seed, teks_jawaban, status, detik)
    values (gen_random_uuid(), auth.uid(), privat.kelas_saya(), 'latihan', 'J07-01', 'T', 1, 'x', 'benar', 1)$q$);
  perform uji_harus_ditolak($q$update jawaban set status = 'benar'$q$);
  perform uji_harus_ditolak($q$delete from jawaban$q$);
  perform uji_harus_ditolak($q$insert into status_simpul (siswa_id, simpul, status, sumber) values (auth.uid(), 'J07-02', 'kuasai', 'latihan')$q$);
  perform uji_harus_ditolak($q$update status_simpul set status = 'kuasai'$q$);
  perform uji_harus_ditolak($q$insert into soal_aktif (id, siswa_id, templat_id, seed, simpul, mode) values (gen_random_uuid(), auth.uid(), 'T', 1, 'J07-01', 'latihan')$q$);
  perform uji_harus_ditolak($q$update soal_aktif set hasil = null$q$);
  perform uji_harus_ditolak($q$insert into sesi_diagnostik (siswa_id, jalur, state) values (auth.uid(), 'J07', '{}')$q$);
  perform uji_harus_ditolak($q$update sesi_diagnostik set selesai = true$q$);
  begin
    perform rekam_jawaban('{}'::jsonb);
    raise exception 'SEHARUSNYA GAGAL: siswa memanggil rekam_jawaban';
  exception when insufficient_privilege then null; end;
end $$; commit;
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2"}';
do $$ begin
  if (select count(*) from dompet) <> 1 or (select xp from dompet) <> 7 then raise exception 'B tidak melihat dompetnya saja'; end if;
  if (select count(*) from sesi_diagnostik) <> 0 then raise exception 'B melihat sesi A'; end if;
  perform uji_harus_ditolak($q$select templat_id, seed from soal_aktif$q$);
end $$; commit;
begin; set local role anon;
do $$ begin
  if (select count(*) from dompet) <> 0 then raise exception 'anon melihat data server'; end if;
  perform uji_harus_ditolak($q$select templat_id, seed from soal_aktif$q$);
  begin
    perform rekam_jawaban('{}'::jsonb);
    raise exception 'SEHARUSNYA GAGAL: anon memanggil rekam_jawaban';
  exception when insufficient_privilege then null; end;
end $$; commit;

-- Guru tetap membaca jawaban kelasnya (2 awal + 3 dari rekam_jawaban); guru lain tidak
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1"}';
do $$ begin
  if (select count(*) from jawaban) <> 5 then raise exception 'guru1 tidak melihat 5 jawaban kelasnya'; end if;
  if (select count(*) from status_simpul) <> 2 then raise exception 'guru1 tidak melihat status 2 siswa'; end if;
end $$; commit;
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2"}';
do $$ begin
  if (select count(*) from jawaban) <> 0 then raise exception 'guru2 melihat jawaban kelas lain'; end if;
end $$; commit;

-- ═══ Game: bangunan_milik, avatar, titah_klaim, event_klaim, terapkan_aksi ═══
-- Bantu uji: argumen terapkan_aksi persis seperti Gudang.terapkanAksi (p = {siswaId, perubahan: PerubahanAksi}).
create function public.uji_aksi(siswa text, u jsonb) returns text language sql as $$
  select terapkan_aksi(jsonb_build_object('siswaId', siswa, 'perubahan', u))
$$;
grant execute on function public.uji_aksi(text, jsonb) to anon, authenticated, service_role;
create function public.uji_dompet(siswa text) returns text language sql as $$
  select row(xp, bintang, bata, kayu, emas, rempah, songket)::text from dompet where siswa_id = siswa::uuid
$$;
grant execute on function public.uji_dompet(text) to service_role;

-- A: dompet (42 xp, 2 bintang, bata 10, kayu 5, emas 5); C: belum punya dompet sama sekali.
update dompet set bata = 10, kayu = 5, emas = 5 where siswa_id = '00000000-0000-0000-0000-0000000000b1';
begin; set local role service_role;
do $$ declare
  a constant text := '00000000-0000-0000-0000-0000000000b1';
  b constant text := '00000000-0000-0000-0000-0000000000b2';
  c constant text := '00000000-0000-0000-0000-0000000000b3';
  r text;
begin
  -- bangun ok → dompet berkurang tepat sebesar biaya
  r := uji_aksi(a, '{"biaya":{"bata":4,"kayu":2},"tambah":{},"bangunan":{"id":"candi","level":1,"petak":0}}');
  if r <> 'ok' then raise exception 'bangun candi: %', r; end if;
  if uji_dompet(a) <> '(42,2,6,3,5,0,0)' then raise exception 'dompet setelah bangun: %', uji_dompet(a); end if;
  if (select row(level, petak)::text from bangunan_milik where siswa_id = a::uuid and bangunan = 'candi') <> '(1,0)' then
    raise exception 'bangunan candi tidak tersimpan'; end if;
  -- kirim ulang (ketuk ganda) → sudah, dompet tidak terpotong dua kali
  r := uji_aksi(a, '{"biaya":{"bata":4,"kayu":2},"tambah":{},"bangunan":{"id":"candi","level":1,"petak":0}}');
  if r <> 'sudah' then raise exception 'bangun ganda: %', r; end if;
  -- loncat level (1 → 3) → sudah
  r := uji_aksi(a, '{"biaya":{"bata":1},"tambah":{},"bangunan":{"id":"candi","level":3,"petak":0}}');
  if r <> 'sudah' then raise exception 'loncat level: %', r; end if;
  -- naik level ke bangunan yang belum ada → sudah
  r := uji_aksi(a, '{"biaya":{"bata":1},"tambah":{},"bangunan":{"id":"gapura","level":2,"petak":5}}');
  if r <> 'sudah' then raise exception 'naik bangunan yang belum ada: %', r; end if;
  if uji_dompet(a) <> '(42,2,6,3,5,0,0)' then raise exception 'dompet berubah saat sudah: %', uji_dompet(a); end if;
  -- petak bentrok → petak-terisi, tidak ada yang berubah
  r := uji_aksi(a, '{"biaya":{"bata":1},"tambah":{},"bangunan":{"id":"pura","level":1,"petak":0}}');
  if r <> 'petak-terisi' then raise exception 'petak bentrok: %', r; end if;
  -- biaya melebihi dompet → kurang, dompet & bangunan tidak berubah
  r := uji_aksi(a, '{"biaya":{"bata":1,"emas":99},"tambah":{},"bangunan":{"id":"pura","level":1,"petak":1}}');
  if r <> 'kurang' then raise exception 'biaya melebihi dompet: %', r; end if;
  if uji_dompet(a) <> '(42,2,6,3,5,0,0)' then raise exception 'dompet berubah saat petak-terisi/kurang: %', uji_dompet(a); end if;
  if exists (select 1 from bangunan_milik where siswa_id = a::uuid and bangunan = 'pura') then raise exception 'pura tersimpan padahal gagal'; end if;
  -- naik level 1 → 2 menghabiskan material tepat sampai 0
  r := uji_aksi(a, '{"biaya":{"bata":6,"kayu":3},"tambah":{},"bangunan":{"id":"candi","level":2,"petak":0}}');
  if r <> 'ok' then raise exception 'naik candi: %', r; end if;
  if uji_dompet(a) <> '(42,2,0,0,5,0,0)' then raise exception 'dompet setelah naik: %', uji_dompet(a); end if;
  if (select level from bangunan_milik where siswa_id = a::uuid and bangunan = 'candi') <> 2 then raise exception 'level candi tidak naik'; end if;
  r := uji_aksi(a, '{"biaya":{"bata":1},"tambah":{},"bangunan":{"id":"candi","level":2,"petak":0}}');
  if r <> 'sudah' then raise exception 'naik ganda: %', r; end if;

  -- klaim titah dua kali → ok lalu sudah, XP bertambah sekali
  r := uji_aksi(a, '{"biaya":{},"tambah":{"xp":10,"bata":2},"titah":{"tanggal":"2026-12-23","id":"benar-5"}}');
  if r <> 'ok' then raise exception 'klaim titah: %', r; end if;
  r := uji_aksi(a, '{"biaya":{},"tambah":{"xp":10,"bata":2},"titah":{"tanggal":"2026-12-23","id":"benar-5"}}');
  if r <> 'sudah' then raise exception 'klaim titah ganda: %', r; end if;
  if uji_dompet(a) <> '(52,2,2,0,5,0,0)' then raise exception 'xp titah tidak bertambah sekali: %', uji_dompet(a); end if;
  -- titah sama di hari lain → boleh
  r := uji_aksi(a, '{"biaya":{},"tambah":{"xp":10},"titah":{"tanggal":"2026-12-24","id":"benar-5"}}');
  if r <> 'ok' then raise exception 'klaim titah hari lain: %', r; end if;
  if (select count(*) from titah_klaim where siswa_id = a::uuid) <> 2 then raise exception 'titah_klaim bukan 2 baris'; end if;
  -- klaim event per tingkat
  r := uji_aksi(a, '{"biaya":{},"tambah":{"xp":5,"songket":1},"event":{"id":"kartini","tingkat":0}}');
  if r <> 'ok' then raise exception 'klaim event: %', r; end if;
  r := uji_aksi(a, '{"biaya":{},"tambah":{"xp":5,"songket":1},"event":{"id":"kartini","tingkat":0}}');
  if r <> 'sudah' then raise exception 'klaim event ganda: %', r; end if;
  r := uji_aksi(a, '{"biaya":{},"tambah":{"xp":5},"event":{"id":"kartini","tingkat":1}}');
  if r <> 'ok' then raise exception 'klaim event tingkat 2: %', r; end if;
  if uji_dompet(a) <> '(72,2,2,0,5,0,1)' then raise exception 'dompet setelah event: %', uji_dompet(a); end if;

  -- urutan cek: sudah > petak-terisi > kurang
  r := uji_aksi(a, '{"biaya":{"emas":999},"tambah":{},"titah":{"tanggal":"2026-12-23","id":"benar-5"}}');
  if r <> 'sudah' then raise exception 'urutan sudah vs kurang: %', r; end if;
  r := uji_aksi(a, '{"biaya":{"emas":999},"tambah":{},"bangunan":{"id":"pura","level":1,"petak":0}}');
  if r <> 'petak-terisi' then raise exception 'urutan petak-terisi vs kurang: %', r; end if;
  -- klaim baru yang gagal karena kurang tidak meninggalkan klaim
  r := uji_aksi(a, '{"biaya":{"emas":999},"tambah":{"xp":1},"titah":{"tanggal":"2026-12-25","id":"simpul-1"}}');
  if r <> 'kurang' then raise exception 'klaim + kurang: %', r; end if;
  if exists (select 1 from titah_klaim where siswa_id = a::uuid and tanggal = '2026-12-25') then raise exception 'klaim tersimpan padahal kurang'; end if;
  if uji_dompet(a) <> '(72,2,2,0,5,0,1)' then raise exception 'dompet berubah saat kurang: %', uji_dompet(a); end if;

  -- avatar: hanya kolom yang diberikan yang ditimpa
  r := uji_aksi(a, '{"biaya":{},"tambah":{},"avatar":{"pakaian":"jarik"}}');
  if r <> 'ok' then raise exception 'avatar pakaian: %', r; end if;
  r := uji_aksi(a, '{"biaya":{"emas":5},"tambah":{},"avatar":{"bingkai":"emas"}}');
  if r <> 'ok' then raise exception 'avatar bingkai: %', r; end if;
  if (select row(pakaian, bingkai)::text from avatar where siswa_id = a::uuid) <> '(jarik,emas)' then
    raise exception 'avatar salah: %', (select row(v.*)::text from avatar v where siswa_id = a::uuid); end if;
  if uji_dompet(a) <> '(72,2,2,0,0,0,1)' then raise exception 'biaya avatar: %', uji_dompet(a); end if;

  -- siswa tanpa baris dompet: kurang → dompet tetap tidak ada; klaim → dompet dibuat
  r := uji_aksi(c, '{"biaya":{"bata":1},"tambah":{},"bangunan":{"id":"candi","level":1,"petak":0}}');
  if r <> 'kurang' then raise exception 'C tanpa dompet: %', r; end if;
  if exists (select 1 from dompet where siswa_id = c::uuid) then raise exception 'dompet C dibuat padahal kurang'; end if;
  r := uji_aksi(c, '{"biaya":{},"tambah":{"xp":3},"titah":{"tanggal":"2026-12-23","id":"benar-5"}}');
  if r <> 'ok' then raise exception 'C klaim: %', r; end if;
  if uji_dompet(c) <> '(3,0,0,0,0,0,0)' then raise exception 'dompet C: %', uji_dompet(c); end if;
  -- petak & bangunan per siswa: B boleh memakai petak 0 walau A sudah
  update dompet set bata = 4, kayu = 2 where siswa_id = b::uuid;
  r := uji_aksi(b, '{"biaya":{"bata":4,"kayu":2},"tambah":{},"bangunan":{"id":"candi","level":1,"petak":0}}');
  if r <> 'ok' then raise exception 'B bangun di petak 0: %', r; end if;
  r := uji_aksi(b, '{"biaya":{},"tambah":{},"titah":{"tanggal":"2026-12-23","id":"benar-5"}}');
  if r <> 'ok' then raise exception 'B klaim titah yang sudah diklaim A: %', r; end if;
  r := uji_aksi(b, '{"biaya":{},"tambah":{},"event":{"id":"kartini","tingkat":0}}');
  if r <> 'ok' then raise exception 'B klaim event: %', r; end if;
  r := uji_aksi(b, '{"biaya":{},"tambah":{},"avatar":{"pakaian":"kebaya","bingkai":"perak"}}');
  if r <> 'ok' then raise exception 'B avatar: %', r; end if;

  -- argumen tidak sah → galat (bukan hasil), tidak ada yang berubah
  begin perform terapkan_aksi('{"perubahan":{"biaya":{},"tambah":{}}}'); raise exception 'SEHARUSNYA GAGAL: tanpa siswaId';
  exception when invalid_parameter_value then null; end;
  begin perform terapkan_aksi(jsonb_build_object('siswaId', a)); raise exception 'SEHARUSNYA GAGAL: tanpa perubahan';
  exception when invalid_parameter_value then null; end;
  begin perform uji_aksi(a, '{"biaya":{"permata":1},"tambah":{}}'); raise exception 'SEHARUSNYA GAGAL: penghitung tak dikenal';
  exception when invalid_parameter_value then null; end;
  begin perform uji_aksi(a, '{"biaya":{"bata":-5},"tambah":{}}'); raise exception 'SEHARUSNYA GAGAL: biaya negatif';
  exception when invalid_parameter_value then null; end;
  begin perform uji_aksi(a, '{"biaya":{},"tambah":{"xp":1.5}}'); raise exception 'SEHARUSNYA GAGAL: tambah pecahan';
  exception when invalid_parameter_value then null; end;
  begin perform uji_aksi(a, '{"biaya":{},"tambah":{},"bangunan":{"id":"x","level":4,"petak":2}}'); raise exception 'SEHARUSNYA GAGAL: level 4';
  exception when invalid_parameter_value then null; end;
  begin perform uji_aksi(a, '{"biaya":{},"tambah":{},"bangunan":{"id":"x","level":1,"petak":9}}'); raise exception 'SEHARUSNYA GAGAL: petak 9';
  exception when invalid_parameter_value then null; end;
  begin perform uji_aksi(a, '{"biaya":{},"tambah":{},"titah":{"id":"benar-5"}}'); raise exception 'SEHARUSNYA GAGAL: titah tanpa tanggal';
  exception when invalid_parameter_value then null; end;
  begin perform uji_aksi(a, '{"biaya":{},"tambah":{},"event":{"id":"kartini","tingkat":-1}}'); raise exception 'SEHARUSNYA GAGAL: tingkat negatif';
  exception when invalid_parameter_value then null; end;
  if uji_dompet(a) <> '(72,2,2,0,0,0,1)' then raise exception 'dompet berubah karena argumen tidak sah: %', uji_dompet(a); end if;
end $$;
commit;

-- Siswa A: hanya BACA milik sendiri di 4 tabel game; semua tulis ditolak; tidak bisa memanggil terapkan_aksi
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1"}';
do $$ begin
  if (select count(*) from bangunan_milik) <> 1 or (select count(*) from bangunan_milik where siswa_id <> auth.uid()) <> 0 then
    raise exception 'A tidak melihat bangunannya saja'; end if;
  if (select count(*) from avatar) <> 1 or (select pakaian from avatar) <> 'jarik' then raise exception 'A tidak melihat avatarnya saja'; end if;
  if (select count(*) from titah_klaim) <> 2 then raise exception 'A tidak melihat titahnya saja'; end if;
  if (select count(*) from event_klaim) <> 2 then raise exception 'A tidak melihat eventnya saja'; end if;
  perform uji_harus_ditolak($q$insert into bangunan_milik (siswa_id, bangunan, level, petak) values (auth.uid(), 'pura', 1, 3)$q$);
  perform uji_harus_ditolak($q$update bangunan_milik set level = 3$q$);
  perform uji_harus_ditolak($q$delete from bangunan_milik$q$);
  perform uji_harus_ditolak($q$insert into avatar (siswa_id, pakaian) values (auth.uid(), 'curang') on conflict (siswa_id) do update set pakaian = 'curang'$q$);
  perform uji_harus_ditolak($q$update avatar set bingkai = 'curang'$q$);
  perform uji_harus_ditolak($q$delete from avatar$q$);
  perform uji_harus_ditolak($q$insert into titah_klaim (siswa_id, tanggal, titah) values (auth.uid(), '2026-12-30', 'benar-5')$q$);
  perform uji_harus_ditolak($q$update titah_klaim set tanggal = '2027-01-01'$q$);
  perform uji_harus_ditolak($q$delete from titah_klaim$q$);
  perform uji_harus_ditolak($q$insert into event_klaim (siswa_id, event, tingkat) values (auth.uid(), 'kartini', 5)$q$);
  perform uji_harus_ditolak($q$update event_klaim set tingkat = 9$q$);
  perform uji_harus_ditolak($q$delete from event_klaim$q$);
  begin
    perform uji_aksi(auth.uid()::text, '{"biaya":{},"tambah":{"xp":9999},"titah":{"tanggal":"2026-12-31","id":"benar-5"}}');
    raise exception 'SEHARUSNYA GAGAL: siswa memanggil terapkan_aksi';
  exception when insufficient_privilege then null; end;
end $$; commit;
begin; set local role anon;
do $$ begin
  if (select count(*) from bangunan_milik) + (select count(*) from avatar) + (select count(*) from titah_klaim) + (select count(*) from event_klaim) <> 0 then
    raise exception 'anon melihat data game'; end if;
  perform uji_harus_ditolak($q$insert into titah_klaim (siswa_id, tanggal, titah) values ('00000000-0000-0000-0000-0000000000b1', '2026-12-30', 'x')$q$);
  begin
    perform uji_aksi('00000000-0000-0000-0000-0000000000b1', '{"biaya":{},"tambah":{"xp":9999}}');
    raise exception 'SEHARUSNYA GAGAL: anon memanggil terapkan_aksi';
  exception when insufficient_privilege then null; end;
end $$; commit;
do $$ begin
  if (select xp from dompet where siswa_id = '00000000-0000-0000-0000-0000000000b1') <> 72 then raise exception 'dompet A berubah oleh klien'; end if;
end $$;

drop function public.uji_aksi(text, jsonb);
drop function public.uji_dompet(text);
drop function public.uji_p(uuid, uuid, int, int, int, int, text, text);
drop function public.uji_harus_ditolak(text);
do $$ begin raise notice 'RLS: LULUS'; end $$;
