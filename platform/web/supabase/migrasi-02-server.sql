-- Migrasi 02: tabel server game & rekam_jawaban. Terapkan di atas skema.sql versi awal (aman diulang).
-- Prinsip: semua tulisan jawaban, status_simpul, dompet, soal_aktif, sesi_diagnostik hanya oleh server
-- (Edge Function dengan service_role). HP (anon/authenticated) hanya MEMBACA miliknya; guru membaca jawaban
-- & status siswa di kelasnya (kebijakan lama tetap).

-- ── Soal yang sedang dikerjakan (kunci dibangun ulang dari templat_id + seed, hanya di server) ──
create table if not exists public.soal_aktif (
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
create index if not exists soal_aktif_siswa on public.soal_aktif (siswa_id, dibuat);

-- ── Sesi tes diagnostik (state = SesiDiagnostik yang diserialkan server) ──
create table if not exists public.sesi_diagnostik (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.profil (id) on delete cascade,
  jalur text not null,
  state jsonb not null,
  selesai boolean not null default false,
  diperbarui timestamptz not null default now()
);
create index if not exists sesi_diagnostik_terbuka on public.sesi_diagnostik (siswa_id, jalur) where not selesai;

-- ── Dompet game (penghitung hanya bertambah lewat rekam_jawaban) ──
create table if not exists public.dompet (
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
create index if not exists jawaban_siswa_simpul on public.jawaban (siswa_id, simpul, dibuat);

-- ── RLS: baca milik sendiri (kecuali soal_aktif: server saja); tidak ada kebijakan tulis untuk HP ──
alter table public.soal_aktif enable row level security;
alter table public.sesi_diagnostik enable row level security;
alter table public.dompet enable row level security;

-- soal_aktif: TANPA kebijakan baca untuk HP — templat_id + seed cukup untuk membangun ulang kunci jawaban.
-- Hanya server (service_role) yang membacanya.
drop policy if exists soal_aktif_baca on public.soal_aktif;
drop policy if exists sesi_diagnostik_baca on public.sesi_diagnostik;
create policy sesi_diagnostik_baca on public.sesi_diagnostik for select using (siswa_id = auth.uid());
drop policy if exists dompet_baca on public.dompet;
create policy dompet_baca on public.dompet for select using (siswa_id = auth.uid());

-- HP tidak lagi menulis jawaban & status simpul sendiri (kebijakan baca jawaban_baca/status_baca tetap).
drop policy if exists jawaban_tulis on public.jawaban;
drop policy if exists jawaban_ubah on public.jawaban;
drop policy if exists status_tulis on public.status_simpul;
drop policy if exists status_ubah on public.status_simpul;

-- Lapisan kedua: cabut hak tulis bawaan Supabase dari peran klien (service_role tetap punya semua hak).
revoke insert, update, delete, truncate on public.jawaban, public.status_simpul, public.soal_aktif,
  public.sesi_diagnostik, public.dompet from anon, authenticated;
revoke select on public.soal_aktif from anon, authenticated;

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

revoke execute on function public.rekam_jawaban(jsonb) from public, anon, authenticated;
grant execute on function public.rekam_jawaban(jsonb) to service_role;
