-- Run this in Supabase → SQL Editor → New query → Run

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  descriptor jsonb not null,
  created_at timestamptz default now()
);

create unique index if not exists students_name_lower_idx on students (lower(name));

create table if not exists attendance (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  time timestamptz default now()
);

create index if not exists attendance_time_idx on attendance (time desc);

alter table students enable row level security;
alter table attendance enable row level security;

create policy "public students read" on students for select using (true);
create policy "public students insert" on students for insert with check (true);
create policy "public students delete" on students for delete using (true);

create policy "public attendance read" on attendance for select using (true);
create policy "public attendance insert" on attendance for insert with check (true);
