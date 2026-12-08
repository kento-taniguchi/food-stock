-- 0003：家への参加を「作成者の許可制」にする（F-03 の変更）
-- 招待リンクを開いた人は「参加の申請」になり、家を作った人が許可して初めてメンバーになる。
-- Supabase の SQL Editor に全文を貼り付けて実行する。

-- ---------- 表 ----------

-- 参加の申請（user_id を主キーにして「1人1申請」にする）
create table public.join_requests (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index join_requests_household_id_idx on public.join_requests (household_id);

-- RLS を有効にし、ポリシーは作らない＝画面から直接は読み書きできない（下の関数からだけ扱う）
alter table public.join_requests enable row level security;

-- ---------- すぐ参加できる古い関数を削除 ----------
-- 残すと、画面を通さずに直接呼んで、許可なしで家に入れてしまうため
drop function if exists public.join_household(uuid);

-- ---------- 画面から呼ぶ関数（RPC） ----------

-- 招待リンクの家に参加を申請する
-- 戻り値：'member'（すでにこの家のメンバー）／'requested'（申請した）
create function public.request_join(p_token uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household_id uuid;
  v_current uuid;
begin
  if auth.uid() is null then
    raise exception 'ログインしてください';
  end if;

  select id into v_household_id from public.households where invite_token = p_token;
  if v_household_id is null then
    raise exception '招待リンクが正しくありません';
  end if;

  select household_id into v_current from public.household_members where user_id = auth.uid();
  if v_current = v_household_id then
    return 'member';
  elsif v_current is not null then
    raise exception 'すでに別の家に参加しています';
  end if;

  -- 別の家に申請中なら、新しい方に置き換える
  insert into public.join_requests (user_id, household_id)
  values (auth.uid(), v_household_id)
  on conflict (user_id) do update
    set household_id = excluded.household_id, created_at = now();

  return 'requested';
end;
$$;

-- 自分の申請先の家の名前（申請していなければ null）
create function public.get_my_join_request()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select h.name
  from public.join_requests r
  join public.households h on h.id = r.household_id
  where r.user_id = auth.uid();
$$;

-- 自分の申請を取り消す
create function public.cancel_join_request()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.join_requests where user_id = auth.uid();
$$;

-- 自分の家への申請一覧（家の作成者だけ。それ以外の人には何も返さない）
create function public.list_join_requests()
returns table (user_id uuid, display_name text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.user_id, p.display_name, r.created_at
  from public.join_requests r
  join public.households h on h.id = r.household_id
  join public.profiles p on p.id = r.user_id
  where h.id = public.my_household_id() and h.owner_id = auth.uid()
  order by r.created_at;
$$;

-- 申請を許可する（家の作成者だけ）
create function public.approve_join_request(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household_id uuid;
begin
  select id into v_household_id from public.households
  where id = public.my_household_id() and owner_id = auth.uid();
  if v_household_id is null then
    raise exception '参加を許可できるのは家を作った人だけです';
  end if;

  if not exists (
    select 1 from public.join_requests
    where user_id = p_user_id and household_id = v_household_id
  ) then
    raise exception 'この申請は見つかりません（取り消された可能性があります）';
  end if;

  -- 申請のあと別の家に入っていたら、申請を消してお知らせする
  if exists (select 1 from public.household_members where user_id = p_user_id) then
    delete from public.join_requests where user_id = p_user_id;
    raise exception 'この人はすでに別の家に参加しています';
  end if;

  insert into public.household_members (household_id, user_id)
  values (v_household_id, p_user_id);
  delete from public.join_requests where user_id = p_user_id;
end;
$$;

-- 申請を断る（家の作成者だけ）
create function public.reject_join_request(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household_id uuid;
begin
  select id into v_household_id from public.households
  where id = public.my_household_id() and owner_id = auth.uid();
  if v_household_id is null then
    raise exception '申請を断れるのは家を作った人だけです';
  end if;

  delete from public.join_requests
  where user_id = p_user_id and household_id = v_household_id;
end;
$$;

-- 家を作る（作った人は自動でメンバーになる）。申請が残っていれば消す
create or replace function public.create_household(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household_id uuid;
begin
  if auth.uid() is null then
    raise exception 'ログインしてください';
  end if;
  if exists (select 1 from public.household_members where user_id = auth.uid()) then
    raise exception 'すでに家に参加しています';
  end if;

  insert into public.households (name, owner_id)
  values (btrim(p_name), auth.uid())
  returning id into v_household_id;

  insert into public.household_members (household_id, user_id)
  values (v_household_id, auth.uid());

  delete from public.join_requests where user_id = auth.uid();

  return v_household_id;
end;
$$;

-- ---------- 関数はログインした人だけが呼べるようにする ----------

revoke execute on function public.request_join(uuid) from public, anon;
revoke execute on function public.get_my_join_request() from public, anon;
revoke execute on function public.cancel_join_request() from public, anon;
revoke execute on function public.list_join_requests() from public, anon;
revoke execute on function public.approve_join_request(uuid) from public, anon;
revoke execute on function public.reject_join_request(uuid) from public, anon;
revoke execute on function public.create_household(text) from public, anon;
grant execute on function public.request_join(uuid) to authenticated;
grant execute on function public.get_my_join_request() to authenticated;
grant execute on function public.cancel_join_request() to authenticated;
grant execute on function public.list_join_requests() to authenticated;
grant execute on function public.approve_join_request(uuid) to authenticated;
grant execute on function public.reject_join_request(uuid) to authenticated;
grant execute on function public.create_household(text) to authenticated;
