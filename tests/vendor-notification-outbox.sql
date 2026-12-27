-- Execute against a disposable/staging database after the notification migration.
-- All fixture rows are rolled back. No network notifications are sent.
begin;
do $test$
declare
  v_account_id uuid;
  v_vendor_id uuid;
  v_request_id uuid;
  n int;
begin
  insert into public.smv_vendor_accounts(handle,salt,verifier,recovery_hash)
  values ('qa-' || replace(gen_random_uuid()::text,'-',''),'fixture','fixture','fixture')
  returning id into v_account_id;

  insert into public.smv_vendors
    (account_id,business,category,city,phone,owner_name,profile,photo_paths,
     access_hash,plan,term,price,method,payment,activated_at,review)
  values (v_account_id,'Notification QA','Photography','Delhi','6000000000','QA',
     '{"area":"Saket","events":["Wedding"],"packages":[{"price":500,"unit":"event"}]}',
     '{}',gen_random_uuid()::text,'free','monthly',0,'free','free',now(),'approved')
  returning id into v_vendor_id;

  -- Team-only request must not enter notification outbox.
  insert into public.smv_vendor_requests
    (kind,name,phone,brief,category,city,occasion,share_with)
  values ('match','QA','6000000000','Fixture','Photography','Delhi','Wedding','team')
  returning id into v_request_id;
  insert into public.smv_vendor_inbox(request_id,vendor_id) values(v_request_id,v_vendor_id);
  -- Avoid PL/pgSQL name-shadowing by checking total rows for the fixture vendor.
  select count(*) into n from public.smv_vendor_notification_outbox o where o.vendor_id=v_vendor_id;
  if n<>0 then raise exception 'Team-only request generated notifications'; end if;

  -- Explicit consent with private tracking token generates two HELD channel records.
  insert into public.smv_vendor_requests
    (kind,name,phone,brief,category,city,occasion,share_with,tracking_hash)
  values ('match','QA','6000000000','Fixture','Photography','Delhi','Wedding','team',
          encode(gen_random_bytes(32),'hex'))
  returning id into v_request_id;
  update public.smv_vendor_requests set share_with='matches' where id=v_request_id;
  insert into public.smv_vendor_inbox(request_id,vendor_id) values(v_request_id,v_vendor_id);
  select count(*) into n from public.smv_vendor_notification_outbox o
  where o.request_id=v_request_id and o.vendor_id=v_vendor_id and o.state='held';
  if n<>2 then raise exception 'Expected two held notifications; got %',n; end if;

  -- No duplicates on repeated routing attempts for the same vendor/request.
  insert into public.smv_vendor_notification_outbox(request_id,vendor_id,channel)
  values(v_request_id,v_vendor_id,'email')
  on conflict(request_id,vendor_id,channel,template) do nothing;
  select count(*) into n from public.smv_vendor_notification_outbox o
  where o.request_id=v_request_id and o.vendor_id=v_vendor_id;
  if n<>2 then raise exception 'Duplicate notification created'; end if;

  update public.smv_vendor_requests set share_with='withdrawn' where id=v_request_id;
  select count(*) into n from public.smv_vendor_notification_outbox o
  where o.request_id=v_request_id and o.state='cancelled';
  if n<>2 then raise exception 'Withdrawal did not cancel held notifications'; end if;
end
$test$;
select 'PASS: consent, held channels, deduplication, withdrawal' as result;
rollback;
