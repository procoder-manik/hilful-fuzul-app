-- =============================================================
-- হিলফুল ফুজুল: পুরো ডাটাবেস সেটআপ (migrations 001 থেকে 011 একসাথে)
-- Supabase > SQL Editor এ পুরোটা পেস্ট করে একবারে Run করুন।
-- আগে Database > Extensions থেকে pg_cron চালু করুন।
-- বারবার চালালেও সমস্যা নেই (if not exists / create or replace)।
-- এই ফাইল supabase/migrations থেকে বানানো; কিছু বদলাতে হলে ওখানে বদলান।
-- =============================================================


-- ----------------------------------------------------------------
-- 001_init.sql
-- ----------------------------------------------------------------

-- =============================================================
-- পুনর্ভবা হিলফুল ফুজুল যুব সংঘ ও পাঠাগার : ডেটাবেস (ধাপ ১)
-- Supabase > SQL Editor এ পুরোটা পেস্ট করে Run চাপুন
-- =============================================================
create extension if not exists pgcrypto;
create extension if not exists pg_cron;

-- ---------- enums ----------
do $$ begin create type member_status as enum ('active','frozen','cancelled'); exception when duplicate_object then null; end $$;
do $$ begin create type payment_type  as enum ('registration','monthly','reactivation'); exception when duplicate_object then null; end $$;
do $$ begin create type loan_mode     as enum ('lump','installment'); exception when duplicate_object then null; end $$;
do $$ begin create type user_role     as enum ('member','treasurer','librarian','editor','admin'); exception when duplicate_object then null; end $$;

-- ---------- settings (একটি মাত্র সারি, অ্যাডমিন থেকে সব বদলানো যাবে) ----------
create table if not exists settings (
  id            int primary key default 1 check (id = 1),
  org_name      text not null default 'পুনর্ভবা হিলফুল ফুজুল যুব সংঘ ও পাঠাগার',
  short_name    text default 'হিলফুল ফুজুল',
  tagline       text default 'পাঠাগার, করজে হাসানা ও সমাজসেবা',
  established   text default '২০১৮',
  address text, phone text, email text, whatsapp text, facebook text,
  logo_url text,
  reg_fee       numeric(10,2) not null default 200,
  due_day       int not null default 10 check (due_day between 1 and 28),
  freeze_months int not null default 3 check (freeze_months between 1 and 12),
  show_borrower_names boolean not null default true,
  theme         jsonb not null default '{"skin":"mango"}',
  home_sections jsonb not null default '[]',
  hero          jsonb not null default '{}',
  ticker        text[] not null default '{}',
  member_terms  text[] not null default '{}',
  loan_terms    text[] not null default '{}',
  pay_info text, quran_info text,
  updated_at    timestamptz not null default now()
);
insert into settings (id) values (1) on conflict do nothing;

-- ---------- sequences for human readable numbers ----------
create sequence if not exists member_no_seq start 101;
create sequence if not exists loan_no_seq start 1;
create sequence if not exists app_no_seq start 1001;
create or replace function next_member_no() returns text language sql as $$ select 'HF-' || nextval('member_no_seq') $$;
create or replace function next_slip_no()   returns text language sql as $$ select 'QH-' || extract(year from current_date)::int || '-' || lpad(nextval('loan_no_seq')::text, 3, '0') $$;

-- ---------- members ----------
create table if not exists members (
  id          uuid primary key default gen_random_uuid(),
  member_no   text unique not null default next_member_no(),
  name        text not null,
  father_name text, phone text unique not null, nid text, dob date,
  address text, occupation text, nominee text,
  photo_url text, signature_url text,
  monthly_amount numeric(10,2) not null check (monthly_amount > 0),
  join_date   date not null default current_date,
  status      member_status not null default 'active',
  reset_from  date,              -- আনফ্রিজ বা পুনঃসক্রিয়ের পর বকেয়া গণনা এখান থেকে শুরু
  frozen_at   date,
  notes text,
  created_at  timestamptz default now()
);

create table if not exists profiles (   -- প্রতিটি লগইন অ্যাকাউন্টের ভূমিকা
  id        uuid primary key references auth.users on delete cascade,
  role      user_role not null default 'member',
  member_id uuid references members(id) on delete set null,
  full_name text,
  created_at timestamptz default now()
);

create table if not exists applications (
  id uuid primary key default gen_random_uuid(),
  app_no int not null default nextval('app_no_seq'),
  name text not null, father_name text, phone text not null, nid text, dob date,
  address text, occupation text, nominee text, monthly_amount numeric(10,2),
  photo_url text, signature_url text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  member_id uuid references members(id),
  created_at timestamptz default now()
);

-- ---------- money ----------
create table if not exists payments (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references members(id) on delete restrict,
  type       payment_type not null,
  for_month  date,                 -- যে মাসের চাঁদা (মাসের ১ তারিখ), শুধু monthly
  amount     numeric(10,2) not null check (amount > 0),
  paid_on    date not null default current_date,
  method     text,
  receipt_no text unique not null default ('R-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  note text,
  created_by uuid references auth.users,
  created_at timestamptz default now(),
  constraint one_payment_per_month unique (member_id, type, for_month),
  constraint monthly_has_month check (type <> 'monthly' or for_month is not null)
);
create index if not exists payments_paid_on on payments (paid_on);

create table if not exists donations (
  id uuid primary key default gen_random_uuid(),
  donor_name text not null,
  anonymous boolean not null default false,
  phone text,
  amount numeric(10,2) not null check (amount > 0),
  purpose text default 'সাধারণ তহবিল', method text,
  donated_on date not null default current_date,
  receipt_no text unique not null default ('D-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  created_by uuid references auth.users,
  created_at timestamptz default now()
);
create index if not exists donations_on on donations (donated_on);

create table if not exists loans (
  id uuid primary key default gen_random_uuid(),
  slip_no text unique not null default next_slip_no(),
  member_id uuid not null references members(id) on delete restrict,
  amount numeric(10,2) not null check (amount > 0),
  term_months int not null check (term_months in (3,6,12)),
  mode loan_mode not null default 'lump',
  issued_on date not null default current_date,
  due_on date not null,
  guarantor_name text not null, guarantor_phone text, purpose text,
  borrower_signature_url text,
  created_by uuid references auth.users,
  created_at timestamptz default now()
);
create table if not exists loan_repayments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references loans(id) on delete cascade,
  amount numeric(10,2) not null check (amount > 0),
  paid_on date not null default current_date,
  receipt_no text unique not null default ('L-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  created_by uuid references auth.users,
  created_at timestamptz default now()
);

-- ঋণের নিয়ম: শুধু সক্রিয় সদস্য, একসাথে একটির বেশি চলমান ঋণ নয়, শেষ তারিখ নিজে হিসাব
create or replace function before_loan_insert() returns trigger language plpgsql as $$
begin
  if (select status from members where id = new.member_id) is distinct from 'active' then
    raise exception 'শুধু সক্রিয় সদস্য ঋণ পাবেন';
  end if;
  if exists (
    select 1 from loans l
    where l.member_id = new.member_id
      and l.amount > coalesce((select sum(r.amount) from loan_repayments r where r.loan_id = l.id), 0)
  ) then
    raise exception 'এই সদস্যের একটি ঋণ এখনো চলমান';
  end if;
  new.due_on := (new.issued_on + make_interval(months => new.term_months))::date;
  return new;
end $$;
drop trigger if exists trg_before_loan on loans;
create trigger trg_before_loan before insert on loans for each row execute function before_loan_insert();

-- ফেরত যেন ঋণের চেয়ে বেশি না হয়
create or replace function before_repayment_insert() returns trigger language plpgsql as $$
declare bal numeric;
begin
  select l.amount - coalesce(sum(r.amount),0) into bal
  from loans l left join loan_repayments r on r.loan_id = l.id
  where l.id = new.loan_id group by l.amount;
  if new.amount > bal then raise exception 'ফেরতের পরিমাণ বাকি টাকার (%) চেয়ে বেশি', bal; end if;
  return new;
end $$;
drop trigger if exists trg_before_repay on loan_repayments;
create trigger trg_before_repay before insert on loan_repayments for each row execute function before_repayment_insert();

-- ---------- library ----------
create table if not exists books (
  id uuid primary key default gen_random_uuid(),
  title text not null, author text, category text,
  copies int not null default 1 check (copies > 0),
  shelf text, cover_url text,
  added_on date not null default current_date
);
create table if not exists book_lendings (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  member_id uuid references members(id) on delete set null,
  borrower_name text not null, borrower_phone text,
  out_on date not null default current_date,
  expected_on date, returned_on date,
  created_at timestamptz default now()
);

-- ---------- website content ----------
create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  title text not null, topic text,
  event_date date not null, event_time text, venue text,
  chief_guest text, special_guest text, presided_by text, outcome text,
  show_popup boolean not null default false,
  show_in_hero boolean not null default false,
  design jsonb not null default '{}',     -- ব্যানার ডিজাইনার: রং, গ্রেডিয়েন্ট, ফন্ট, ছবি, আইকন
  created_at timestamptz default now()
);
create table if not exists programs (id uuid primary key default gen_random_uuid(), icon text, title text not null, description text, beneficiaries int not null default 0, sort int not null default 0);
create table if not exists committee (id uuid primary key default gen_random_uuid(), name text not null, role text not null, duty text, phone text, photo_url text, sort int not null default 0);
create table if not exists posts (id uuid primary key default gen_random_uuid(), title text not null, slug text unique, body text, image_url text, published_on date not null default current_date, is_published boolean not null default true, seo jsonb not null default '{}');
create table if not exists pages (id uuid primary key default gen_random_uuid(), title text not null, slug text unique not null, in_menu boolean not null default true, blocks jsonb not null default '[]', seo jsonb not null default '{}', updated_at timestamptz default now());
create table if not exists contact_messages (id uuid primary key default gen_random_uuid(), name text not null, phone text, subject text, message text not null, is_read boolean not null default false, created_at timestamptz default now());
create table if not exists chat_logs (id uuid primary key default gen_random_uuid(), member_id uuid references members(id) on delete set null, who text, question text, answer text, created_at timestamptz default now());
create table if not exists activity_log (id bigserial primary key, actor uuid, action text not null, created_at timestamptz default now());

-- ---------- role helpers (security definer: RLS এর লুপ এড়াতে) ----------
create or replace function my_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;
create or replace function my_member() returns uuid
language sql stable security definer set search_path = public as $$
  select member_id from profiles where id = auth.uid()
$$;
create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role from profiles where id = auth.uid()) in ('admin','treasurer','librarian','editor'), false)
$$;

-- নতুন লগইন অ্যাকাউন্ট তৈরি হলে profile নিজে থেকে তৈরি (role ও member_id app_metadata থেকে)
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, role, member_id, full_name)
  values (
    new.id,
    coalesce(nullif(new.raw_app_meta_data->>'role','')::user_role, 'member'),
    nullif(new.raw_app_meta_data->>'member_id','')::uuid,
    new.raw_user_meta_data->>'full_name'
  ) on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- ---------- automatic freeze ----------
create or replace function run_auto_freeze() returns int
language plpgsql security definer set search_path = public as $$
declare r record; s record; streak int; mon date; lower_bound date; n int := 0;
begin
  select * into s from settings where id = 1;
  for r in select * from members where status = 'active' loop
    streak := 0;
    mon := date_trunc('month', current_date)::date;
    if extract(day from current_date) <= s.due_day then mon := (mon - interval '1 month')::date; end if;
    lower_bound := greatest(date_trunc('month', r.join_date)::date, coalesce(date_trunc('month', r.reset_from)::date, '1900-01-01'::date));
    while mon >= lower_bound loop
      exit when exists (select 1 from payments where member_id = r.id and type = 'monthly' and for_month = mon);
      streak := streak + 1;
      mon := (mon - interval '1 month')::date;
    end loop;
    if streak >= s.freeze_months then
      update members set status = 'frozen', frozen_at = current_date where id = r.id;
      insert into activity_log(action) values (r.name || ' এর সদস্যপদ স্বয়ংক্রিয়ভাবে স্থগিত (' || streak || ' মাস বকেয়া)');
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- ভুল সংশোধন: ফি ছাড়া আনফ্রিজ (শুধু অ্যাডমিন/কোষাধ্যক্ষ)
create or replace function unfreeze_member(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if my_role() not in ('admin','treasurer') then raise exception 'অনুমতি নেই'; end if;
  update members set status = 'active', reset_from = date_trunc('month', current_date), frozen_at = null where id = p_member;
  insert into activity_log(actor, action) select auth.uid(), name || ' আনফ্রিজ করা হয়েছে' from members where id = p_member;
end $$;

-- নিয়ম মেনে পুনঃসক্রিয়: ফি জমা + সক্রিয়
create or replace function reactivate_member(p_member uuid, p_method text default 'নগদ') returns void
language plpgsql security definer set search_path = public as $$
begin
  if my_role() not in ('admin','treasurer') then raise exception 'অনুমতি নেই'; end if;
  insert into payments (member_id, type, amount, method, created_by)
  values (p_member, 'reactivation', (select reg_fee from settings where id = 1), p_method, auth.uid());
  update members set status = 'active', reset_from = date_trunc('month', current_date), frozen_at = null where id = p_member;
end $$;

revoke execute on function run_auto_freeze() from public, anon, authenticated;
grant execute on function run_auto_freeze() to service_role;
revoke execute on function unfreeze_member(uuid) from public, anon;
revoke execute on function reactivate_member(uuid, text) from public, anon;

-- প্রতিদিন রাত ১টায় (বাংলাদেশ সময় সকাল ৭টা) স্বয়ংক্রিয় ফ্রিজ
do $$ begin
  perform cron.unschedule('auto-freeze-daily');
exception when others then null; end $$;
select cron.schedule('auto-freeze-daily', '0 1 * * *', $$select public.run_auto_freeze()$$);

-- ---------- views ----------
-- সদস্যভিত্তিক বকেয়া (যে দেখছে তার RLS প্রযোজ্য)
create or replace view v_member_dues with (security_invoker = true) as
with s as (select due_day from settings where id = 1),
months as (
  select m.id member_id, gs::date mon
  from members m,
  generate_series(date_trunc('month', m.join_date), date_trunc('month', current_date), interval '1 month') gs
)
select m.id, m.member_no, m.name, m.phone, m.status, m.monthly_amount, m.join_date,
  count(*) filter (where p.id is null and (mo.mon < date_trunc('month', current_date) or extract(day from current_date) > (select due_day from s)))::int as overdue_months,
  (select coalesce(sum(x.amount),0) from payments x where x.member_id = m.id) as total_paid
from members m
join months mo on mo.member_id = m.id
left join payments p on p.member_id = m.id and p.type = 'monthly' and p.for_month = mo.mon
group by m.id;

-- পাবলিক (ওয়েবসাইটে দেখানোর জন্য, ব্যক্তিগত তথ্য ছাড়া)
create or replace view v_public_stats as
select
  (select coalesce(sum(amount),0) from payments) + (select coalesce(sum(amount),0) from donations) as total_fund,
  (select coalesce(sum(amount),0) from payments) as total_contributions,
  (select coalesce(sum(amount),0) from donations) as total_donations,
  (select coalesce(sum(amount),0) from loans) as total_loaned,
  (select coalesce(sum(amount),0) from loan_repayments) as total_repaid,
  (select coalesce(sum(amount),0) from payments  where date_trunc('month',paid_on)    = date_trunc('month',current_date))
 +(select coalesce(sum(amount),0) from donations where date_trunc('month',donated_on) = date_trunc('month',current_date)) as month_collected,
  (select coalesce(sum(amount),0) from loans where date_trunc('month',issued_on) = date_trunc('month',current_date)) as month_loaned,
  (select count(*) from members)::int as members,
  (select count(*) from members where status = 'active')::int as active_members,
  (select count(distinct member_id) from loans)::int as borrowers,
  (select coalesce(sum(beneficiaries),0) from programs)::int as program_beneficiaries,
  (select coalesce(sum(copies),0) from books)::int as books,
  (select count(*) from books)::int as book_titles;

create or replace view v_monthly_summary as
select d::date as month,
  (select coalesce(sum(amount),0) from payments  where date_trunc('month',paid_on)    = d)
 +(select coalesce(sum(amount),0) from donations where date_trunc('month',donated_on) = d) as collected,
  (select coalesce(sum(amount),0) from loans           where date_trunc('month',issued_on) = d) as loaned,
  (select coalesce(sum(amount),0) from loan_repayments where date_trunc('month',paid_on)   = d) as repaid,
  (select count(*) from members where date_trunc('month', join_date) <= d)::int as members
from generate_series(date_trunc('month', current_date) - interval '11 months', date_trunc('month', current_date), interval '1 month') d;

create or replace view v_public_loans as
select l.id,
  case when s.show_borrower_names then m.name else regexp_replace(m.name, '\s+\S+$', ' ***') end as borrower,
  l.amount, l.term_months, l.issued_on, l.due_on,
  case when l.amount <= coalesce(r.repaid,0) then 'paid'
       when current_date > l.due_on then 'overdue' else 'running' end as status
from loans l
join members m on m.id = l.member_id
cross join settings s
left join (select loan_id, sum(amount) repaid from loan_repayments group by loan_id) r on r.loan_id = l.id;

create or replace view v_public_donations as
select id, case when anonymous then 'নাম প্রকাশে অনিচ্ছুক' else donor_name end as donor,
  amount, purpose, donated_on
from donations;

revoke all on v_member_dues from anon;
grant select on v_public_stats, v_monthly_summary, v_public_loans, v_public_donations to anon, authenticated;

-- ---------- row level security ----------
do $$ declare t text; begin
  foreach t in array array['settings','members','profiles','applications','payments','donations','loans','loan_repayments','books','book_lendings','events','programs','committee','posts','pages','contact_messages','chat_logs','activity_log'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
  -- কমিটি (staff) সব টেবিলে পড়া-লেখা করতে পারবে, profiles ছাড়া
  foreach t in array array['settings','members','applications','payments','donations','loans','loan_repayments','books','book_lendings','events','programs','committee','posts','pages','contact_messages','chat_logs','activity_log'] loop
    execute format('drop policy if exists staff_all on %I', t);
    execute format('create policy staff_all on %I for all using (is_staff()) with check (is_staff())', t);
  end loop;
  -- ওয়েবসাইটের কনটেন্ট সবাই পড়তে পারবে
  foreach t in array array['settings','books','events','programs','committee','pages'] loop
    execute format('drop policy if exists public_read on %I', t);
    execute format('create policy public_read on %I for select using (true)', t);
  end loop;
  -- যে কেউ আবেদন, বার্তা ও চ্যাট পাঠাতে পারবে
  foreach t in array array['applications','contact_messages','chat_logs'] loop
    execute format('drop policy if exists public_insert on %I', t);
    execute format('create policy public_insert on %I for insert with check (true)', t);
  end loop;
end $$;

drop policy if exists public_read on posts;
create policy public_read on posts for select using (is_published);

-- সদস্য শুধু নিজের তথ্য দেখবে
drop policy if exists own_member on members;
create policy own_member on members for select using (id = my_member());
drop policy if exists own_payments on payments;
create policy own_payments on payments for select using (member_id = my_member());
drop policy if exists own_loans on loans;
create policy own_loans on loans for select using (member_id = my_member());
drop policy if exists own_repayments on loan_repayments;
create policy own_repayments on loan_repayments for select using (loan_id in (select id from loans where member_id = my_member()));

-- profiles: নিজেরটা দেখা; ভূমিকা বদলাতে পারবেন শুধু অ্যাডমিন
drop policy if exists own_profile on profiles;
create policy own_profile on profiles for select using (id = auth.uid() or is_staff());
drop policy if exists admin_profiles on profiles;
create policy admin_profiles on profiles for all using (my_role() = 'admin') with check (my_role() = 'admin');

-- ---------- storage (ছবি ও ডকুমেন্ট) ----------
insert into storage.buckets (id, name, public) values ('media','media', true), ('documents','documents', false)
on conflict (id) do nothing;

drop policy if exists "media public read" on storage.objects;
create policy "media public read" on storage.objects for select using (bucket_id = 'media');
drop policy if exists "media staff write" on storage.objects;
create policy "media staff write" on storage.objects for insert with check (bucket_id = 'media' and public.is_staff());
drop policy if exists "media staff modify" on storage.objects;
create policy "media staff modify" on storage.objects for update using (bucket_id = 'media' and public.is_staff());
drop policy if exists "media staff delete" on storage.objects;
create policy "media staff delete" on storage.objects for delete using (bucket_id = 'media' and public.is_staff());
drop policy if exists "documents staff" on storage.objects;
create policy "documents staff" on storage.objects for all using (bucket_id = 'documents' and public.is_staff()) with check (bucket_id = 'documents' and public.is_staff());


-- ----------------------------------------------------------------
-- 002_public_site.sql
-- ----------------------------------------------------------------

-- =============================================================
-- ধাপ ৩: পাবলিক ওয়েবসাইট
-- Supabase > SQL Editor এ পেস্ট করে Run চাপুন (ধাপ ১ এর পরে)
-- =============================================================

-- পাঠাগারের বই কতগুলো পাঠাগারে আছে (কে নিয়েছে তা প্রকাশ না করে)
create or replace view v_book_availability as
select b.id, b.title, b.author, b.category, b.copies, b.shelf, b.cover_url, b.added_on,
  (b.copies - coalesce(o.out_count, 0))::int as available
from books b
left join (select book_id, count(*) out_count from book_lendings where returned_on is null group by book_id) o on o.book_id = b.id;
grant select on v_book_availability to anon, authenticated;

-- ওয়েবসাইটের ফর্মে স্প্যাম ঠেকাতে লেখার দৈর্ঘ্যের সীমা
alter table contact_messages drop constraint if exists contact_len;
alter table contact_messages add constraint contact_len check (char_length(message) <= 3000 and char_length(name) <= 120);
alter table applications drop constraint if exists app_len;
alter table applications add constraint app_len check (char_length(name) <= 120 and char_length(coalesce(address,'')) <= 400);

-- সদস্য নিজের পোর্টাল থেকে বই ধারের ইতিহাস দেখতে পারবেন
drop policy if exists own_lendings on book_lendings;
create policy own_lendings on book_lendings for select using (member_id = my_member());

-- সংবাদের জন্য সূচি
create index if not exists posts_published on posts (published_on desc) where is_published;
create index if not exists events_date on events (event_date);


-- ----------------------------------------------------------------
-- 003_chatbot.sql
-- ----------------------------------------------------------------

-- =============================================================
-- ধাপ ৪: চ্যাট সহকারী
-- Supabase > SQL Editor এ পেস্ট করে Run চাপুন (ধাপ ১ ও ২ এর পরে)
-- =============================================================

-- সেটিংসে চ্যাটবটের নিয়ন্ত্রণ (API কী ডেটাবেসে থাকে না, থাকে .env.local এ)
alter table settings add column if not exists chat_enabled  boolean not null default true;
alter table settings add column if not exists chat_provider text    not null default 'gemini';
alter table settings add column if not exists chat_model    text;
alter table settings add column if not exists chat_notes    text;
alter table settings drop constraint if exists chat_provider_ok;
alter table settings add constraint chat_provider_ok check (chat_provider in ('gemini', 'openrouter'));

-- চ্যাট লগে: কোন প্রশ্নের উত্তর দেওয়া যায়নি তা চিহ্নিত করা
alter table chat_logs add column if not exists unanswered boolean not null default false;
alter table chat_logs add column if not exists session_id text;
create index if not exists chat_logs_created on chat_logs (created_at desc);
create index if not exists chat_logs_unanswered on chat_logs (created_at desc) where unanswered;
alter table chat_logs drop constraint if exists chat_len;
alter table chat_logs add constraint chat_len check (char_length(question) <= 600);

-- চ্যাট লগ এখন শুধু সার্ভার (service role) লেখে, তাই সবার জন্য খোলা লেখার অনুমতি বন্ধ
drop policy if exists public_insert on chat_logs;


-- ----------------------------------------------------------------
-- 004_accounts_notifications.sql
-- ----------------------------------------------------------------

-- =============================================================
-- ধাপ ৫: নিবন্ধন ও প্রোফাইল, ইমেইল/ফোনে লগইন, বিজ্ঞপ্তি, দুই ভাষা
-- Supabase > SQL Editor এ পেস্ট করে Run চাপুন (ধাপ ১-৪ এর পরে)
-- =============================================================

-- ---------- সদস্য ও আবেদনের নতুন তথ্য ----------
alter table members add column if not exists mother_name text;
alter table members add column if not exists email text;
alter table members add column if not exists verified_at timestamptz;
-- যারা আগে থেকেই সদস্য, তাদের যাচাইকৃত ধরা হলো
update members set verified_at = coalesce(created_at, now()) where verified_at is null;

alter table applications add column if not exists mother_name text;
alter table applications add column if not exists email text;
alter table applications add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table applications add column if not exists pay_method text;      -- আবেদনকারী যে মাধ্যমে ফি পাঠিয়েছেন বলে জানিয়েছেন
alter table applications add column if not exists pay_trx text;         -- ট্রানজ্যাকশন আইডি, কমিটি মিলিয়ে দেখবে
alter table applications add column if not exists pay_claimed_at timestamptz;
create unique index if not exists applications_user_uq on applications (user_id) where user_id is not null;

-- ---------- লগইন পরিচয়: মোবাইল বা ইমেইল ----------
alter table profiles add column if not exists phone text;
alter table profiles add column if not exists email text;
update profiles p set phone = m.phone from members m where p.member_id = m.id and p.phone is null;
create unique index if not exists profiles_phone_uq on profiles (phone) where phone is not null;
create unique index if not exists profiles_email_uq on profiles (lower(email)) where email is not null;

-- আবেদনকারী নিজের আবেদন দেখতে পারবেন; নতুন আবেদন এখন শুধু সার্ভার (service role) তৈরি করে
drop policy if exists own_application on applications;
create policy own_application on applications for select using (user_id = auth.uid());
drop policy if exists public_insert on applications;
alter table applications drop constraint if exists app_len;
alter table applications add constraint app_len check (char_length(name) <= 120 and char_length(coalesce(address,'')) <= 400 and char_length(coalesce(pay_trx,'')) <= 80);

-- ---------- সেটিংস ----------
alter table settings add column if not exists pay_methods   jsonb   not null default '[]';  -- বিকাশ, রকেট, নগদ, ব্যাংক
alter table settings add column if not exists notify_email  boolean not null default true;
alter table settings add column if not exists notify_sms    boolean not null default true;
alter table settings add column if not exists notify_last_run date;

-- ---------- বিজ্ঞপ্তি ----------
create table if not exists notifications (
  id            uuid primary key default gen_random_uuid(),
  recipient_key text not null,                         -- সদস্যের id বা (সদস্য হওয়ার আগে) লগইনের id
  member_id     uuid references members(id) on delete cascade,
  user_id       uuid references auth.users(id) on delete cascade,
  kind          text not null,
  dedupe_key    text not null default '',              -- একই বিজ্ঞপ্তি দুইবার যাওয়া ঠেকায়
  title         text not null,
  body          text not null,
  read_at       timestamptz,
  email_status  text,
  sms_status    text,
  created_at    timestamptz not null default now(),
  unique (recipient_key, kind, dedupe_key)
);
create index if not exists notifications_user on notifications (user_id, created_at desc);
create index if not exists notifications_member on notifications (member_id, created_at desc);
create index if not exists notifications_recent on notifications (created_at desc);
alter table notifications enable row level security;
drop policy if exists staff_all on notifications;
create policy staff_all on notifications for all using (is_staff()) with check (is_staff());
drop policy if exists own_notifications on notifications;
create policy own_notifications on notifications for select using (user_id = auth.uid() or member_id = my_member());

-- ---------- ইংরেজি অনুবাদের ক্যাশ (এআই একবার অনুবাদ করলে আবার করতে হয় না) ----------
create table if not exists translations (
  id         text primary key,        -- ভাষা:লেখার হ্যাশ
  lang       text not null,
  source     text not null,
  result     text not null,
  created_at timestamptz not null default now()
);
alter table translations enable row level security;   -- কোনো পলিসি নেই: শুধু সার্ভার পড়ে ও লেখে


-- ----------------------------------------------------------------
-- 005_menus_layout.sql
-- ----------------------------------------------------------------

-- =============================================================
-- ধাপ ৬: মেনু বিল্ডার (ড্রপডাউন ও মেগা মেনু), হেডার ও ফুটার ডিজাইনার
-- Supabase > SQL Editor এ পেস্ট করে Run চাপুন (ধাপ ১-৫ এর পরে)
-- =============================================================

create table if not exists menu_items (
  id         uuid primary key default gen_random_uuid(),
  location   text not null check (location in ('header', 'footer-1', 'footer-2', 'footer-3', 'footer-bottom')),
  parent_id  uuid references menu_items(id) on delete cascade,   -- ড্রপডাউন বা মেগা মেনুর ভেতরের আইটেম
  label      text not null,
  label_en   text,
  url        text not null default '#',
  new_tab    boolean not null default false,
  icon       text,
  descr      text,
  descr_en   text,
  sort       int not null default 0,
  visible    boolean not null default true,
  is_mega    boolean not null default false,
  mega       jsonb not null default '{}',                         -- মেগা মেনুর ডানদিকের ব্লক (নতুন বই, অনুষ্ঠান, সংবাদ, নিজের কার্ড)
  created_at timestamptz default now()
);
create index if not exists menu_items_loc on menu_items (location, sort);
alter table menu_items enable row level security;
drop policy if exists public_read on menu_items;
create policy public_read on menu_items for select using (visible);
drop policy if exists staff_all on menu_items;
create policy staff_all on menu_items for all using (is_staff()) with check (is_staff());

alter table settings add column if not exists header_cfg jsonb not null default '{}';
alter table settings add column if not exists footer_cfg jsonb not null default '{}';

-- শুরুর মেনু (শুধু মেনু পুরোপুরি খালি থাকলে)
do $$
declare lib uuid;
begin
  if not exists (select 1 from menu_items) then
    insert into menu_items (location, label, label_en, url, sort) values
      ('header', 'হোম', 'Home', '/', 1), ('header', 'আমাদের কথা', 'About', '/about', 2),
      ('header', 'সেবা', 'Services', '/services', 3), ('header', 'স্বচ্ছতা', 'Transparency', '/transparency', 4);
    insert into menu_items (location, label, label_en, url, sort, is_mega, mega)
      values ('header', 'পাঠাগার', 'Library', '/library', 5, true,
        '{"blocks":[{"type":"books","title":"নতুন বই","title_en":"New books","count":4}]}'::jsonb)
      returning id into lib;
    insert into menu_items (location, parent_id, label, label_en, url, sort, icon, descr, descr_en) values
      ('header', lib, 'সব বই', 'All books', '/library', 1, '📚', 'ইসলামিক ও জীবনমুখী বইয়ের তালিকা', 'Islamic and life-skills books'),
      ('header', lib, 'নতুন বই', 'New arrivals', '/library?cat=new', 2, '✨', 'সম্প্রতি যুক্ত হওয়া বই', 'Recently added books');
    insert into menu_items (location, label, label_en, url, sort) values
      ('header', 'অনুষ্ঠান', 'Events', '/events', 6), ('header', 'কমিটি', 'Committee', '/committee', 7),
      ('header', 'সংবাদ', 'News', '/news', 8), ('header', 'যোগাযোগ', 'Contact', '/contact', 9),
      ('footer-1', 'আমাদের কথা', 'About us', '/about', 1), ('footer-1', 'কার্যনির্বাহী কমিটি', 'Executive committee', '/committee', 2),
      ('footer-1', 'সংবাদ', 'News', '/news', 3), ('footer-1', 'অনুষ্ঠান', 'Events', '/events', 4),
      ('footer-2', 'সদস্য হোন', 'Join us', '/join', 1), ('footer-2', 'আয়-ব্যয়ের হিসাব', 'Accounts', '/transparency', 2),
      ('footer-2', 'পাঠাগার', 'Library', '/library', 3), ('footer-2', 'সহায়তা ও প্রশ্নোত্তর', 'Help and FAQ', '/support', 4),
      ('footer-2', 'শর্তাবলী', 'Terms', '/terms', 5), ('footer-2', 'গোপনীয়তা নীতি', 'Privacy policy', '/privacy', 6);
  end if;
end $$;


-- ----------------------------------------------------------------
-- 006_records_admin.sql
-- ----------------------------------------------------------------

-- =============================================================
-- ধাপ ৭: রিপোর্ট ও ফিল্টার, সেবার রেকর্ড, লগইনের ইতিহাস, কমিটির প্রোফাইল
-- Supabase > SQL Editor এ পেস্ট করে Run চাপুন (ধাপ ১-৬ এর পরে)
-- =============================================================

-- ---------- লগইনের ইতিহাস (সফল ও ব্যর্থ চেষ্টা) ----------
create table if not exists login_events (
  id         bigserial primary key,
  user_id    uuid references auth.users(id) on delete set null,
  identifier text,                 -- যে মোবাইল/ইমেইল দিয়ে চেষ্টা (ব্যর্থ হলে আংশিক লুকানো)
  role       text,
  audience   text,                 -- সদস্য না কমিটির ট্যাব
  ok         boolean not null,
  reason     text,
  ip         text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists login_events_recent on login_events (created_at desc);
alter table login_events enable row level security;
drop policy if exists admin_read on login_events;
create policy admin_read on login_events for select using (my_role() = 'admin');   -- লেখে শুধু সার্ভার

-- ---------- কে কোন সেবা নিল (ডায়াবেটিস পরীক্ষা, শীতবস্ত্র, শিক্ষাবৃত্তি ইত্যাদি) ----------
create table if not exists service_records (
  id          uuid primary key default gen_random_uuid(),
  program_id  uuid references programs(id) on delete set null,
  service     text not null,                     -- সেবার নাম (সেবা মুছে গেলেও থাকে)
  person_name text not null,
  phone       text,
  member_id   uuid references members(id) on delete set null,
  served_on   date not null default current_date,
  quantity    int  not null default 1 check (quantity > 0),
  note        text,
  created_by  uuid references auth.users(id),
  created_at  timestamptz default now()
);
create index if not exists service_records_date on service_records (served_on desc);
alter table service_records enable row level security;
drop policy if exists staff_all on service_records;
create policy staff_all on service_records for all using (is_staff()) with check (is_staff());

-- ---------- দাতার পদবী ও সদস্যের সাথে যোগ ----------
alter table donations add column if not exists donor_title text;
alter table donations add column if not exists member_id uuid references members(id) on delete set null;
create index if not exists donations_date on donations (donated_on desc);
create index if not exists payments_date on payments (paid_on desc);
create index if not exists loans_date on loans (issued_on desc);

-- ---------- কমিটির প্রোফাইল ----------
alter table committee add column if not exists email text;
alter table committee add column if not exists bio text;
alter table committee add column if not exists facebook text;
alter table committee add column if not exists is_founder boolean not null default false;
-- কমিটির মোবাইল ও ইমেইল ওয়েবসাইটের ভিজিটর (anon) কখনো পড়তে পারবে না
revoke select on committee from anon;
grant select (id, name, role, duty, photo_url, sort, bio, facebook, is_founder) on committee to anon;

-- ---------- সদস্য পেজে দেখানো (সদস্য চাইলে লুকাতে পারবেন) ----------
alter table members add column if not exists show_public boolean not null default true;


-- ----------------------------------------------------------------
-- 007_site_polish.sql
-- ----------------------------------------------------------------

-- =============================================================
-- ধাপ ৮: যোগাযোগের বাড়তি তথ্য (দ্বিতীয় ফোন, ইউটিউব, ম্যাপ, অফিসের সময়)
-- Supabase > SQL Editor এ পেস্ট করে Run চাপুন (ধাপ ১-৭ এর পরে)
-- =============================================================
alter table settings add column if not exists phone2       text;
alter table settings add column if not exists youtube      text;
alter table settings add column if not exists map_url      text;
alter table settings add column if not exists office_hours text;


-- ----------------------------------------------------------------
-- 008_public_members.sql
-- ----------------------------------------------------------------

-- ধাপ ৯: ওয়েবসাইটে "আমাদের সদস্য" পাতা (কার্ড ও পপআপ)
-- 001 থেকে 007 আগে চালানো থাকতে হবে। বারবার চালালেও সমস্যা নেই।

alter table members  add column if not exists public_hidden      boolean not null default false;  -- true হলে এই সদস্য পাবলিক পাতায় আসবেন না
alter table settings add column if not exists members_page_on    boolean not null default true;   -- সদস্য পাতা চালু/বন্ধ
alter table settings add column if not exists members_show_money boolean not null default true;   -- মাসিক চাঁদা, মোট জমা ও ঋণের অঙ্ক দেখানো হবে কিনা

-- পাবলিক ভিউ: ফোন, এনআইডি, ঠিকানা, ইমেইল কখনোই নেই
create or replace view v_public_members as
select m.id, m.member_no, m.name, m.photo_url, m.join_date, m.status, (m.verified_at is not null) as verified,
  ((extract(year from age(current_date, m.join_date)) * 12 + extract(month from age(current_date, m.join_date)))::int + 1) as months_since,
  case when s.members_show_money then m.monthly_amount end as monthly_amount,
  case when s.members_show_money then coalesce(p.total_paid, 0) end as total_paid,
  coalesce(p.paid_months, 0) as paid_months,
  coalesce(l.loan_count, 0) as loan_count,
  case when s.members_show_money then coalesce(l.loan_total, 0) end as loan_total,
  case when s.members_show_money then greatest(coalesce(l.loan_total, 0) - coalesce(l.repaid, 0), 0) end as loan_balance,
  coalesce(b.books, 0) as books_borrowed,
  s.members_show_money as money_visible
from members m
cross join settings s
left join (select member_id, sum(amount) total_paid, count(*) filter (where type = 'monthly') paid_months from payments group by member_id) p on p.member_id = m.id
left join (select ln.member_id, count(*) loan_count, sum(ln.amount) loan_total, sum(coalesce(r.repaid, 0)) repaid
           from loans ln left join (select loan_id, sum(amount) repaid from loan_repayments group by loan_id) r on r.loan_id = ln.id
           group by ln.member_id) l on l.member_id = m.id
left join (select member_id, count(*) books from book_lendings where member_id is not null group by member_id) b on b.member_id = m.id
where s.id = 1 and s.members_page_on and not m.public_hidden and m.status <> 'cancelled';

grant select on v_public_members to anon, authenticated;

-- হেডার ও ফুটারের মেনুতে "সদস্য" লিংক (আগে থেকে না থাকলে)
insert into menu_items (location, label, label_en, url, sort)
select 'header', 'সদস্য', 'Members', '/members', 7 where not exists (select 1 from menu_items where url = '/members' and location = 'header');
insert into menu_items (location, label, label_en, url, sort)
select 'footer-1', 'আমাদের সদস্য', 'Our members', '/members', 5 where not exists (select 1 from menu_items where url = '/members' and location = 'footer-1');


-- ----------------------------------------------------------------
-- 009_security_email.sql
-- ----------------------------------------------------------------

-- ধাপ ১৪: নিরাপত্তা ও ইমেইল-ভিত্তিক লগইন
-- 001 থেকে 008 আগে চালানো থাকতে হবে। বারবার চালালেও সমস্যা নেই।

-- অ্যাডমিন লগইনে দুই-ধাপ (OTP) চালু/বন্ধ: অ্যাডমিন > সেটিংস > নিরাপত্তা থেকে বদলানো যায় (ডিফল্ট চালু)
alter table settings add column if not exists admin_mfa boolean not null default true;

-- সংগঠনের ঠিকানা
update settings set address = 'রামচন্দ্রপুর (বাগান), কাহারোল, দিনাজপুর' where id = 1;

-- SMS খরচ বাঁচাতে বন্ধ রাখা হলো (বিজ্ঞপ্তি অ্যাপ ও ইমেইলে যাবে)। দরকার হলে সেটিংস থেকে আবার চালু করা যায়।
update settings set notify_sms = false where id = 1;


-- ----------------------------------------------------------------
-- 010_karje_hasana_terms.sql
-- ----------------------------------------------------------------

-- করজে হাসানা গ্রহণের শর্তাবলী (কমিটির দেওয়া ১৫টি)। অ্যাডমিন > সেটিংস থেকে পরে বদলানো যাবে।
update settings set loan_terms = array[
  'আবেদনকারীকে পাঁচ ওয়াক্ত নামাজ আদায়কারী হতে হবে।',
  'আবেদনকারীকে সংগঠনের সদস্য হতে হবে অথবা কমিটির অনুমোদিত যোগ্যতা থাকতে হবে।',
  'প্রকৃত আর্থিক প্রয়োজন থাকতে হবে।',
  'নির্ধারিত আবেদনপত্র পূরণ করতে হবে।',
  'ঋণের অর্থ বৈধ ও প্রয়োজনীয় কাজে ব্যবহার করতে হবে।',
  'ঋণের ওপর কোনো প্রকার সুদ বা অতিরিক্ত অর্থ নেওয়া যাবে না।',
  'নির্ধারিত সময় অনুযায়ী ঋণের অর্থ পরিশোধ করতে হবে।',
  'প্রয়োজনে একজন জামিনদার দিতে হবে।',
  'ঋণ গ্রহণের আবেদন কার্যনির্বাহী কমিটির অনুমোদন সাপেক্ষে মঞ্জুর হবে।',
  'ঋণ পরিশোধে আর্থিক সমস্যা হলে কমিটির কাছে সময় বৃদ্ধির আবেদন করা যাবে।',
  'ঋণ গ্রহণের পর সম্পূর্ণ অর্থ পরিশোধ করলে পরবর্তী ঋণ গ্রহণের জন্য ন্যূনতম ৩ (তিন) মাস অপেক্ষা করতে হবে।',
  'আবেদনকারীকে শান্ত, ভদ্র, মার্জিত ও শৃঙ্খলাপরায়ণ হতে হবে।',
  'কোনো ধরনের উগ্র আচরণ, অসদাচরণ, হুমকি বা বিশৃঙ্খলাপূর্ণ কর্মকাণ্ড করা যাবে না।',
  'মিথ্যা তথ্য দিয়ে ঋণ গ্রহণ করা যাবে না।',
  'মাদক, জুয়া ও অন্যান্য অবৈধ কর্মকাণ্ডে ঋণের অর্থ ব্যবহার করা যাবে না।'
] where id = 1;

-- ----------------------------------------------------------------
-- 011_org_name.sql
-- ----------------------------------------------------------------

-- সংগঠনের নতুন পূর্ণ নাম (অ্যাডমিন > সেটিংস থেকে পরে বদলানো যাবে)
update settings set org_name = 'পুনর্ভবা হিলফুল ফুজুল যুব সংঘ ও পাঠাগার' where id = 1;

-- ===== 012_push_notifications.sql =====
-- ফোনে পুশ নোটিফিকেশন: কোন অ্যাকাউন্টের কোন ডিভাইসে পাঠাতে হবে।
-- শুধু সার্ভার (service role) পড়ে ও লেখে; তাই RLS চালু, কোনো পলিসি নেই।
create table if not exists push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz default now()
);
create index if not exists push_subscriptions_user on push_subscriptions(user_id);
alter table push_subscriptions enable row level security;
