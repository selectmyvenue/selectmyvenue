-- Run only in the ephemeral test cluster. No outbound request or scheduler.
begin;
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema cron;
create schema net;
create function cron.schedule(text,text,text) returns bigint language sql as 'select 1::bigint';
create function net.http_post(url text,body jsonb,timeout_milliseconds int) returns bigint language sql as 'select 1::bigint';
create table public.smv_vendor_accounts (id uuid primary key);
create table public.smv_vendors (
 id uuid primary key,account_id uuid,notification_preferences jsonb,phone text,review text,payment text,
 plan text,term text,price int,revision int,next_plan jsonb,checkout_id text,checkout_url text,
 cleared_by uuid,reported_ref text,reviewed_by uuid,reviewed_at timestamptz,activated_at timestamptz,
 expires_at timestamptz,method text,confirmed_by uuid,confirmed_ref text,paid_at timestamptz
);
create table public.smv_vendor_notification_outbox (
 id uuid primary key default gen_random_uuid(),vendor_id uuid,channel text,state text default 'held',
 next_attempt_at timestamptz, attempts int default 0,updated_at timestamptz,last_error text
);
