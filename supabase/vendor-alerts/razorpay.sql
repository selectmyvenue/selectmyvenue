-- Optional. Install before enabling hosted checkout. Keep human and automated receipt actors separate.
set local lock_timeout='4s';
create table public.smv_vendor_gateway (
 id text primary key check(id ~ '^plink_[a-zA-Z0-9]+$'),
 reference_id uuid not null unique, vendor_id uuid not null references public.smv_vendors,
 plan text not null check(plan in ('basic','premium','platinum')),term text not null check(term in ('monthly','yearly')),price integer not null check(price>0),
 state text not null default 'open' check(state in ('open','paid','expired','cancelled','review')),
 payment_id text unique,created_at timestamptz not null default now(),expires_at timestamptz not null,processed_at timestamptz
);
create index smv_gateway_history on public.smv_vendor_gateway(vendor_id,created_at desc);
alter table public.smv_vendor_gateway enable row level security;
revoke all on public.smv_vendor_gateway from public,anon,authenticated;
grant select,insert,update on public.smv_vendor_gateway to service_role;

create function public.smv_gateway_open(p_vendor uuid,p_revision integer,p_link text,p_ref uuid,p_url text,p_expires timestamptz,p_price integer,p_plan text,p_term text)
returns boolean language plpgsql set search_path='' as $$
declare v public.smv_vendors; q jsonb;
begin
 select * into strict v from public.smv_vendors where id=p_vendor for update;
 if v.revision is distinct from p_revision or v.checkout_id is not null or v.account_id is null
    or p_expires<=now() or p_url is null or p_url !~ '^https://rzp[.]io/' then return false;end if;
 if v.review='approved' and v.next_plan is not null and v.next_plan->>'reported' is null then q:=v.next_plan;
 elsif v.review='pending' and v.cleared_by is not null and v.payment='pending' and v.reported_ref is null then
   q:=jsonb_build_object('price',v.price,'plan',v.plan,'term',v.term);
 else return false; end if;
 if p_price is distinct from (q->>'price')::integer or p_plan is distinct from (q->>'plan') or p_term is distinct from (q->>'term') then return false;end if;
 insert into public.smv_vendor_gateway(id,reference_id,vendor_id,plan,term,price,expires_at) values(p_link,p_ref,p_vendor,p_plan,p_term,p_price,p_expires);
 update public.smv_vendors set checkout_id=p_link,checkout_url=p_url,revision=revision+1 where id=v.id;
 return true;
end $$;

create schema if not exists smv_private;
create function smv_private.invalidate_vendor_checkout() returns trigger language plpgsql set search_path='' as $$
begin
 if old.checkout_id is not null and row(old.review,old.plan,old.term,old.price,old.payment,old.next_plan,old.cleared_by,old.reported_ref,old.expires_at)
   is distinct from row(new.review,new.plan,new.term,new.price,new.payment,new.next_plan,new.cleared_by,new.reported_ref,new.expires_at)
 then new.checkout_id:=null;new.checkout_url:=null;end if;
 return new;
end $$;
revoke execute on function smv_private.invalidate_vendor_checkout from public,anon,authenticated;
create trigger smv_vendor_billing_guard before update on public.smv_vendors for each row execute function smv_private.invalidate_vendor_checkout();

create function public.smv_gateway_result(p_link text,p_ref uuid,p_state text,p_payment text,p_paise integer)
returns text language plpgsql set search_path='' as $$
declare g public.smv_vendor_gateway; v public.smv_vendors; t timestamptz:=now(); end_at timestamptz;
begin
 select * into g from public.smv_vendor_gateway where id=p_link and reference_id=p_ref for update;
 if not found then return 'unrelated';end if;
 if g.state in ('paid','review') then return g.state;end if;
 select * into strict v from public.smv_vendors where id=g.vendor_id for update;
 if p_state in ('expired','cancelled') then
   update public.smv_vendor_gateway set state=p_state,processed_at=t where id=g.id;
   update public.smv_vendors set checkout_id=null,checkout_url=null,revision=revision+1 where id=v.id and checkout_id=g.id;
   return p_state;
 end if;
 if p_state is distinct from 'paid' or p_payment is null or p_payment !~ '^pay_[a-zA-Z0-9]+$' or p_paise is distinct from g.price*100 then
   raise exception 'Unconfirmed amount';end if;
 if g.state<>'open' or v.checkout_id is distinct from g.id or
    not coalesce((v.review='pending' and v.payment='pending' and v.cleared_by is not null and v.reported_ref is null and v.plan=g.plan and v.term=g.term and v.price=g.price)
      or (v.review='approved' and v.next_plan->>'plan'=g.plan and v.next_plan->>'term'=g.term and (v.next_plan->>'price')::int=g.price and v.next_plan->>'reported' is null and
         (v.price=0 or v.plan=g.plan or v.expires_at<=t)),false) then
   update public.smv_vendor_gateway set state='review',payment_id=p_payment,processed_at=t where id=g.id;
   return 'review';
 end if;
 end_at:=greatest(t,v.expires_at)+make_interval(months=>case when g.term='yearly' then 12 else 1 end);
 update public.smv_vendors set review='approved',reviewed_by=case when review='pending' then cleared_by else reviewed_by end,
   reviewed_at=case when review='pending' then t else reviewed_at end,activated_at=coalesce(activated_at,t),
   plan=g.plan,term=g.term,price=g.price,payment='verified',method='razorpay',confirmed_by=null,confirmed_ref=p_payment,
   paid_at=t,reported_ref=null,expires_at=end_at,revision=revision+1,next_plan=null,checkout_id=null,checkout_url=null where id=v.id;
 update public.smv_vendor_gateway set state='paid',payment_id=p_payment,processed_at=t where id=g.id;
 return 'paid';
end $$;
revoke execute on function public.smv_gateway_open,public.smv_gateway_result from public,anon,authenticated;
grant execute on function public.smv_gateway_open,public.smv_gateway_result to service_role;
