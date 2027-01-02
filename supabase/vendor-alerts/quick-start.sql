-- Only newly enrolled passwordless accounts have a sign-in number. Public
-- and legacy contact numbers never become login credentials by migration.
alter table public.smv_vendor_accounts add column login_mobile text unique
  check (login_mobile ~ '^[6-9][0-9]{9}$');
alter table public.smv_vendors add column launch_plan jsonb
  check (launch_plan is null or (plan = 'free' and price = 0 and payment = 'free' and
    review in ('pending','declined') and next_plan is null and
    jsonb_typeof(launch_plan) = 'object' and launch_plan ?& array['plan','term','price','consented_at'] and
    launch_plan->>'plan' in ('basic','premium','platinum') and launch_plan->>'term' in ('monthly','yearly')));
create table public.smv_vendor_login_codes (
  target_hash text primary key,
  id uuid unique not null,
  proof text not null,
  expires_at timestamptz not null
);
alter table public.smv_vendor_login_codes enable row level security;
revoke all on public.smv_vendor_login_codes from public, anon, authenticated;
grant select,insert,update,delete on public.smv_vendor_login_codes to service_role;
