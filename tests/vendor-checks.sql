do $$
declare
 v uuid:=gen_random_uuid(); ref uuid:=gen_random_uuid(); t uuid; r integer; finish timestamptz;
begin
 if has_table_privilege('anon','public.smv_vendor_login_codes','select')
    or has_table_privilege('authenticated','public.smv_vendor_login_codes','insert')
    or not has_table_privilege('service_role','public.smv_vendor_login_codes','delete')
    or not (select relrowsecurity from pg_class where oid='public.smv_vendor_login_codes'::regclass)
    or has_table_privilege('anon','public.smv_vendor_gateway','select')
    or has_table_privilege('authenticated','public.smv_vendor_challenges','select')
    or has_function_privilege('anon','public.smv_claim_vendor_alerts(uuid)','execute')
    or has_function_privilege('authenticated','public.smv_gateway_result(text,uuid,text,text,integer)','execute') then
   raise exception 'Unexpected public access';end if;
 if public.smv_vendor_reserve_message('otp') then raise exception 'Starts disabled';end if;
 update public.smv_vendor_message_limits set daily_cap=20;
 for i in 1..20 loop
   if not public.smv_vendor_reserve_message('otp') or not public.smv_vendor_reserve_message('enquiry') then raise exception 'Early cap';end if;
 end loop;
 if public.smv_vendor_reserve_message('otp') or public.smv_vendor_reserve_message('enquiry') then raise exception 'Limit exceeded';end if;
 update public.smv_vendor_message_limits set sent_day=current_date-2 where kind='otp';
 if not public.smv_vendor_reserve_message('otp') or public.smv_vendor_reserve_message('enquiry') then raise exception 'Daily reset';end if;
 insert into public.smv_vendors(id,account_id,phone,review,payment,plan,term,price,revision,notification_preferences)
 values(v,gen_random_uuid(),'6000000000','approved','free','free','monthly',0,0,
  '{"email":"team@example.invalid","emailEnabled":true,"whatsapp":true,"consent_at":"fixture"}');
 insert into public.smv_vendor_notification_outbox(vendor_id,channel) values(v,'email');
 update public.smv_vendors set phone_verified_at=now(),email_verified_at=now() where id=v;
 insert into public.smv_vendor_notification_outbox(vendor_id,channel) values(v,'whatsapp'),(v,'email');
 perform smv_private.dispatch_vendor_alerts();
 select token into strict t from public.smv_vendor_worker_ticket;
 if (select count(*) from public.smv_claim_vendor_alerts(t))<>2 then raise exception 'Queue or verification';end if;
 if (select count(*) from public.smv_claim_vendor_alerts(t))<>0 then raise exception 'Ticket replay';end if;
 if (select count(*) from public.smv_vendor_notification_outbox where state='held')<>1 then raise exception 'Old records must stay held';end if;
 update public.smv_vendors set phone='6000000001',notification_preferences='{}',
 next_plan='{"plan":"platinum","price":9999,"term":"yearly"}' where id=v;
 if exists(select from public.smv_vendors where phone_verified_at is not null or email_verified_at is not null) then raise exception 'Verification retained';end if;
 if public.smv_gateway_open(v,0,'plink_f',ref,'https://rzp.io/fixture',now()+interval '1 hour',1,'platinum','yearly') then raise exception 'Wrong price';end if;
 if not public.smv_gateway_open(v,0,'plink_f',ref,'https://rzp.io/fixture',now()+interval '1 hour',9999,'platinum','yearly') then raise exception 'Upgrade';end if;
 if public.smv_gateway_result('plink_f',ref,'paid','pay_a',999900)<>'paid' then raise exception 'Settlement';end if;
 perform public.smv_gateway_result('plink_f',ref,'paid','pay_a',999900);
 select expires_at,revision into strict finish,r from public.smv_vendors where id=v and payment='verified' and checkout_id is null and next_plan is null;
 if finish is distinct from (now()+interval '1 year') or r<>2 then raise exception 'Duplicate extension';end if;
 update public.smv_vendors set next_plan='{"plan":"platinum","price":999,"term":"monthly"}' where id=v;
 ref:=gen_random_uuid();
 if not public.smv_gateway_open(v,r,'plink_b',ref,'https://rzp.io/fixture',now()+interval '1 hour',999,'platinum','monthly') then raise exception 'Renewal';end if;
 perform public.smv_gateway_result('plink_b',ref,'paid','pay_b',99900);
 select expires_at,revision into strict finish,r from public.smv_vendors where id=v;
 if finish is distinct from (now()+interval '1 year'+interval '1 month') then raise exception 'Lost remaining term';end if;
 ref:=gen_random_uuid();
 update public.smv_vendors set next_plan='{"plan":"platinum","price":999,"term":"monthly"}' where id=v;
 perform public.smv_gateway_open(v,r,'plink_c',ref,'https://rzp.io/fixture',now()+interval '1 hour',999,'platinum','monthly');
 perform public.smv_gateway_result('plink_c',ref,'expired',null,99900);
 if public.smv_gateway_result('plink_c',ref,'paid','pay_c',99900)<>'review' then raise exception 'Late payment';end if;
 if (select expires_at from public.smv_vendors where id=v) is distinct from finish then raise exception 'Late payment extended plan';end if;
end $$;
rollback;
