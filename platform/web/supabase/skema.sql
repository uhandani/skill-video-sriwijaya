-- Skema UDcation (prototipe uji coba kelas). Jalankan sekali di proyek Supabase (SQL editor / migrasi).
-- Sudah memuat migrasi-02-server.sql (tabel server game & rekam_jawaban) dan migrasi-03-game.sql (tabel game &
-- terapkan_aksi); proyek lama cukup menerapkan migrasi itu berurutan.
-- Prinsip: siswa hanya melihat datanya sendiri; guru hanya kelas miliknya; peran guru hanya dari tabel guru_diizinkan.

create extension if not exists pgcrypto;

-- Fungsi bantu kebijakan di skema 'privat' (tidak diekspos lewat API).
create schema if not exists privat;
grant usage on schema privat to authenticated, anon;

create table public.guru_diizinkan (email text primary key);

create table public.profil (
  id uuid primary key references auth.users (id) on delete cascade,
  nama text not null default '',
  email text not null,
  peran text not null default 'siswa' check (peran in ('siswa', 'guru')),
  dibuat timestamptz not null default now()
);

create table public.kelas (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (length(nama) between 1 and 80),
  kode text not null unique check (kode ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{7}$'),
  guru_id uuid not null references public.profil (id) on delete cascade,
  aktif boolean not null default true,
  dibuat timestamptz not null default now()
);

-- Satu siswa satu kelas aktif (uji coba).
create table public.anggota (
  siswa_id uuid primary key references public.profil (id) on delete cascade,
  kelas_id uuid not null references public.kelas (id) on delete cascade,
  bergabung timestamptz not null default now()
);

create table public.jawaban (
  id uuid primary key,
  siswa_id uuid not null references public.profil (id) on delete cascade,
  kelas_id uuid not null references public.kelas (id) on delete cascade,
  mode text not null check (mode in ('diagnostik', 'latihan', 'langkah')),
  simpul text not null,
  templat_id text not null,
  seed bigint not null,
  teks_jawaban text not null check (length(teks_jawaban) <= 500),
  status text not null check (status in ('benar', 'pola', 'tak-dikenal', 'tak-terbaca')),
  pola_id text,
  detik real not null check (detik >= 0),
  dibuat timestamptz not null default now()
);
create index jawaban_kelas on public.jawaban (kelas_id, dibuat);
create index jawaban_siswa on public.jawaban (siswa_id, dibuat);

create table public.status_simpul (
  siswa_id uuid not null references public.profil (id) on delete cascade,
  simpul text not null,
  status text not null check (status in ('kuasai', 'rapuh', 'bolong')),
  sumber text not null check (sumber in ('diagnostik', 'latihan')),
  diperbarui timestamptz not null default now(),
  primary key (siswa_id, simpul)
);

-- ── Soal yang sedang dikerjakan (kunci dibangun ulang dari templat_id + seed, hanya di server) ──
create table public.soal_aktif (
  id uuid primary key,
  siswa_id uuid not null references public.profil (id) on delete cascade,
  templat_id text not null,
  seed bigint not null,
  simpul text not null,
  mode text not null check (mode in ('diagnostik', 'latihan', 'langkah')),
  sesi_id uuid,
  dibuat timestamptz not null default now(),
  hasil jsonb  -- HasilJawab tersimpan; null = belum dijawab
);
create index soal_aktif_siswa on public.soal_aktif (siswa_id, dibuat);

-- ── Sesi tes diagnostik (state = SesiDiagnostik yang diserialkan server) ──
create table public.sesi_diagnostik (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.profil (id) on delete cascade,
  jalur text not null,
  state jsonb not null,
  selesai boolean not null default false,
  diperbarui timestamptz not null default now()
);
create index sesi_diagnostik_terbuka on public.sesi_diagnostik (siswa_id, jalur) where not selesai;

-- ── Dompet game (penghitung hanya bertambah lewat rekam_jawaban) ──
create table public.dompet (
  siswa_id uuid primary key references public.profil (id) on delete cascade,
  xp int not null default 0 check (xp >= 0),
  bintang int not null default 0 check (bintang >= 0),
  bata int not null default 0 check (bata >= 0),
  kayu int not null default 0 check (kayu >= 0),
  emas int not null default 0 check (emas >= 0),
  rempah int not null default 0 check (rempah >= 0),
  songket int not null default 0 check (songket >= 0),
  api_obor int not null default 0 check (api_obor >= 0),
  terakhir_belajar date
);

-- Gudang.riwayatSimpul: n jawaban terakhir per (siswa, simpul).
create index jawaban_siswa_simpul on public.jawaban (siswa_id, simpul, dibuat);

-- ── Bangunan di Kerajaanku: satu baris per bangunan; satu petak satu bangunan ──
create table public.bangunan_milik (
  siswa_id uuid not null references public.profil (id) on delete cascade,
  bangunan text not null,
  level int not null check (level between 1 and 3),
  petak int not null check (petak between 0 and 8),
  primary key (siswa_id, bangunan),
  constraint bangunan_milik_petak unique (siswa_id, petak)
);

-- ── Avatar yang sedang dipakai (null = bawaan) ──
create table public.avatar (
  siswa_id uuid primary key references public.profil (id) on delete cascade,
  pakaian text,
  bingkai text
);

-- ── Klaim hadiah Titah Raja harian (tanggal = hari WIB) ──
create table public.titah_klaim (
  siswa_id uuid not null references public.profil (id) on delete cascade,
  tanggal date not null,
  titah text not null,
  primary key (siswa_id, tanggal, titah)
);

-- ── Klaim hadiah event per tingkat (tingkat = indeks 0-based) ──
create table public.event_klaim (
  siswa_id uuid not null references public.profil (id) on delete cascade,
  event text not null,
  tingkat int not null check (tingkat >= 0),
  primary key (siswa_id, event, tingkat)
);

-- ── Fungsi bantu (security definer → memutus rekursi antar-kebijakan) ──
create function privat.adalah_guru() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profil where id = auth.uid() and peran = 'guru')
$$;
create function privat.kelas_saya() returns uuid language sql stable security definer set search_path = public as $$
  select kelas_id from anggota where siswa_id = auth.uid()
$$;
create function privat.kelas_milik_saya() returns setof uuid language sql stable security definer set search_path = public as $$
  select id from kelas where guru_id = auth.uid()
$$;
create function privat.siswa_dari_guru(siswa uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from anggota a join kelas k on k.id = a.kelas_id where a.siswa_id = siswa and k.guru_id = auth.uid())
$$;

-- ── Profil dibuat otomatis saat daftar; peran guru hanya bila email diizinkan ──
create function public.profil_baru() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profil (id, nama, email, peran) values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.email,
    -- Guru hanya lewat Google (email terverifikasi Google), bukan daftar email/password yang memakai email guru.
    case when coalesce(new.raw_app_meta_data ->> 'provider', '') = 'google'
          and exists (select 1 from guru_diizinkan g where lower(g.email) = lower(new.email)) then 'guru' else 'siswa' end
  );
  return new;
end $$;
create trigger profil_baru after insert on auth.users for each row execute function public.profil_baru();

-- ── Gabung kelas lewat kode (satu-satunya cara menulis ke anggota) ──
create function public.gabung_kelas(kode_masuk text) returns jsonb language plpgsql security definer set search_path = public as $$
declare k kelas;
begin
  if auth.uid() is null then raise exception 'belum masuk' using errcode = '42501'; end if;
  if (select peran from profil where id = auth.uid()) is distinct from 'siswa' then
    raise exception 'hanya siswa yang bergabung ke kelas' using errcode = '42501';
  end if;
  select * into k from kelas where kode = upper(trim(kode_masuk));
  if not found then return jsonb_build_object('ok', false, 'alasan', 'tidak-ada'); end if;
  if not k.aktif then return jsonb_build_object('ok', false, 'alasan', 'nonaktif'); end if;
  if exists (select 1 from anggota where siswa_id = auth.uid()) then return jsonb_build_object('ok', false, 'alasan', 'sudah-punya-kelas'); end if;
  insert into anggota (siswa_id, kelas_id) values (auth.uid(), k.id);
  return jsonb_build_object('ok', true, 'kelas', jsonb_build_object('id', k.id, 'nama', k.nama, 'kode', k.kode, 'aktif', k.aktif));
end $$;

-- ── rekam_jawaban: implementasi atomik Gudang.rekam (server/gudang.ts) ──
-- p (kunci camelCase, persis argumen Gudang.rekam):
--   { soalId, siswaId, kelasId,
--     baris: BarisJawabanServer, hasil: HasilJawab, dompetBaru: Dompet,
--     status: [{ simpul, status, sumber }] }
-- Pemetaan baris → tabel jawaban:
--   jawaban.id = p.soalId            jawaban.siswa_id = p.siswaId    jawaban.kelas_id = p.kelasId
--   mode = baris.mode                simpul = baris.simpul           templat_id = baris.templatId
--   seed = baris.seed                teks_jawaban = baris.teksJawaban
--   status = baris.status            pola_id = baris.polaId (null boleh)
--   detik = baris.detik              dibuat = baris.dibuat (ISO 8601 → timestamptz)
--   (baris.siswaId/baris.kelasId wajib sama dengan p.siswaId/p.kelasId.)
-- Dompet: hasil.hadiah DITAMBAHKAN ke penghitung (xp, bintang, material.{bata,kayu,emas,rempah,songket};
--   material yang tidak ada = 0) — bukan ditimpa, agar dua jawaban serentak tidak saling hapus hadiah.
--   api_obor = dompetBaru.apiObor dan terakhir_belajar = dompetBaru.terakhirBelajar DISET. Angka penghitung
--   lain di dompetBaru diabaikan.
-- status[] → upsert status_simpul (siswa_id = p.siswaId, simpul, status, sumber, diperbarui = now()).
-- Hasil: 'ok'; 'sudah-dijawab' bila soal sudah punya hasil (tidak ada yang diubah);
--   galat no_data_found bila soal tidak ada / bukan milik p.siswaId.
create or replace function public.rekam_jawaban(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  soal uuid := (p ->> 'soalId')::uuid;
  siswa uuid := (p ->> 'siswaId')::uuid;
  kls uuid := (p ->> 'kelasId')::uuid;
  b jsonb := p -> 'baris';
  h jsonb := p -> 'hasil' -> 'hadiah';
  m jsonb := coalesce(p -> 'hasil' -> 'hadiah' -> 'material', '{}'::jsonb);
  d jsonb := p -> 'dompetBaru';
  n int;
begin
  if soal is null or siswa is null or kls is null or b is null or h is null or d is null then
    raise exception 'rekam_jawaban: argumen tidak lengkap' using errcode = '22023';
  end if;
  if (b ->> 'siswaId')::uuid is distinct from siswa or (b ->> 'kelasId')::uuid is distinct from kls then
    raise exception 'rekam_jawaban: baris tidak cocok dengan siswa/kelas' using errcode = '22023';
  end if;

  -- Kunci baris soal: panggilan serentak untuk soal sama menunggu, lalu melihat hasil sudah terisi.
  update soal_aktif set hasil = p -> 'hasil' where id = soal and siswa_id = siswa and hasil is null;
  get diagnostics n = row_count;
  if n = 0 then
    if exists (select 1 from soal_aktif where id = soal and siswa_id = siswa) then return 'sudah-dijawab'; end if;
    raise exception 'rekam_jawaban: soal % tidak ada untuk siswa ini', soal using errcode = 'no_data_found';
  end if;

  insert into jawaban (id, siswa_id, kelas_id, mode, simpul, templat_id, seed, teks_jawaban, status, pola_id, detik, dibuat)
  values (soal, siswa, kls, b ->> 'mode', b ->> 'simpul', b ->> 'templatId', (b ->> 'seed')::bigint, b ->> 'teksJawaban',
          b ->> 'status', b ->> 'polaId', (b ->> 'detik')::real, (b ->> 'dibuat')::timestamptz);

  insert into dompet as dp (siswa_id, xp, bintang, bata, kayu, emas, rempah, songket, api_obor, terakhir_belajar)
  values (siswa,
          coalesce((h ->> 'xp')::int, 0), coalesce((h ->> 'bintang')::int, 0),
          coalesce((m ->> 'bata')::int, 0), coalesce((m ->> 'kayu')::int, 0), coalesce((m ->> 'emas')::int, 0),
          coalesce((m ->> 'rempah')::int, 0), coalesce((m ->> 'songket')::int, 0),
          coalesce((d ->> 'apiObor')::int, 0), (d ->> 'terakhirBelajar')::date)
  on conflict (siswa_id) do update set
    xp = dp.xp + excluded.xp, bintang = dp.bintang + excluded.bintang,
    bata = dp.bata + excluded.bata, kayu = dp.kayu + excluded.kayu, emas = dp.emas + excluded.emas,
    rempah = dp.rempah + excluded.rempah, songket = dp.songket + excluded.songket,
    api_obor = excluded.api_obor, terakhir_belajar = excluded.terakhir_belajar;

  insert into status_simpul (siswa_id, simpul, status, sumber, diperbarui)
  select siswa, s ->> 'simpul', s ->> 'status', s ->> 'sumber', now()
  from jsonb_array_elements(coalesce(p -> 'status', '[]'::jsonb)) s
  on conflict (siswa_id, simpul) do update set status = excluded.status, sumber = excluded.sumber, diperbarui = excluded.diperbarui;

  return 'ok';
end $$;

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

-- ── RLS ──
alter table public.guru_diizinkan enable row level security;  -- tanpa kebijakan: tak terbaca klien
alter table public.profil enable row level security;
alter table public.kelas enable row level security;
alter table public.anggota enable row level security;
alter table public.jawaban enable row level security;
alter table public.status_simpul enable row level security;
alter table public.soal_aktif enable row level security;
alter table public.sesi_diagnostik enable row level security;
alter table public.dompet enable row level security;
alter table public.bangunan_milik enable row level security;
alter table public.avatar enable row level security;
alter table public.titah_klaim enable row level security;
alter table public.event_klaim enable row level security;

-- profil: baca diri sendiri / siswa di kelas saya. Tidak ada insert/update/delete dari klien → peran tak bisa diubah.
create policy profil_baca on public.profil for select using (id = auth.uid() or privat.siswa_dari_guru(id));

-- kelas
create policy kelas_baca on public.kelas for select using (guru_id = auth.uid() or id = privat.kelas_saya());
create policy kelas_buat on public.kelas for insert with check (guru_id = auth.uid() and privat.adalah_guru());
create policy kelas_ubah on public.kelas for update using (guru_id = auth.uid()) with check (guru_id = auth.uid());

-- anggota: baca saja (tulis lewat gabung_kelas)
create policy anggota_baca on public.anggota for select
  using (siswa_id = auth.uid() or kelas_id in (select privat.kelas_milik_saya()));

-- jawaban: siswa membaca miliknya; guru membaca kelas miliknya. Tulis hanya server (rekam_jawaban / service_role).
create policy jawaban_baca on public.jawaban for select
  using (siswa_id = auth.uid() or kelas_id in (select privat.kelas_milik_saya()));

-- status simpul: baca saja (tulis hanya server)
create policy status_baca on public.status_simpul for select using (siswa_id = auth.uid() or privat.siswa_dari_guru(siswa_id));

-- tabel server game: siswa membaca miliknya saja
-- soal_aktif: TANPA kebijakan baca untuk HP — templat_id + seed cukup untuk membangun ulang kunci jawaban.
-- Hanya server (service_role) yang membacanya.
create policy sesi_diagnostik_baca on public.sesi_diagnostik for select using (siswa_id = auth.uid());
create policy dompet_baca on public.dompet for select using (siswa_id = auth.uid());
create policy bangunan_milik_baca on public.bangunan_milik for select using (siswa_id = auth.uid());
create policy avatar_baca on public.avatar for select using (siswa_id = auth.uid());
create policy titah_klaim_baca on public.titah_klaim for select using (siswa_id = auth.uid());
create policy event_klaim_baca on public.event_klaim for select using (siswa_id = auth.uid());

-- Lapisan kedua: cabut hak tulis bawaan Supabase dari peran klien (service_role tetap punya semua hak).
revoke insert, update, delete, truncate on public.jawaban, public.status_simpul, public.soal_aktif,
  public.sesi_diagnostik, public.dompet from anon, authenticated;
revoke insert, update, delete, truncate on public.bangunan_milik, public.avatar, public.titah_klaim,
  public.event_klaim from anon, authenticated;
revoke select on public.soal_aktif from anon, authenticated;

revoke execute on function public.profil_baru() from public, anon, authenticated;
revoke execute on function public.gabung_kelas(text) from public, anon;
grant execute on function public.gabung_kelas(text) to authenticated;
revoke execute on function public.rekam_jawaban(jsonb) from public, anon, authenticated;
grant execute on function public.rekam_jawaban(jsonb) to service_role;
revoke execute on function public.terapkan_aksi(jsonb) from public, anon, authenticated;
grant execute on function public.terapkan_aksi(jsonb) to service_role;
