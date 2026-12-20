-- Short one-time invite codes: 8 characters from an alphabet without look-alikes (no 0/O, 1/I/L).
-- 31^8 ≈ 8.5e11 combinations; codes stay one-time, 48-hour, hashed at rest, at most 20 open per family.
-- family_join still accepts the old 64-hex codes until they expire, and ignores spaces, hyphens and case.

create or replace function public.family_issue_invite(p_family_id uuid,p_role text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid:=auth.uid(); v_token text; v_expires timestamptz:=now()+interval '48 hours';
  v_alphabet constant text:='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea; v_byte int; v_i int; v_try int:=0;
begin
  perform 1 from public.families where id=p_family_id for update;
  if v_uid is null or not exists(select 1 from public.family_members where family_id=p_family_id and user_id=v_uid and role='admin') then raise exception '초대를 만들 권한이 없어요.'; end if;
  if p_role is null or p_role not in ('admin','giver','child') then raise exception '역할을 확인해 주세요.'; end if;
  if (select count(*) from public.family_invites where family_id=p_family_id and used_at is null and revoked_at is null and expires_at>now())>=20 then raise exception '사용하지 않은 초대가 많아요. 기존 초대를 취소해 주세요.'; end if;
  loop
    v_try:=v_try+1;
    v_token:='';
    while length(v_token)<8 loop
      -- gen_random_uuid() is a CSPRNG v4 UUID; bytes 6 and 8 carry version/variant bits, so skip them.
      v_bytes:=uuid_send(gen_random_uuid());
      for v_i in 0..15 loop
        continue when v_i in (6,8);
        v_byte:=get_byte(v_bytes,v_i);
        continue when v_byte>=248; -- 248 = 31*8: rejection keeps every character equally likely
        v_token:=v_token||substr(v_alphabet,(v_byte%31)+1,1);
        exit when length(v_token)=8;
      end loop;
    end loop;
    exit when not exists(select 1 from public.family_invites where token_hash=encode(sha256(convert_to(v_token,'UTF8')),'hex'));
    if v_try>=5 then raise exception '초대 코드를 만들지 못했어요. 다시 시도해 주세요.'; end if;
  end loop;
  insert into public.family_invites(family_id,token_hash,role,created_by,expires_at)
  values(p_family_id,encode(sha256(convert_to(v_token,'UTF8')),'hex'),p_role,v_uid,v_expires);
  return jsonb_build_object('code',v_token,'expiresAt',v_expires,'role',p_role);
end;
$$;

create or replace function public.family_join(p_token text,p_display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid:=auth.uid(); v_invite public.family_invites%rowtype; v_token text;
begin
  if v_uid is null then raise exception '먼저 로그인해 주세요.'; end if;
  v_token:=regexp_replace(coalesce(p_token,''),'[[:space:]-]','','g');
  if v_token ~ '^[a-fA-F0-9]{64}$' then v_token:=lower(v_token);
  elsif upper(v_token) ~ '^[A-HJKMNP-Z2-9]{8}$' then v_token:=upper(v_token);
  else v_token:=null; end if;
  if v_token is null or length(coalesce(btrim(p_display_name),'')) not between 1 and 30 then raise exception '초대 코드와 별명을 확인해 주세요.'; end if;
  if exists(select 1 from public.family_members where user_id=v_uid) then raise exception '이미 참여한 가족이 있어요.'; end if;
  -- Read identity first, then lock family -> invitation consistently with revoke/remove.
  select * into v_invite from public.family_invites where token_hash=encode(sha256(convert_to(v_token,'UTF8')),'hex');
  if not found then raise exception '사용할 수 없는 초대 코드예요. 새 초대를 요청해 주세요.'; end if;
  perform 1 from public.families where id=v_invite.family_id for update;
  select * into v_invite from public.family_invites where token_hash=encode(sha256(convert_to(v_token,'UTF8')),'hex') for update;
  if not found or v_invite.used_at is not null or v_invite.revoked_at is not null or v_invite.expires_at<=now() then raise exception '사용할 수 없는 초대 코드예요. 새 초대를 요청해 주세요.'; end if;
  if v_invite.role<>'child' and coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception '성인 가족 계정으로 로그인해 주세요.'; end if;
  -- Recheck the inviter: a removed administrator's unused invitation is not usable.
  if not exists(select 1 from public.family_members where user_id=v_invite.created_by and family_id=v_invite.family_id and role='admin') then raise exception '초대 권한이 만료됐어요. 새 초대를 요청해 주세요.'; end if;
  insert into public.family_members(user_id,family_id,display_name,role) values(v_uid,v_invite.family_id,btrim(p_display_name),v_invite.role);
  update public.family_invites set used_at=now() where id=v_invite.id;
  update public.families set revision=revision+1,updated_at=now() where id=v_invite.family_id;
  return v_invite.family_id;
end;
$$;
