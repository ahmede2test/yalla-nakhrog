-- PR #70 closing package: place events (owner analytics), owner
-- notifications (visitor messages + review decisions with read state),
-- and place ownership claims (a real owner can claim an existing place;
-- an admin approves the transfer). Additive only; the existing yn_*
-- functions are untouched.

create table if not exists app_private.place_events (
  place_id uuid not null,
  kind text not null check (kind in ('view', 'call', 'directions', 'message')),
  created_at timestamptz not null default now()
);
create index if not exists place_events_place_at_idx
  on app_private.place_events (place_id, created_at desc);
alter table app_private.place_events enable row level security;

create table if not exists app_private.owner_notification_reads (
  user_id uuid not null,
  event_key text not null,
  read_at timestamptz not null default now(),
  primary key (user_id, event_key)
);
alter table app_private.owner_notification_reads enable row level security;

create table if not exists app_private.place_claims (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references app.places (id) on delete cascade,
  claimant_id uuid not null,
  phone text not null,
  note text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);
create index if not exists place_claims_status_at_idx
  on app_private.place_claims (status, created_at desc);
alter table app_private.place_claims enable row level security;

-- Record one analytics event for a published place. Callable by visitors
-- (anon) so views/calls/directions count without an account; the API layer
-- rate-limits floods. Returns false for unknown/unpublished places.
create or replace function public.yn_place_event(p_place uuid, p_kind text)
returns boolean language sql security definer set search_path = ''
as $$
  with ins as (
    insert into app_private.place_events (place_id, kind)
    select p.id, p_kind from app.places p
    where p.id = p_place
      and p.published is not null
      and p.deleted_at is null
      and p_kind in ('view', 'call', 'directions', 'message')
    returning 1
  )
  select exists (select 1 from ins);
$$;
revoke execute on function public.yn_place_event(uuid, text) from public;
grant execute on function public.yn_place_event(uuid, text) to anon, authenticated;

-- Owner dashboard numbers for the last 30 days, per owned place.
create or replace function public.yn_owner_analytics()
returns jsonb language sql security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.views desc), '[]'::jsonb)
  from (
    select
      p.id as place_id,
      p.name as name,
      count(e.kind) filter (where e.kind = 'view') as views,
      count(e.kind) filter (where e.kind = 'call') as calls,
      count(e.kind) filter (where e.kind = 'directions') as directions,
      count(e.kind) filter (where e.kind = 'message') as messages,
      (select count(*) from app.place_messages m
        join app.place_threads th on th.id = m.thread_id
        where th.place_id = p.id and m.sender_role = 'visitor'
          and m.created_at > now() - interval '30 days') as visitor_messages
    from app.places p
    left join app_private.place_events e
      on e.place_id = p.id and e.created_at > now() - interval '30 days'
    where p.owner_id = auth.uid() and p.deleted_at is null
    group by p.id, p.name
  ) t;
$$;
revoke execute on function public.yn_owner_analytics() from public;
grant execute on function public.yn_owner_analytics() to authenticated;

-- Latest owner notifications: threads whose newest visitor message changed,
-- plus approved/rejected submission decisions on owned places, each with
-- its read state from this user's read log.
create or replace function public.yn_owner_notifications()
returns jsonb language sql security definer set search_path = ''
as $$
  with my_places as (
    select id, name from app.places where owner_id = auth.uid() and deleted_at is null
  ),
  thread_events as (
    select
      'thread:' || th.id || ':' || lm.id as key,
      'message'::text as kind,
      mp.name as place_name,
      th.place_id as place_id,
      left(lm.body, 140) as body,
      lm.created_at as at,
      (select count(*) from app.place_messages c
        where c.thread_id = th.id and c.sender_role = 'visitor') as cnt
    from app.place_threads th
    join my_places mp on mp.id = th.place_id
    join lateral (
      select m.id, m.body, m.created_at from app.place_messages m
      where m.thread_id = th.id and m.sender_role = 'visitor'
      order by m.created_at desc limit 1
    ) lm on true
  ),
  decision_events as (
    select
      'dec:' || s.id as key,
      'decision'::text as kind,
      mp.name as place_name,
      s.place_id as place_id,
      case when s.status = 'approved'
        then 'تمت الموافقة على نسخة المكان ونشرها'
        else 'تم رفض آخر نسخة للمراجعة — راجع ملاحظة المراجع في طلباتك' end as body,
      s.created_at as at,
      1::bigint as cnt
    from app.submissions s
    join my_places mp on mp.id = s.place_id
    where s.status in ('approved', 'rejected')
  ),
  all_events as (
    select * from thread_events
    union all
    select * from decision_events
    order by at desc
    limit 20
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'key', e.key, 'kind', e.kind, 'place_name', e.place_name, 'place_id', e.place_id,
      'body', e.body, 'at', e.at, 'count', e.cnt, 'read', r.event_key is not null
    ) order by e.at desc
  ), '[]'::jsonb)
  from all_events e
  left join app_private.owner_notification_reads r
    on r.user_id = auth.uid() and r.event_key = e.key;
$$;
revoke execute on function public.yn_owner_notifications() from public;
grant execute on function public.yn_owner_notifications() to authenticated;

create or replace function public.yn_notifications_mark_read(p_keys jsonb)
returns boolean language sql security definer set search_path = ''
as $$
  insert into app_private.owner_notification_reads (user_id, event_key)
  select auth.uid(), k
  from jsonb_array_elements_text(coalesce(p_keys, '[]'::jsonb)) as k
  where auth.uid() is not null and length(k) between 1 and 200
  on conflict (user_id, event_key) do nothing;
  select true;
$$;
revoke execute on function public.yn_notifications_mark_read(jsonb) from public;
grant execute on function public.yn_notifications_mark_read(jsonb) to authenticated;

-- Whether the signed-in user may claim this place (published, and not
-- already theirs). `unclaimed` also covers signed-out views for the CTA.
create or replace function public.yn_place_claim_info(p_place uuid)
returns jsonb language sql security definer set search_path = '' stable
as $$
  select coalesce(
    (select jsonb_build_object(
        'exists', true,
        'unclaimed', p.owner_id is null or p.owner_id <> auth.uid(),
        'claimable', p.published is not null and p.deleted_at is null
          and auth.uid() is not null
          and (p.owner_id is null or p.owner_id <> auth.uid()),
        'signedIn', auth.uid() is not null
      ) from app.places p where p.id = p_place),
    '{"exists":false,"unclaimed":false,"claimable":false,"signedIn":false}'::jsonb);
$$;
revoke execute on function public.yn_place_claim_info(uuid) from public;
grant execute on function public.yn_place_claim_info(uuid) to anon, authenticated;

create or replace function public.yn_place_claim_submit(p_place uuid, p_phone text, p_note text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
begin
  if v_uid is null then return false; end if;
  if length(v_phone) < 8 or length(v_phone) > 20 then return false; end if;
  if length(coalesce(p_note, '')) > 500 then return false; end if;
  if not exists (
    select 1 from app.places p
    where p.id = p_place and p.published is not null and p.deleted_at is null
      and (p.owner_id is null or p.owner_id <> v_uid)
  ) then return false; end if;
  if exists (
    select 1 from app_private.place_claims c
    where c.place_id = p_place and c.claimant_id = v_uid and c.status = 'pending'
  ) then return false; end if;
  insert into app_private.place_claims (place_id, claimant_id, phone, note)
  values (p_place, v_uid, v_phone, nullif(left(p_note, 500), ''));
  return true;
end;
$$;
revoke execute on function public.yn_place_claim_submit(uuid, text, text) from public;
grant execute on function public.yn_place_claim_submit(uuid, text, text) to authenticated;

-- Admin inbox of ownership claims (latest 50). Non-admins get an empty list.
create or replace function public.yn_admin_claims()
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from app.accounts a where a.user_id = auth.uid() and a.role = 'admin'
  ) then
    return '[]'::jsonb;
  end if;
  return (
    select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc), '[]'::jsonb)
    from (
      select c.id, c.place_id, p.name as place_name, c.claimant_id,
             u.email as claimant_email, c.phone, c.note, c.status, c.created_at
      from app_private.place_claims c
      join app.places p on p.id = c.place_id
      left join auth.users u on u.id = c.claimant_id
      order by c.created_at desc
      limit 50
    ) t
  );
end;
$$;
revoke execute on function public.yn_admin_claims() from public;
grant execute on function public.yn_admin_claims() to authenticated;

-- Admin decision on a pending claim. Approval transfers place ownership.
create or replace function public.yn_claim_decide(p_claim uuid, p_decision text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  v_claim app_private.place_claims%rowtype;
begin
  if not exists (
    select 1 from app.accounts a where a.user_id = auth.uid() and a.role = 'admin'
  ) then
    return false;
  end if;
  if p_decision not in ('approved', 'rejected') then return false; end if;
  select * into v_claim
  from app_private.place_claims
  where id = p_claim and status = 'pending';
  if not found then return false; end if;
  update app_private.place_claims set status = p_decision where id = p_claim;
  if p_decision = 'approved' then
    update app.places
    set owner_id = v_claim.claimant_id
    where id = v_claim.place_id and deleted_at is null;
  end if;
  return true;
end;
$$;
revoke execute on function public.yn_claim_decide(uuid, text) from public;
grant execute on function public.yn_claim_decide(uuid, text) to authenticated;
