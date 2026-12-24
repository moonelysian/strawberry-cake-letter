-- Supabase 대시보드 > SQL Editor에 전체를 붙여넣고 한 번 실행한다.

create table public.letters (
  id uuid primary key default gen_random_uuid(),
  slot int not null unique,
  author text not null check (char_length(author) between 1 and 20),
  content text not null check (char_length(content) between 1 and 500),
  design text not null check (char_length(design) <= 20),
  owner uuid not null,
  created_at timestamptz not null default now()
);

-- 장식 자리, 작성자 계정, 시각은 서버가 정한다.
create function public.prepare_letter() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- 동시에 올려도 같은 자리를 받지 않게 한 줄씩 처리한다.
  perform pg_advisory_xact_lock(hashtext('public.letters'));
  if (select count(*) from public.letters) >= 500 then
    raise exception 'letter box is full';
  end if;
  select min(s) into new.slot
  from generate_series(0, 499) as s
  where not exists (select 1 from public.letters l where l.slot = s);
  new.owner := auth.uid();
  new.created_at := now();
  return new;
end;
$$;

create trigger prepare_letter before insert on public.letters
for each row execute function public.prepare_letter();

alter table public.letters enable row level security;

create policy "누구나 읽기" on public.letters
  for select to anon, authenticated using (true);
create policy "로그인(익명 포함)하면 쓰기" on public.letters
  for insert to authenticated with check (owner = auth.uid());
create policy "내 편지만 삭제" on public.letters
  for delete to authenticated using (owner = auth.uid());

grant select on public.letters to anon, authenticated;
grant insert, delete on public.letters to authenticated;

-- 새 편지를 실시간으로 받는다.
alter publication supabase_realtime add table public.letters;
