begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  nationality text check (char_length(nationality) <= 60),
  document_id text check (char_length(document_id) <= 50),
  phone_country text default '+56' check (phone_country in ('+56', '+1', '+58', '+57', '+51', '+55')),
  phone text check (char_length(phone) <= 24),
  default_payment_method text check (char_length(default_payment_method) <= 120),
  updated_at timestamptz not null default now()
);

create table if not exists public.saved_recipients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  alias text check (char_length(alias) <= 120),
  destination_country text not null check (destination_country in ('CL', 'US', 'VE', 'CO', 'PE', 'BR')),
  recipient_name text not null check (char_length(btrim(recipient_name)) between 1 and 120),
  recipient_document text not null check (char_length(btrim(recipient_document)) between 1 and 50),
  bank text not null check (char_length(btrim(bank)) between 1 and 120),
  account_type text not null check (char_length(account_type) between 1 and 60),
  account_number text not null check (char_length(btrim(account_number)) between 1 and 120),
  recipient_email text check (char_length(recipient_email) <= 254),
  created_at timestamptz not null default now(),
  unique (user_id, bank, account_number)
);

create table if not exists public.user_transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id text not null check (request_id ~ '^TRF-[0-9]{8}-[0-9]{4}$'),
  origin_amount text check (char_length(origin_amount) <= 40),
  origin_currency text check (origin_currency in ('CLP', 'USD', 'VES', 'COP', 'PEN', 'BRL')),
  dest_amount text check (char_length(dest_amount) <= 40),
  dest_currency text check (dest_currency in ('CLP', 'USD', 'VES', 'COP', 'PEN', 'BRL')),
  recipient_name text check (char_length(recipient_name) <= 120),
  -- El enlace privado verifica el acceso en Apps Script. Un código TRF nunca autoriza la consulta.
  tracking_token text check (tracking_token ~ '^[a-f0-9]{32}$'),
  created_at timestamptz not null default now(),
  unique (user_id, request_id)
);

alter table public.user_transfers add column if not exists tracking_token text check (tracking_token ~ '^[a-f0-9]{32}$');
create index if not exists saved_recipients_owner_date on public.saved_recipients (user_id, created_at desc, id desc);
create index if not exists user_transfers_owner_date on public.user_transfers (user_id, created_at desc, id desc);

create or replace function public.create_transfer_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(left(btrim(new.raw_user_meta_data ->> 'full_name'), 120), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.create_transfer_profile() from public, anon, authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users for each row execute function public.create_transfer_profile();

insert into public.profiles (id, full_name)
select id, nullif(left(btrim(raw_user_meta_data ->> 'full_name'), 120), '')
from auth.users
on conflict (id) do nothing;

alter table public.profiles enable row level security;
alter table public.saved_recipients enable row level security;
alter table public.user_transfers enable row level security;

revoke all on public.profiles, public.saved_recipients, public.user_transfers from public, anon, authenticated;
grant select, insert, update, delete on public.profiles, public.saved_recipients, public.user_transfers to authenticated;

drop policy if exists profiles_own_select on public.profiles;
create policy profiles_own_select on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists profiles_own_insert on public.profiles;
create policy profiles_own_insert on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists profiles_own_update on public.profiles;
create policy profiles_own_update on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists profiles_own_delete on public.profiles;
create policy profiles_own_delete on public.profiles
  for delete to authenticated using ((select auth.uid()) = id);

drop policy if exists saved_recipients_own_select on public.saved_recipients;
create policy saved_recipients_own_select on public.saved_recipients
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists saved_recipients_own_insert on public.saved_recipients;
create policy saved_recipients_own_insert on public.saved_recipients
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists saved_recipients_own_update on public.saved_recipients;
create policy saved_recipients_own_update on public.saved_recipients
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists saved_recipients_own_delete on public.saved_recipients;
create policy saved_recipients_own_delete on public.saved_recipients
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists user_transfers_own_select on public.user_transfers;
create policy user_transfers_own_select on public.user_transfers
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists user_transfers_own_insert on public.user_transfers;
create policy user_transfers_own_insert on public.user_transfers
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists user_transfers_own_update on public.user_transfers;
create policy user_transfers_own_update on public.user_transfers
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists user_transfers_own_delete on public.user_transfers;
create policy user_transfers_own_delete on public.user_transfers
  for delete to authenticated using ((select auth.uid()) = user_id);

commit;
