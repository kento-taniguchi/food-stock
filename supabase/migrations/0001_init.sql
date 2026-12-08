-- =========================================================
-- フードストック：最初のデータベース定義
-- Supabase の SQL Editor に全文を貼って実行する
-- =========================================================

-- ---------- 表 ----------

-- ユーザーの表示名（Google アカウントの名前）
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now()
);

-- 家
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 30),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  invite_token uuid not null unique default gen_random_uuid(), -- 招待リンク用（推測されにくい乱数）
  created_at timestamptz not null default now()
);

-- 家のメンバー（user_id を一意にして「1人1家」を保証する）
create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- 食材
create table public.items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  location text not null check (location in ('fridge', 'freezer', 'pantry')),
  status text not null default 'ok' check (status in ('ok', 'low', 'out')),
  amount text check (char_length(amount) <= 20),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index items_household_id_idx on public.items (household_id);

-- ---------- 補助関数 ----------

-- 自分が所属している家の id（無ければ null）
create function public.my_household_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select household_id from public.household_members where user_id = auth.uid();
$$;

-- ---------- トリガー ----------

-- Google でログインした人の profiles を自動で作る
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(new.email, '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- このSQLを実行する前にログイン済みの人の profiles も作っておく
insert into public.profiles (id, display_name, avatar_url)
select
  id,
  coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name', split_part(email, '@', 1)),
  raw_user_meta_data ->> 'avatar_url'
from auth.users
on conflict (id) do nothing;

-- 食材を追加・変更するたびに：更新者と日時を記録／「ない」なら量メモを消す
create function public.items_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_by := auth.uid();
  new.updated_at := now();
  new.amount := nullif(btrim(new.amount), '');
  if new.status = 'out' then
    new.amount := null;
  end if;
  if tg_op = 'UPDATE' then
    new.household_id := old.household_id; -- 別の家へ移すことはできない
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

create trigger items_before_write
  before insert or update on public.items
  for each row execute function public.items_before_write();

-- ---------- RLS（自分の家のデータだけ） ----------

alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.items enable row level security;

-- profiles：自分と、同じ家のメンバーだけ読める
create policy "profiles_select_same_household" on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or id in (
      select user_id from public.household_members
      where household_id = public.my_household_id()
    )
  );

-- households：自分の家だけ読める。名前の変更は作成者だけ（作成・削除は関数経由）
create policy "households_select_own" on public.households
  for select to authenticated
  using (id = public.my_household_id());

create policy "households_update_owner" on public.households
  for update to authenticated
  using (id = public.my_household_id() and owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- household_members：同じ家のメンバーだけ読める（参加・外すのは関数経由）
create policy "members_select_same_household" on public.household_members
  for select to authenticated
  using (household_id = public.my_household_id());

-- items：自分の家の食材だけ 読む・追加・変更・削除
create policy "items_select_own" on public.items
  for select to authenticated
  using (household_id = public.my_household_id());

create policy "items_insert_own" on public.items
  for insert to authenticated
  with check (household_id = public.my_household_id());

create policy "items_update_own" on public.items
  for update to authenticated
  using (household_id = public.my_household_id())
  with check (household_id = public.my_household_id());

create policy "items_delete_own" on public.items
  for delete to authenticated
  using (household_id = public.my_household_id());

-- 家の名前の列だけ変更を許す（作成者・招待トークンを書き換えられないように）
revoke update on public.households from authenticated;
grant update (name) on public.households to authenticated;

-- ---------- 画面から呼ぶ関数（RPC） ----------

-- 家を作る（作った人は自動でメンバーになる）
create function public.create_household(p_name text)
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

  return v_household_id;
end;
$$;

-- 招待リンクの家の名前を見る（参加前の確認画面用）
create function public.get_invite(p_token uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select name from public.households where invite_token = p_token;
$$;

-- 招待リンクの家に参加する
create function public.join_household(p_token uuid)
returns uuid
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
    return v_household_id; -- すでにこの家のメンバー
  elsif v_current is not null then
    raise exception 'すでに別の家に参加しています';
  end if;

  insert into public.household_members (household_id, user_id)
  values (v_household_id, auth.uid());

  return v_household_id;
end;
$$;

-- メンバーを外す（家の作成者だけ。自分自身は外せない）
create function public.remove_member(p_user_id uuid)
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
    raise exception 'メンバーを外せるのは家を作った人だけです';
  end if;
  if p_user_id = auth.uid() then
    raise exception '自分自身は外せません';
  end if;

  delete from public.household_members
  where household_id = v_household_id and user_id = p_user_id;
end;
$$;

-- 関数はログインした人だけが呼べるようにする
revoke execute on function public.my_household_id() from public, anon;
revoke execute on function public.create_household(text) from public, anon;
revoke execute on function public.get_invite(uuid) from public, anon;
revoke execute on function public.join_household(uuid) from public, anon;
revoke execute on function public.remove_member(uuid) from public, anon;
grant execute on function public.my_household_id() to authenticated;
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.get_invite(uuid) to authenticated;
grant execute on function public.join_household(uuid) to authenticated;
grant execute on function public.remove_member(uuid) to authenticated;

-- ---------- Realtime（自動反映） ----------

alter publication supabase_realtime add table public.items;
