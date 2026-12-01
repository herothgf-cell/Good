-- Phase 1-B: per-family game progress kept outside the family state JSON.
-- Browser roles never touch the table; two definer functions enforce membership, child-only writes and CAS.
create table public.game_saves (
  family_id uuid not null references public.families(id) on delete cascade,
  game text not null check (game in ('mazemath')),
  save jsonb not null check (jsonb_typeof(save) = 'object'),
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  updated_by uuid not null,
  primary key (family_id, game)
);
alter table public.game_saves enable row level security;
revoke all on public.game_saves from public, anon, authenticated;
grant all on public.game_saves to service_role;

create function public.game_save_get(p_game text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_family uuid; v_row public.game_saves%rowtype;
begin
  select family_id into v_family from public.family_members where user_id = auth.uid();
  if v_family is null then raise exception '가족 구성원만 게임 진행을 볼 수 있어요.' using errcode='42501'; end if;
  select * into v_row from public.game_saves where family_id = v_family and game = p_game;
  if not found then return null; end if;
  return jsonb_build_object('save', v_row.save, 'revision', v_row.revision, 'updatedAt', v_row.updated_at);
end;
$$;

create function public.game_save_put(p_game text, p_expected_revision bigint, p_save jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_family uuid; v_current bigint; v_next bigint;
begin
  select family_id into v_family from public.family_members where user_id = v_uid and role = 'child';
  if v_family is null then raise exception '아이 기기에서만 게임 진행을 저장할 수 있어요.' using errcode='42501'; end if;
  if p_game is distinct from 'mazemath' or p_expected_revision is null or p_expected_revision < 0
     or p_save is null or jsonb_typeof(p_save) <> 'object' or octet_length(p_save::text) > 300000 then
    raise exception '저장할 수 없는 게임 진행이에요.' using errcode='22023';
  end if;
  -- Serialize writers of one family with the same lock other family mutations take.
  perform 1 from public.families where id = v_family for update;
  select revision into v_current from public.game_saves where family_id = v_family and game = p_game;
  if coalesce(v_current, 0) <> p_expected_revision then
    return jsonb_build_object('conflict', true, 'revision', coalesce(v_current, 0));
  end if;
  v_next := coalesce(v_current, 0) + 1;
  insert into public.game_saves(family_id, game, save, revision, updated_at, updated_by)
    values (v_family, p_game, p_save, v_next, now(), v_uid)
  on conflict (family_id, game) do update
    set save = excluded.save, revision = excluded.revision, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  return jsonb_build_object('revision', v_next);
end;
$$;
revoke all on function public.game_save_get(text) from public, anon;
revoke all on function public.game_save_put(text, bigint, jsonb) from public, anon;
grant execute on function public.game_save_get(text), public.game_save_put(text, bigint, jsonb) to authenticated;
