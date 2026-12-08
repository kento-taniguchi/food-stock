-- 0002：メンバーを外したら、招待リンクを新しくする（F-12）
-- 外された人が古い招待リンクで、もう一度参加できないようにするため。
-- Supabase の SQL Editor に貼り付けて実行する。

-- メンバーを外す（家の作成者だけ。自分自身は外せない）
create or replace function public.remove_member(p_user_id uuid)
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

  -- 外せたときだけ、招待リンクを新しくする（古いリンクは使えなくなる）
  if found then
    update public.households
    set invite_token = gen_random_uuid()
    where id = v_household_id;
  end if;
end;
$$;

-- 作り直しても権限は引き継がれるが、念のため同じ設定にしておく
revoke execute on function public.remove_member(uuid) from public, anon;
grant execute on function public.remove_member(uuid) to authenticated;
