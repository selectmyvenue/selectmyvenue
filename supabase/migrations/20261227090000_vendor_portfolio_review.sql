-- Pending vendor profile changes are never selected by the public directory.
begin;
set local lock_timeout='4s';
alter table public.smv_vendors
 add column portfolio_draft jsonb,
 add column portfolio_state text check(portfolio_state in ('pending','approved','declined','withdrawn')),
 add column portfolio_note text,
 add column portfolio_reviewed_by uuid,
 add column portfolio_reviewed_at timestamptz,
 add column notification_preferences jsonb not null default '{}'::jsonb,
 add constraint smv_vendor_portfolio_pending check (
   (portfolio_state is not distinct from 'pending' and portfolio_draft is not null and jsonb_typeof(portfolio_draft)='object')
   or (portfolio_state is distinct from 'pending' and portfolio_draft is null)),
 add constraint smv_vendor_notification_object check(jsonb_typeof(notification_preferences)='object');
-- Existing table stays service-role-only.
create index smv_vendor_portfolio_pending_idx on public.smv_vendors(id) where portfolio_state='pending';
commit;
