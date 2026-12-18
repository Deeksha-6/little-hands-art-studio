-- Little Hands Art Studio: schema and access rules.
--
-- Two kinds of signed-in people:
--   * the teacher, whose email is listed in `teachers`: full access to everything;
--   * parents, whose email is listed on a family: read-only access to that family's children.
-- Everyone signs in with an emailed link (Supabase Auth, passwordless), so the email in the
-- session token is one the person has proven they own.
--
-- Row-level security is on for every table. With no policy that allows it, a request returns nothing.

create extension if not exists pgcrypto;

-- ── Tables ───────────────────────────────────────────────────────────────────

create table teachers (
  email text primary key check (email = lower(email))
);

create table settings (
  id smallint primary key default 1 check (id = 1),       -- a single row
  studio_name text not null default 'Little Hands Art Studio',
  price_per_class numeric(8,2) not null default 25 check (price_per_class > 0),
  pay_info text not null default '',
  contact text not null default '',
  notice text not null default ''
);
insert into settings (id) values (1);

create table class_slots (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null check (weekday between 0 and 6),   -- 0 = Sunday
  start_time time not null,
  label text not null default ''
);

create table students (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  slot_id uuid references class_slots(id) on delete set null,
  active boolean not null default true,
  price_per_class numeric(8,2) check (price_per_class > 0),     -- null: the studio price
  prior_classes integer not null default 0 check (prior_classes >= 0),
  notes text not null default '',
  legacy_id text unique,                                       -- id in the first version of the app
  created_at timestamptz not null default now()
);

create table attendance (
  student_id uuid not null references students(id) on delete cascade,
  class_date date not null,
  status text not null check (status in ('present', 'trial')),
  created_at timestamptz not null default now(),
  primary key (student_id, class_date)                          -- one record per child per day
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  paid_on date,                                                 -- null for imported payments with no date
  amount numeric(8,2) not null check (amount >= 0),
  classes integer not null check (classes >= 0),
  method text not null default 'Other' check (method in ('Cash','Zelle','Venmo','Check','Card','Other')),
  note text not null default '',
  covers date[] not null default '{}',                          -- the class dates this payment is for
  created_at timestamptz not null default now()
);

create table families (
  id uuid primary key default gen_random_uuid(),
  name text not null                                            -- the parent's name, as the teacher knows them
);

create table family_guardians (
  family_id uuid not null references families(id) on delete cascade,
  email text not null check (email = lower(email)),
  primary key (family_id, email)
);

create table family_students (
  family_id uuid not null references families(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  primary key (family_id, student_id)
);

create index on payments (student_id);
create index on family_guardians (email);
create index on family_students (student_id);

-- ── Who is asking ────────────────────────────────────────────────────────────
-- SECURITY DEFINER so the policies can look these tables up without recursing into their own policies.

create function auth_email() returns text language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''))
$$;

create function is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from teachers where email = auth_email())
$$;

create function my_family_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select family_id from family_guardians where email = auth_email()
$$;

create function my_student_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select fs.student_id from family_students fs where fs.family_id in (select my_family_ids())
$$;

-- What the app shows after sign-in.
create function my_role() returns text
language sql stable security definer set search_path = public as $$
  select case
    when is_teacher() then 'teacher'
    when exists (select 1 from family_guardians where email = auth_email()) then 'parent'
    else null end
$$;

-- ── Access rules ─────────────────────────────────────────────────────────────

alter table teachers         enable row level security;
alter table settings         enable row level security;
alter table class_slots      enable row level security;
alter table students         enable row level security;
alter table attendance       enable row level security;
alter table payments         enable row level security;
alter table families         enable row level security;
alter table family_guardians enable row level security;
alter table family_students  enable row level security;

-- The teacher can do anything, on every table but `teachers` (changed only in the dashboard).
create policy teacher_all on settings         for all to authenticated using (is_teacher()) with check (is_teacher());
create policy teacher_all on class_slots      for all to authenticated using (is_teacher()) with check (is_teacher());
create policy teacher_all on students         for all to authenticated using (is_teacher()) with check (is_teacher());
create policy teacher_all on attendance       for all to authenticated using (is_teacher()) with check (is_teacher());
create policy teacher_all on payments         for all to authenticated using (is_teacher()) with check (is_teacher());
create policy teacher_all on families         for all to authenticated using (is_teacher()) with check (is_teacher());
create policy teacher_all on family_guardians for all to authenticated using (is_teacher()) with check (is_teacher());
create policy teacher_all on family_students  for all to authenticated using (is_teacher()) with check (is_teacher());

-- Parents read their own children's records, and nothing else. They never write.
create policy parent_read on settings         for select to authenticated using (true);
create policy parent_read on class_slots      for select to authenticated using (true);
create policy parent_read on students         for select to authenticated using (id in (select my_student_ids()));
create policy parent_read on attendance       for select to authenticated using (student_id in (select my_student_ids()));
create policy parent_read on payments         for select to authenticated using (student_id in (select my_student_ids()));
create policy parent_read on families         for select to authenticated using (id in (select my_family_ids()));
create policy parent_read on family_students  for select to authenticated using (family_id in (select my_family_ids()));
create policy parent_read on family_guardians for select to authenticated using (family_id in (select my_family_ids()) and email = auth_email());

-- Nobody reaches the data without signing in.
revoke all on all tables in schema public from anon;
