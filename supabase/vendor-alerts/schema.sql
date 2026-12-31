-- Vendor contact verification and delivery. Service role only. Existing outbox rows stay held.
set local lock_timeout='4s';
alter table public.smv_vendors add column phone_verified_at timestamptz,add column email_verified_at timestamptz;
alter table public.smv_vendor_notification_outbox add column consent_stamp text;
create table public.smv_vendor_challenges (
 account_id uuid not null references public.smv_vendor_accounts on delete cascade,channel text not null check(channel in ('mobile','email')),
 id uuid not null unique,session_hash text not null,target_hash text not null,proof text,expires_at timestamptz not null,verified_at timestamptz,
 primary key(account_id,channel)
);
create table public.smv_vendor_worker_ticket (
 token uuid primary key default gen_random_uuid(),
 expires_at timestamptz not null default now()+interval '90 seconds'
);
create index smv_vendor_alert_due on public.smv_vendor_notification_outbox(next_attempt_at) where state='queued';
alter table public.smv_vendor_challenges enable row level security;
alter table public.smv_vendor_worker_ticket enable row level security;

revoke all on public.smv_vendor_challenges,public.smv_vendor_worker_ticket from public,anon,authenticated;
grant select,insert,update,delete on public.smv_vendor_challenges,public.smv_vendor_worker_ticket to service_role;

create schema if not exists smv_private;
create function smv_private.vendor_contact_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if old.phone is distinct from new.phone and old.phone_verified_at is not distinct from new.phone_verified_at then new.phone_verified_at:=null; end if;
 if old.notification_preferences->>'email' is distinct from new.notification_preferences->>'email' then new.email_verified_at:=null; end if;
 return new;
end $$;
create trigger smv_vendor_contact_guard before update on public.smv_vendors for each row execute function smv_private.vendor_contact_guard();

create function smv_private.queue_vendor_alert() returns trigger language plpgsql set search_path='' as $$
declare v public.smv_vendors;
begin
 select * into v from public.smv_vendors where id=new.vendor_id;
 if v.review='approved' and (v.payment='free' or v.payment='verified' and v.expires_at>now())
   and v.notification_preferences->>'consent_at' is not null and
   ((new.channel='whatsapp' and v.phone_verified_at is not null and v.notification_preferences->>'whatsapp'='true') or
    (new.channel='email' and v.email_verified_at is not null and v.notification_preferences->>'emailEnabled'='true')) then
   new.consent_stamp:=v.notification_preferences->>'consent_at';new.state:='queued';new.next_attempt_at:=now();
 end if;
 return new;
end $$;
create trigger smv_queue_new_vendor_alert before insert on public.smv_vendor_notification_outbox for each row execute function smv_private.queue_vendor_alert();

create function public.smv_claim_vendor_alerts(p_ticket uuid) returns setof public.smv_vendor_notification_outbox language plpgsql set search_path='' as $$
begin
 delete from public.smv_vendor_worker_ticket where token=p_ticket and expires_at>now();
 if not found then return;end if;
 return query with batch as (
   select id from public.smv_vendor_notification_outbox where state='queued' and next_attempt_at<=now()
   order by next_attempt_at limit 10 for update skip locked
 )
 update public.smv_vendor_notification_outbox o set state='sending',updated_at=now(),attempts=attempts+1
 from batch where o.id=batch.id returning o.*;
end $$;
revoke execute on function public.smv_claim_vendor_alerts from public,anon,authenticated;
grant execute on function public.smv_claim_vendor_alerts to service_role;

-- Short-lived single-use tickets. No provider key or persistent credential in the cron job.
create function smv_private.run_vendor_channels() returns bigint language plpgsql set search_path='' as $$
declare ticket uuid;
begin
 insert into public.smv_vendor_worker_ticket default values returning token into ticket;
 return net.http_post(url:='https://uajqwyoqbbswkfiwosyw.supabase.co/functions/v1/smv-vendors?action=deliver-alerts',
 body:=jsonb_build_object('ticket',ticket),timeout_milliseconds:=30000);
end $$;
create function smv_private.dispatch_vendor_alerts() returns void language plpgsql set search_path='' as $$
begin
 delete from public.smv_vendor_challenges where expires_at<now();
 delete from public.smv_vendor_worker_ticket where expires_at<=now();
 update public.smv_vendor_notification_outbox set state='failed',last_error='Delivery unknown. Check provider.',updated_at=now()
 where state='sending' and updated_at<now()-interval '5 minutes';
 if exists(select 1 from public.smv_vendor_notification_outbox where state='queued' and next_attempt_at<=now()) then
   perform smv_private.run_vendor_channels();
 end if;
end $$;
revoke execute on function smv_private.dispatch_vendor_alerts,smv_private.queue_vendor_alert,smv_private.vendor_contact_guard,smv_private.run_vendor_channels from public,anon,authenticated,service_role;
select cron.schedule('smv-vendor-enquiry-alerts','* * * * *','select smv_private.dispatch_vendor_alerts()');
