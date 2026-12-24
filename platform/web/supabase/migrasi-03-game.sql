-- Migrasi 03: tabel pilihan game (bangunan, avatar, klaim Titah & event) dan terapkan_aksi.
-- Terapkan di atas skema.sql versi awal + migrasi-02-server.sql (aman diulang).
-- Prinsip: hanya pilihan siswa yang memakai sumber daya yang DISIMPAN; keadaan game lain diturunkan server.
-- Semua tulisan hanya oleh server (Edge Function dengan service_role) lewat terapkan_aksi. HP hanya MEMBACA miliknya.

-- ── Bangunan di Kerajaanku: satu baris per bangunan; satu petak satu bangunan ──
create table if not exists public.bangunan_milik (
  siswa_id uuid not null references public.profil (id) on delete cascade,
  bangunan text not null,
  level int not null check (level between 1 and 3),
  petak int not null check (petak between 0 and 8),
  primary key (siswa_id, bangunan),
  constraint bangunan_milik_petak unique (siswa_id, petak)
);

-- ── Avatar yang sedang dipakai (null = bawaan) ──
create table if not exists public.avatar (
  siswa_id uuid primary key references public.profil (id) on delete cascade,
  pakaian text,
  bingkai text
);

-- ── Klaim hadiah Titah Raja harian (tanggal = hari WIB) ──
create table if not exists public.titah_klaim (
  siswa_id uuid not null references public.profil (id) on delete cascade,
  tanggal date not null,
  titah text not null,
  primary key (siswa_id, tanggal, titah)
);

-- ── Klaim hadiah event per tingkat (tingkat = indeks 0-based) ──
create table if not exists public.event_klaim (
  siswa_id uuid not null references public.profil (id) on delete cascade,
  event text not null,
  tingkat int not null check (tingkat >= 0),
  primary key (siswa_id, event, tingkat)
);

-- ── RLS: baca milik sendiri; tidak ada kebijakan tulis untuk HP ──
alter table public.bangunan_milik enable row level security;
alter table public.avatar enable row level security;
alter table public.titah_klaim enable row level security;
alter table public.event_klaim enable row level security;

drop policy if exists bangunan_milik_baca on public.bangunan_milik;
create policy bangunan_milik_baca on public.bangunan_milik for select using (siswa_id = auth.uid());
drop policy if exists avatar_baca on public.avatar;
create policy avatar_baca on public.avatar for select using (siswa_id = auth.uid());
drop policy if exists titah_klaim_baca on public.titah_klaim;
create policy titah_klaim_baca on public.titah_klaim for select using (siswa_id = auth.uid());
drop policy if exists event_klaim_baca on public.event_klaim;
create policy event_klaim_baca on public.event_klaim for select using (siswa_id = auth.uid());

-- Lapisan kedua: cabut hak tulis bawaan Supabase dari peran klien (service_role tetap punya semua hak).
revoke insert, update, delete, truncate on public.bangunan_milik, public.avatar, public.titah_klaim,
  public.event_klaim from anon, authenticated;

-- ── terapkan_aksi: implementasi atomik Gudang.terapkanAksi (server/gudang.ts, acuan gudangMemori.ts) ──
-- p (kunci camelCase, persis argumen Gudang.terapkanAksi):
--   { siswaId, perubahan: PerubahanAksi }
--   PerubahanAksi = { biaya: {penghitung: n}, tambah: {penghitung: n},
--                     bangunan?: {id, level 1..3, petak 0..8}, avatar?: {pakaian?, bingkai?},
--                     titah?: {tanggal 'YYYY-MM-DD', id}, event?: {id, tingkat >= 0} }
--   penghitung ∈ xp, bintang, bata, kayu, emas, rempah, songket; n bilangan bulat >= 0.
-- Cek (urutan sama dengan gudangMemori), semuanya setelah baris dompet siswa DIKUNCI (for update):
--   1. 'sudah': titah (siswa, tanggal, titah) sudah diklaim; event (siswa, event, tingkat) sudah diklaim;
--      bangunan level 1 sudah ada, atau level n > 1 sedangkan level tersimpan bukan n-1.
--   2. 'petak-terisi': petak dipakai bangunan lain milik siswa ini.
--   3. 'kurang': ada penghitung dompet < biaya (dompet belum ada = semua 0).
-- Lalu tulis: dompet = dompet - biaya + tambah (baris dibuat bila belum ada), upsert bangunan,
--   upsert avatar (hanya kolom yang diberikan), sisipkan klaim titah/event. Hasil 'ok'.
-- Hasil bukan 'ok' → tidak ada yang berubah (seluruh isi dalam satu blok begin … exception).
-- Penjaga terakhir: unique_violation (PK/unique) → 'sudah' / 'petak-terisi'; check_violation dompet → 'kurang'.
-- Argumen tidak sah (siswaId/perubahan hilang, penghitung tak dikenal, angka salah) → galat 22023.
create or replace function public.terapkan_aksi(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  siswa uuid := (p ->> 'siswaId')::uuid;
  u jsonb := p -> 'perubahan';
  biaya jsonb := coalesce(p -> 'perubahan' -> 'biaya', '{}'::jsonb);
  tambah jsonb := coalesce(p -> 'perubahan' -> 'tambah', '{}'::jsonb);
  b jsonb := p -> 'perubahan' -> 'bangunan';
  av jsonb := p -> 'perubahan' -> 'avatar';
  t jsonb := p -> 'perubahan' -> 'titah';
  e jsonb := p -> 'perubahan' -> 'event';
  penghitung constant text[] := array['xp', 'bintang', 'bata', 'kayu', 'emas', 'rempah', 'songket'];
  bulat constant text := '^(0|[1-9][0-9]{0,8})$';
  kv record;
  dj jsonb;
  lv int;
  kendala text;
  tabel text;
begin
  -- ── Validasi argumen (galat, bukan hasil) ──
  if siswa is null or jsonb_typeof(u) is distinct from 'object'
     or jsonb_typeof(biaya) <> 'object' or jsonb_typeof(tambah) <> 'object' then
    raise exception 'terapkan_aksi: argumen tidak lengkap' using errcode = '22023';
  end if;
  for kv in select * from jsonb_each(biaya) union all select * from jsonb_each(tambah) loop
    if not (kv.key = any (penghitung)) or jsonb_typeof(kv.value) <> 'number' or kv.value::text !~ bulat then
      raise exception 'terapkan_aksi: penghitung tidak sah: % = %', kv.key, kv.value using errcode = '22023';
    end if;
  end loop;
  if b is not null and (jsonb_typeof(b -> 'id') is distinct from 'string'
     or coalesce(b ->> 'level', '') !~ '^[1-3]$' or coalesce(b ->> 'petak', '') !~ '^[0-8]$') then
    raise exception 'terapkan_aksi: bangunan tidak sah: %', b using errcode = '22023';
  end if;
  if t is not null and (jsonb_typeof(t -> 'id') is distinct from 'string'
     or coalesce(t ->> 'tanggal', '') !~ '^\d{4}-\d{2}-\d{2}$') then
    raise exception 'terapkan_aksi: titah tidak sah: %', t using errcode = '22023';
  end if;
  if e is not null and (jsonb_typeof(e -> 'id') is distinct from 'string' or coalesce(e ->> 'tingkat', '') !~ bulat) then
    raise exception 'terapkan_aksi: event tidak sah: %', e using errcode = '22023';
  end if;
  if av is not null and (jsonb_typeof(av) <> 'object'
     or coalesce(jsonb_typeof(av -> 'pakaian'), 'null') not in ('string', 'null')
     or coalesce(jsonb_typeof(av -> 'bingkai'), 'null') not in ('string', 'null')) then
    raise exception 'terapkan_aksi: avatar tidak sah: %', av using errcode = '22023';
  end if;

  begin
    -- Kunci baris dompet siswa: aksi serentak siswa yang sama menunggu, lalu melihat hasil aksi sebelumnya.
    insert into dompet (siswa_id) values (siswa) on conflict (siswa_id) do nothing;
    select to_jsonb(d) into dj from dompet d where d.siswa_id = siswa for update;

    -- 1. sudah
    if t is not null and exists (select 1 from titah_klaim
        where siswa_id = siswa and tanggal = (t ->> 'tanggal')::date and titah = t ->> 'id') then
      raise exception using errcode = 'UDA01', message = 'sudah';
    end if;
    if e is not null and exists (select 1 from event_klaim
        where siswa_id = siswa and event = e ->> 'id' and tingkat = (e ->> 'tingkat')::int) then
      raise exception using errcode = 'UDA01', message = 'sudah';
    end if;
    if b is not null then
      select level into lv from bangunan_milik where siswa_id = siswa and bangunan = b ->> 'id';
      if ((b ->> 'level')::int = 1 and lv is not null)
         or ((b ->> 'level')::int > 1 and lv is distinct from (b ->> 'level')::int - 1) then
        raise exception using errcode = 'UDA01', message = 'sudah';
      end if;
      -- 2. petak-terisi
      if exists (select 1 from bangunan_milik
          where siswa_id = siswa and bangunan <> b ->> 'id' and petak = (b ->> 'petak')::int) then
        raise exception using errcode = 'UDA01', message = 'petak-terisi';
      end if;
    end if;
    -- 3. kurang
    if exists (select 1 from jsonb_each_text(biaya) c where (dj ->> c.key)::int < c.value::int) then
      raise exception using errcode = 'UDA01', message = 'kurang';
    end if;

    -- ── Tulis ──
    update dompet set
      xp = xp - coalesce((biaya ->> 'xp')::int, 0) + coalesce((tambah ->> 'xp')::int, 0),
      bintang = bintang - coalesce((biaya ->> 'bintang')::int, 0) + coalesce((tambah ->> 'bintang')::int, 0),
      bata = bata - coalesce((biaya ->> 'bata')::int, 0) + coalesce((tambah ->> 'bata')::int, 0),
      kayu = kayu - coalesce((biaya ->> 'kayu')::int, 0) + coalesce((tambah ->> 'kayu')::int, 0),
      emas = emas - coalesce((biaya ->> 'emas')::int, 0) + coalesce((tambah ->> 'emas')::int, 0),
      rempah = rempah - coalesce((biaya ->> 'rempah')::int, 0) + coalesce((tambah ->> 'rempah')::int, 0),
      songket = songket - coalesce((biaya ->> 'songket')::int, 0) + coalesce((tambah ->> 'songket')::int, 0)
    where siswa_id = siswa;

    if b is not null then
      insert into bangunan_milik as bm (siswa_id, bangunan, level, petak)
      values (siswa, b ->> 'id', (b ->> 'level')::int, (b ->> 'petak')::int)
      on conflict (siswa_id, bangunan) do update set level = excluded.level, petak = excluded.petak;
    end if;
    if av is not null then
      insert into avatar as a (siswa_id, pakaian, bingkai) values (siswa, av ->> 'pakaian', av ->> 'bingkai')
      on conflict (siswa_id) do update set
        pakaian = coalesce(excluded.pakaian, a.pakaian), bingkai = coalesce(excluded.bingkai, a.bingkai);
    end if;
    if t is not null then
      insert into titah_klaim (siswa_id, tanggal, titah) values (siswa, (t ->> 'tanggal')::date, t ->> 'id');
    end if;
    if e is not null then
      insert into event_klaim (siswa_id, event, tingkat) values (siswa, e ->> 'id', (e ->> 'tingkat')::int);
    end if;
  exception
    when sqlstate 'UDA01' then return sqlerrm;
    when unique_violation then
      get stacked diagnostics kendala = constraint_name;
      return case when kendala = 'bangunan_milik_petak' then 'petak-terisi' else 'sudah' end;
    when check_violation then
      get stacked diagnostics tabel = table_name;
      if tabel = 'dompet' then return 'kurang'; end if;
      raise;
  end;
  return 'ok';
end $$;

revoke execute on function public.terapkan_aksi(jsonb) from public, anon, authenticated;
grant execute on function public.terapkan_aksi(jsonb) to service_role;
