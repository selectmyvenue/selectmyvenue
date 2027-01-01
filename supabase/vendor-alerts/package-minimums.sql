-- Apply only to the existing SMV routing trigger. Direct quotes are explicit requests.
CREATE OR REPLACE FUNCTION public.smv_route_vendor_lead()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.share_with not in ('matches','selected') or new.tracking_hash is null then return new; end if;
 insert into public.smv_vendor_inbox(request_id,vendor_id)
 select new.id, v.id from public.smv_vendors v
 where v.account_id is not null and v.review='approved'
 and (v.payment='free' or (v.payment='verified' and v.expires_at>now()))
 and (
   (new.kind='quote' and new.share_with='selected' and v.id=new.vendor_id)
   or (new.kind='match' and new.share_with='matches' and new.vendor_id is null
    and v.category=new.category and v.city=new.city
    and (new.occasion is null or (v.profile->'events') ? new.occasion)
    and exists (
     select 1 from jsonb_array_elements(v.profile->'packages') p
     cross join lateral (select coalesce(
       substring(p->>'minGuests' from '^([1-9][0-9]{0,5})$')::int,
       substring(lower(trim(p->>'info')) from '^minimum[[:space:]]+([1-9][0-9]{0,5})[[:space:]]+(?:guests?|pax|people)[.]?$')::int,
       0) as minimum) m
     where (p->>'unit'<>'guest' or m.minimum=0 or new.guests>=m.minimum)
     and (new.budget is null or
       (p->>'price')::bigint * case p->>'unit' when 'guest' then new.guests when 'event' then 1 when 'day' then 1 end <= new.budget)
    )
   )
 )
 and not exists(select 1 from public.smv_vendor_calendar c where c.vendor_id=v.id and c.day=new.event_day
    and (new.slot='full' or c.slot='full' or c.slot=new.slot))
 order by (lower(v.profile->>'area')=lower(new.locality)) desc nulls last,
   (select max(i.created_at) from public.smv_vendor_inbox i where i.vendor_id=v.id) asc nulls first, random()
 limit 3;
 return new;
end $function$;
