begin;

create extension if not exists pgcrypto with schema extensions;
create schema if not exists transfer_pilot;
revoke all on schema transfer_pilot from public, anon, authenticated;

create table if not exists transfer_pilot.settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  signing_secret text check (signing_secret ~ '^[a-f0-9]{64}$'),
  check (not enabled or signing_secret is not null)
);
revoke all on transfer_pilot.settings from public, anon, authenticated;
insert into transfer_pilot.settings (singleton) values (true) on conflict (singleton) do nothing;

create or replace function transfer_pilot.verify(proof text, email text default null)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  settings transfer_pilot.settings%rowtype;
  current_hour text := floor(extract(epoch from statement_timestamp()) / 3600)::bigint::text;
  parts text[];
  signed_message text;
begin
  select * into settings from transfer_pilot.settings where singleton;
  if not found then return false; end if;
  if not settings.enabled then return true; end if;

  if email is null then
    parts := regexp_match(proof, '^pm1\.([0-9]{1,9})\.([a-f0-9]{32})\.([a-f0-9]{64})$');
    if parts is null or parts[1] <> current_hour then return false; end if;
    signed_message := 'session:' || parts[1] || ':' || parts[2];
  else
    parts := regexp_match(proof, '^ps1\.([0-9]{1,9})\.([a-f0-9]{64})$');
    if parts is null or parts[1] <> current_hour then return false; end if;
    signed_message := 'signup:' || parts[1] || ':' || lower(btrim(email));
  end if;

  return extensions.hmac(signed_message, settings.signing_secret, 'sha256') = decode(parts[array_length(parts, 1)], 'hex');
end;
$$;
revoke execute on function transfer_pilot.verify(text, text) from public, anon, authenticated;

create or replace function transfer_pilot.allowed_request()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select transfer_pilot.verify(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-te-pilot-session');
$$;
revoke execute on function transfer_pilot.allowed_request() from public, anon;
grant execute on function transfer_pilot.allowed_request() to authenticated;

create or replace function public.transfer_pilot_before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if transfer_pilot.verify(event #>> '{user,user_metadata,pilot_proof}', coalesce(event #>> '{user,email}', '')) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message',
    'Ingresa la clave vigente desde Transferencias Express para crear una cuenta de prueba.'));
end;
$$;
revoke execute on function public.transfer_pilot_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.transfer_pilot_before_user_created(jsonb) to supabase_auth_admin;

-- These restrictive policies combine with the existing ownership policies.
drop policy if exists profiles_pilot_required on public.profiles;
create policy profiles_pilot_required on public.profiles as restrictive for all to authenticated
  using ((select transfer_pilot.allowed_request())) with check ((select transfer_pilot.allowed_request()));

drop policy if exists saved_recipients_pilot_required on public.saved_recipients;
create policy saved_recipients_pilot_required on public.saved_recipients as restrictive for all to authenticated
  using ((select transfer_pilot.allowed_request())) with check ((select transfer_pilot.allowed_request()));

drop policy if exists user_transfers_pilot_required on public.user_transfers;
create policy user_transfers_pilot_required on public.user_transfers as restrictive for all to authenticated
  using ((select transfer_pilot.allowed_request())) with check ((select transfer_pilot.allowed_request()));

commit;
