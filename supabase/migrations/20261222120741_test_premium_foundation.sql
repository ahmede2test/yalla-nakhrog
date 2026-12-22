-- TEST ONLY: closed foundation, no payment and no app endpoint yet.
begin;
alter table app_private.catalog_places add column premium_until timestamptz;
create function app_private.set_premium(p_place uuid,p_until timestamptz)
returns table(id uuid,premium_until timestamptz)
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid;
begin
 actor:=auth.uid();
 if actor is null or coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'aal'),'')<>'aal2'
    or not exists(select 1 from app_private.reviewers r where r.user_id=actor)
 then raise exception 'Reviewer with MFA required' using errcode='42501'; end if;
 if p_until is not null and (p_until<=now() or p_until>now()+interval '10 years')
 then raise exception 'Invalid expiry' using errcode='22023'; end if;
 return query update app_private.catalog_places p set premium_until=p_until where p.id=p_place returning p.id,p.premium_until;
end $$;
revoke all on function app_private.set_premium(uuid,timestamptz) from public,anon,authenticated;
grant execute on function app_private.set_premium(uuid,timestamptz) to authenticated;
commit;
