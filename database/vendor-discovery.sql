-- Preserve the existing vendor enquiries and their service-only permissions.
alter table public.smv_vendor_requests
  drop constraint smv_vendor_requests_kind_check,
  add constraint smv_vendor_requests_kind_check check (kind in ('callback','quote','match')),
  add column category text, add column city text, add column occasion text,
  add constraint smv_match_scope check (kind <> 'match' or (vendor_id is null and category is not null and city is not null));
