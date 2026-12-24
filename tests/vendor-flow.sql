-- Synthetic fixtures, rolled back including new account and payment data.
begin;
do $$
declare a uuid; v uuid; r uuid; i int; admin_id uuid; n integer;
begin
 for i in 1..6 loop
   insert into public.smv_vendor_accounts(handle,salt,verifier,recovery_hash) values(gen_random_uuid()::text,'fixture','fixture','fixture') returning id into a;
   insert into public.smv_vendors(account_id,business,category,city,phone,owner_name,profile,photo_paths,access_hash,plan,term,price,method,payment,activated_at,review)
     values(a,'fixture','QA sample','Delhi','601098700'||i,'fixture','{"area":"Saket","events":["Wedding"],"packages":[{"price":500,"unit":"guest"}]}','{}',gen_random_uuid()::text,'free','monthly',0,'free','free',now(),case when i=1 then 'pending' else 'approved' end) returning id into v;
   if i=2 then insert into public.smv_vendor_calendar values(v,current_date+10,'evening'); end if;
 end loop;
 for i in 1..6 loop
   insert into public.smv_vendor_requests(kind,name,phone,brief,category,city,occasion,tracking_hash,share_with,event_day,slot,guests,budget,vendor_id)
    values(case when i=6 then 'quote' else 'match' end,'Test','6000000000','Test','QA sample',case when i=2 then 'Noida' else 'Delhi' end,case when i=3 then 'Birthday' else 'Wedding' end,gen_random_uuid()::text,
     case when i=1 then 'team' when i=6 then 'selected' else 'matches' end,current_date+10,'evening',200,case when i=4 then 99999 else 100000 end,case when i=6 then v else null end) returning id into r;
   select count(*) into n from public.smv_vendor_inbox where request_id=r;
   if n<>(case when i=5 then 3 when i=6 then 1 else 0 end) then raise exception 'Routing mismatch %: %',i,n; end if;
   if exists(select from public.smv_vendor_inbox b join public.smv_vendors d on d.id=b.vendor_id where b.request_id=r and (d.review<>'approved' or d.phone='6010987002' or (i=6 and d.id<>v))) then raise exception 'Invalid recipient'; end if;
 end loop;
 select user_id into admin_id from public.staff_profiles where role='admin' and is_active limit 1;
 if admin_id is not null then
   update public.smv_vendors set next_plan='{"plan":"premium","term":"yearly","price":4999}' where id=v;
   perform public.smv_vendor_change_plan(v,admin_id,0,'SMVROLLBACK001',4999,'');
   if not exists(select from public.smv_vendors where id=v and plan='premium' and expires_at>now()+interval '364 days' and payment='verified') then raise exception 'Activation error'; end if;
 end if;
end $$;
select 'passed' as routing;
rollback;
