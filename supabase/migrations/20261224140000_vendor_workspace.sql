-- Separate vendor accounts. These identities never receive staff or partner JWTs.
begin;
set local lock_timeout = '4s';
create table public.smv_vendor_accounts(
 id uuid primary key default gen_random_uuid(), handle text not null unique,
 salt text not null, verifier text not null, recovery_hash text not null,
 created_at timestamptz not null default now(), session_hash text unique, valid_until timestamptz
);
alter table public.smv_vendors
 add column account_id uuid unique references public.smv_vendor_accounts,
 add column cleared_by uuid,
 add column next_plan jsonb;
alter table public.smv_vendor_settings add column payee text;
alter table public.smv_vendor_requests
 add column share_with text not null default 'team' check(share_with in ('team','selected','matches','withdrawn')),
 add column tracking_hash text unique,
 add column event_day date, add column slot text check(slot in ('morning','evening','full')),
 add column guests integer, add column budget integer, add column locality text;
create table public.smv_vendor_inbox(
 request_id uuid references public.smv_vendor_requests on delete cascade,
 vendor_id uuid references public.smv_vendors on delete cascade,
 stage text not null default 'new' check(stage in ('new','contacted','quoted','follow-up','booked','lost','declined')),
 note text, follow_up date, quote_amount integer check(quote_amount>0), offer text, valid_to date,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(request_id,vendor_id)
);
create index smv_vendor_inbox_owner on public.smv_vendor_inbox(vendor_id,created_at desc);
create table public.smv_vendor_calendar(
 vendor_id uuid references public.smv_vendors on delete cascade, day date not null,
 slot text not null check(slot in ('morning','evening','full')), primary key(vendor_id,day,slot)
);
alter table public.smv_vendor_accounts enable row level security;
alter table public.smv_vendor_inbox enable row level security;
alter table public.smv_vendor_calendar enable row level security;
revoke all on public.smv_vendor_accounts,public.smv_vendor_inbox,public.smv_vendor_calendar from public,anon,authenticated;
grant select,insert,update,delete on public.smv_vendor_accounts,public.smv_vendor_inbox,public.smv_vendor_calendar to service_role;
-- Match only on NEW submissions. Old SMV-only enquiries are never re-used.
create function public.smv_route_vendor_lead() returns trigger language plpgsql set search_path='' as $$
begin
 if new.share_with not in ('matches','selected') or new.tracking_hash is null then return new; end if;
 insert into public.smv_vendor_inbox(request_id,vendor_id)
 select new.id, v.id from public.smv_vendors v
 where v.account_id is not null and v.review='approved'
 and (v.payment='free' or (v.payment='verified' and v.expires_at>now()))
 and (
   (new.kind='quote' and new.share_with='selected' and v.id=new.vendor_id)
   or (new.kind='match' and new.share_with='matches' and new.vendor_id is null
    and v.category=new.category and v.city=new.city
    and (new.occasion is null or (v.profile->'events') ? new.occasion)
    and (new.budget is null or exists (
     select 1 from jsonb_array_elements(v.profile->'packages') p
     where (p->>'price')::bigint * case p->>'unit' when 'guest' then new.guests when 'event' then 1 when 'day' then 1 end <= new.budget))
   )
 )
 and not exists(select 1 from public.smv_vendor_calendar c where c.vendor_id=v.id and c.day=new.event_day
    and (new.slot='full' or c.slot='full' or c.slot=new.slot))
 order by (lower(v.profile->>'area')=lower(new.locality)) desc nulls last,
   (select max(i.created_at) from public.smv_vendor_inbox i where i.vendor_id=v.id) asc nulls first, random()
 limit 3;
 return new;
end $$;
revoke all on function public.smv_route_vendor_lead() from public,anon,authenticated;
create trigger smv_route_after_insert after insert on public.smv_vendor_requests for each row execute function public.smv_route_vendor_lead();

-- Renewals and upgrades preserve access to the current subscription pending confirmation.
create function public.smv_vendor_change_plan(p_id uuid,p_actor uuid,p_revision int,p_ref text,p_price int,p_note text)
returns text language plpgsql set search_path='' as $$
declare v public.smv_vendors; n jsonb; t timestamptz:=now(); end_at timestamptz;
begin
 if not exists(select 1 from public.staff_profiles where user_id=p_actor and role='admin' and is_active) then raise exception 'Admin required'; end if;
 select * into strict v from public.smv_vendors where id=p_id for update;
 n:=v.next_plan;
 if v.revision is distinct from p_revision or n is null or v.review<>'approved' then raise exception 'Refresh plan'; end if;
 if p_ref='' and length(p_note)>=3 then
   update public.smv_vendors set next_plan=null,review_note=left(p_note,400),revision=revision+1 where id=p_id;
   return 'cancelled';
 end if;
 if p_price is distinct from (n->>'price')::int or p_price<=0 or p_ref !~ '^[A-Z0-9_-]{6,64}$' then raise exception 'Confirm full payment'; end if;
 if v.plan<>n->>'plan' and v.price>0 and v.expires_at>t then raise exception 'Term active'; end if;
 end_at:=greatest(t,v.expires_at)+make_interval(months=>case when n->>'term'='yearly' then 12 else 1 end);
 insert into public.smv_vendor_payments(reference,vendor_id,price,method,confirmed_by) values(p_ref,p_id,p_price,'manual',p_actor);
 update public.smv_vendors set plan=n->>'plan',term=n->>'term',price=p_price,payment='verified',method='manual',
   confirmed_by=p_actor,confirmed_ref=p_ref,paid_at=t,reported_ref=null,expires_at=end_at,revision=revision+1,next_plan=null where id=p_id;
 return 'approved';
end $$;
revoke all on function public.smv_vendor_change_plan(uuid,uuid,int,text,int,text) from public,anon,authenticated;
grant execute on function public.smv_vendor_change_plan(uuid,uuid,int,text,int,text) to service_role;
commit;
