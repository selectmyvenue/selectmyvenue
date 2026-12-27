-- Synthetic rows, no upload or external delivery; all changes rolled back.
begin;
do $$
declare vendor uuid; account uuid; rev integer;
begin
 if has_table_privilege('anon','public.smv_vendors','select') or has_table_privilege('authenticated','public.smv_vendors','select') then
   raise exception 'Draft data must be service role only';
 end if;
 insert into public.smv_vendor_accounts(handle,salt,verifier,recovery_hash)
 values('qa-'||gen_random_uuid()::text,'fixture','fixture','fixture') returning id into account;
 insert into public.smv_vendors(account_id,business,category,city,phone,owner_name,profile,photo_paths,access_hash,plan,term,price,method,payment,activated_at,review)
 values(account,'QA Original','QA test service','Delhi','6010987019','QA','{"area":"Saket","events":["Wedding"],"packages":[{"price":500,"unit":"event"}]}',array['qa/original.jpg'],gen_random_uuid()::text,'free','monthly',0,'free','free',now(),'approved')
 returning id,revision into vendor,rev;
 update public.smv_vendors set portfolio_state='pending',portfolio_draft='{"business":"QA Proposed","photo_paths":["qa/proposed.jpg"]}',revision=rev+1 where id=vendor and revision=rev;
 if not exists(select 1 from public.smv_vendors where id=vendor and business='QA Original' and photo_paths=array['qa/original.jpg'] and portfolio_state='pending') then raise exception 'Public profile unexpectedly changed'; end if;
 update public.smv_vendors set business='wrong' where id=vendor and revision=rev;
 if found then raise exception 'Stale review accepted'; end if;
 begin
   update public.smv_vendors set portfolio_state='approved' where id=vendor;
   raise exception 'Invalid pending-state transition accepted';
 exception when check_violation then null;
 end;
 update public.smv_vendors set portfolio_state='approved',portfolio_draft=null,business='QA Proposed',photo_paths=array['qa/proposed.jpg'],revision=rev+2 where id=vendor and revision=rev+1;
 if not exists(select 1 from public.smv_vendors where id=vendor and business='QA Proposed' and portfolio_draft is null and photo_paths=array['qa/proposed.jpg']) then raise exception 'Approval failed'; end if;
 begin
   update public.smv_vendors set portfolio_state=null,portfolio_draft='{}' where id=vendor;
   raise exception 'Draft without pending state accepted';
 exception when check_violation then null;
 end;
end $$;
select 'PASS: private draft, state constraints, revision compare-and-swap, approval' as result;
rollback;
