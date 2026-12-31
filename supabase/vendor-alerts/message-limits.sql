-- Run after schema.sql. Both channels start disabled. Activation is separate.
set local lock_timeout='4s';
create table public.smv_vendor_message_limits(
 kind text primary key check(kind in ('otp','enquiry')),
 daily_cap smallint not null default 0 check(daily_cap between 0 and 20),
 sent_day date,
 used smallint not null default 0 check(used between 0 and 20)
);
alter table public.smv_vendor_message_limits enable row level security;
revoke all on public.smv_vendor_message_limits from public,anon,authenticated,service_role;
grant select on public.smv_vendor_message_limits to service_role;
grant update(sent_day,used) on public.smv_vendor_message_limits to service_role;
insert into public.smv_vendor_message_limits(kind) values('otp'),('enquiry');

-- Count each provider attempt, including retries. Parallel workers share a row lock.
create function public.smv_vendor_reserve_message(p_kind text) returns boolean language plpgsql set search_path='' as $$
declare today date:=(clock_timestamp() at time zone 'Asia/Kolkata')::date;
begin
 update public.smv_vendor_message_limits
 set used=case when sent_day=today then used+1 else 1 end,sent_day=today
 where kind=p_kind and daily_cap>0 and (sent_day is distinct from today or used<daily_cap);
 return found;
end $$;
revoke execute on function public.smv_vendor_reserve_message from public,anon,authenticated;
grant execute on function public.smv_vendor_reserve_message to service_role;
