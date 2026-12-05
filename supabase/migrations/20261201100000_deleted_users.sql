create table app.deleted_users (
  user_id text primary key,
  deleted_at timestamptz not null default now()
);

alter table app.deleted_users enable row level security;

revoke all on app.deleted_users from public, anon, authenticated;
grant all on app.deleted_users to service_role;

create function app.delete_account()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller text := app.current_user_id();
  removed integer;
begin
  if caller is null then
    raise exception 'no caller' using errcode = '28000';
  end if;
  delete from app.deleted_users where deleted_at < now() - interval '1 day';
  insert into app.deleted_users (user_id) values (caller)
  on conflict (user_id) do update set deleted_at = now();
  delete from app.users where id = caller;
  get diagnostics removed = row_count;
  return removed = 1;
end
$$;

revoke all on function app.delete_account() from public, anon;
grant execute on function app.delete_account() to authenticated, service_role;

create or replace function app.ensure_user(p_tier text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller text := app.current_user_id();
  current_tier text;
begin
  if caller is null then
    raise exception 'no caller' using errcode = '28000';
  end if;
  if p_tier not in ('free', 'plus') then
    raise exception 'unknown tier' using errcode = '22023';
  end if;
  if exists (select 1 from app.deleted_users where user_id = caller) then
    raise exception 'account deleted' using errcode = 'BT401';
  end if;
  insert into app.users (id, tier) values (caller, p_tier)
  on conflict (id) do nothing;
  select tier into current_tier from app.users where id = caller;
  return current_tier;
end
$$;
