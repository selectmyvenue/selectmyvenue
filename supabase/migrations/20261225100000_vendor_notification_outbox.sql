-- Vendor notifications: durable queue only. No network delivery or customer contact is triggered here.
-- Deploy the authenticated delivery worker separately after sender/consent verification.
begin;
set local lock_timeout = '4s';

create table public.smv_vendor_notification_outbox (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.smv_vendor_requests(id) on delete cascade,
  vendor_id uuid not null references public.smv_vendors(id) on delete cascade,
  channel text not null check (channel in ('email','whatsapp')),
  template text not null default 'new_vendor_enquiry',
  state text not null default 'held' check (state in ('held','queued','sending','sent','failed','cancelled')),
  attempts integer not null default 0 check (attempts between 0 and 10),
  next_attempt_at timestamptz,
  sent_at timestamptz,
  provider_message_id text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id,vendor_id,channel,template)
);
create index smv_vendor_notification_outbox_dispatch
  on public.smv_vendor_notification_outbox (state,next_attempt_at,created_at)
  where state in ('queued','failed');

alter table public.smv_vendor_notification_outbox enable row level security;
revoke all on public.smv_vendor_notification_outbox from public,anon,authenticated;
grant select,insert,update,delete on public.smv_vendor_notification_outbox to service_role;

-- Enqueue only for explicitly shared, newly routed enquiries.
-- All notifications remain HELD until a separate approved worker validates recipient,
-- marketing/transactional consent, provider configuration and channel eligibility.
create function public.smv_hold_vendor_notifications()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if exists (
    select 1 from public.smv_vendor_requests r
    where r.id = new.request_id
      and r.share_with in ('matches','selected')
      and r.tracking_hash is not null
      and r.created_at >= now() - interval '90 days'
  ) then
    insert into public.smv_vendor_notification_outbox(request_id,vendor_id,channel)
    values (new.request_id,new.vendor_id,'email'),
           (new.request_id,new.vendor_id,'whatsapp')
    on conflict (request_id,vendor_id,channel,template) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.smv_hold_vendor_notifications() from public,anon,authenticated;
create trigger smv_hold_vendor_notifications_after_route
after insert on public.smv_vendor_inbox
for each row execute function public.smv_hold_vendor_notifications();

-- Withdrawal must prevent any unsent notification from being delivered.
create function public.smv_cancel_withdrawn_vendor_notifications()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if new.share_with = 'withdrawn' and old.share_with is distinct from 'withdrawn' then
    update public.smv_vendor_notification_outbox
    set state = 'cancelled', updated_at = now()
    where request_id = new.id and state in ('held','queued','failed');
  end if;
  return new;
end;
$$;
revoke all on function public.smv_cancel_withdrawn_vendor_notifications() from public,anon,authenticated;
create trigger smv_cancel_withdrawn_vendor_notifications_after_update
after update of share_with on public.smv_vendor_requests
for each row execute function public.smv_cancel_withdrawn_vendor_notifications();
commit;
