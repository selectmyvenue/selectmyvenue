-- Service-only vendor records. The public website never reads these tables directly.
create table public.smv_vendors (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 revision integer not null default 0,
 review text not null default 'pending' check (review in ('pending','approved','declined','paused')),
 reviewed_by uuid, reviewed_at timestamptz, review_note text not null default '',
 business text not null, category text not null, city text not null,
 phone text not null check (phone ~ '^[6-9][0-9]{9}$'), owner_name text not null,
 profile jsonb not null, photo_paths text[] not null, access_hash text not null unique,
 consent_at timestamptz not null default now(),
 plan text not null, term text not null check(term in ('monthly','yearly')),
 price integer not null check(price>=0), method text not null,
 payment text not null check(payment in ('free','pending','reported','verified')),
 reported_ref text, confirmed_ref text, confirmed_by uuid, paid_at timestamptz,
 checkout_id text unique, checkout_url text,
 activated_at timestamptz, expires_at timestamptz,
 constraint smv_vendor_payment_gate check (
   (plan='free' and price=0 and payment='free') or
   (plan in ('basic','premium','platinum') and price>0 and payment<>'free')),
 constraint smv_vendor_public_gate check (review <> 'approved' or
   (activated_at is not null and (payment='free' or
    (payment='verified' and paid_at is not null and confirmed_ref is not null and expires_at is not null))))
);
create index smv_vendor_review_idx on public.smv_vendors (review,created_at desc);
create unique index smv_vendor_active_idx on public.smv_vendors (phone, category) where review in ('pending','approved','paused');
create table public.smv_vendor_payments (
 reference text primary key, vendor_id uuid not null references public.smv_vendors(id),
 price integer not null check(price>0), method text not null, confirmed_by uuid not null,
 confirmed_at timestamptz not null default now());
create index smv_vp_vendor on public.smv_vendor_payments(vendor_id);
create table public.smv_vendor_requests (
 id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
 vendor_id uuid references public.smv_vendors(id), kind text not null check (kind in ('callback','quote')),
 name text not null, phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
 brief text not null, handled boolean not null default false);
create index smv_vr_vendor on public.smv_vendor_requests(vendor_id,created_at desc);
create table public.smv_vendor_events (
 id bigint generated always as identity primary key, vendor_id uuid not null references public.smv_vendors(id),
 metric text not null check(metric in ('view','call','whatsapp')), created_at timestamptz not null default now());
create index smv_ve_vendor on public.smv_vendor_events(vendor_id,created_at desc);
create table public.smv_vendor_limits (
 scope text not null, period timestamptz not null, hits integer not null default 1,
 primary key(scope,period));
create index smv_vl_date on public.smv_vendor_limits(period);
create table public.smv_vendor_settings (
 id integer primary key check(id=1), upi text, updated_by uuid, updated_at timestamptz not null default now());
insert into public.smv_vendor_settings(id) values(1);
do $$
declare tab text;
begin
 foreach tab in array array['smv_vendors','smv_vendor_payments','smv_vendor_requests','smv_vendor_events','smv_vendor_limits','smv_vendor_settings'] loop
   execute format('alter table public.%I enable row level security', tab);
   execute format('revoke all on public.%I from public,anon,authenticated', tab);
   execute format('grant select,insert,update,delete on public.%I to service_role', tab);
 end loop;
end $$;
create function public.smv_vendor_limit(p_scope text,p_max int) returns boolean
language plpgsql set search_path='' as $$
declare n int;
begin
 if random() < 0.03 then delete from public.smv_vendor_limits where period < now() - interval '1 day'; end if;
 insert into public.smv_vendor_limits(scope,period) values(p_scope,date_trunc('hour',now()))
 on conflict (scope,period) do update set hits=public.smv_vendor_limits.hits+1 returning hits into n;
 return n<=p_max;
end $$;
-- Commit the payment audit record and transition atomically. A stale review cannot republish a newer decision.
create function public.smv_vendor_review(p_id uuid,p_revision int,p_actor uuid,p_action text,p_ref text,p_note text)
returns text language plpgsql set search_path='' as $$
declare v public.smv_vendors; t timestamptz:=now(); months int;
begin
 if not exists(select 1 from public.staff_profiles where user_id=p_actor and role='admin' and is_active) then raise exception 'Admin required'; end if;
 select * into strict v from public.smv_vendors where id=p_id for update;
 if v.revision <> p_revision then raise exception 'Refresh and retry'; end if;
 months:=case when v.term='yearly' then 12 else 1 end;
 if p_action in ('approve','renew') then
   if p_action='renew' and (v.price=0 or (v.review<>'approved' and not (v.review='paused' and v.expires_at<=t))) then raise exception 'Not renewable'; end if;
   if p_action='approve' and v.review not in ('pending','paused') then raise exception 'Not awaiting approval'; end if;
   if v.price>0 and (p_action='renew' or v.payment<>'verified') then
     if coalesce(p_ref,'') !~ '^[A-Z0-9_-]{6,64}$' then raise exception 'Payment reference required'; end if;
     insert into public.smv_vendor_payments(reference,vendor_id,price,method,confirmed_by)
     values(p_ref,v.id,v.price,'manual',p_actor);
     v.confirmed_ref:=p_ref; v.confirmed_by:=p_actor; v.paid_at:=t; v.payment:='verified';
     v.expires_at:=greatest(t,v.expires_at)+make_interval(months=>months);
   end if;
   if v.expires_at<=t then raise exception 'Expired plan'; end if;
   v.activated_at:=coalesce(v.activated_at,t); v.review:='approved';
 elsif p_action='pause' and v.review='approved' then v.review:='paused';
 elsif p_action='decline' and v.review='pending' then v.review:='declined';
 else raise exception 'Invalid decision'; end if;
 update public.smv_vendors set review=v.review,reviewed_by=p_actor,reviewed_at=t,review_note=left(p_note,400),
   confirmed_ref=v.confirmed_ref,confirmed_by=v.confirmed_by,paid_at=v.paid_at,payment=v.payment,
   activated_at=v.activated_at,expires_at=v.expires_at,revision=revision+1 where id=v.id;
 return v.review;
end $$;
revoke execute on function public.smv_vendor_review(uuid,int,uuid,text,text,text),public.smv_vendor_limit(text,int) from public,anon,authenticated;
grant execute on function public.smv_vendor_review(uuid,int,uuid,text,text,text),public.smv_vendor_limit(text,int) to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('smv-vendor-photos','smv-vendor-photos',false,1200000,array['image/jpeg']);
