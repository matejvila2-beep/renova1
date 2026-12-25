-- These workflows all require an authenticated RENOVA account and verify
-- auth.uid() internally. Remove anonymous execution while preserving signed-in use.
revoke execute on function public.create_contractor_inquiry(uuid[],text,text,text,numeric,numeric,text) from public, anon;
revoke execute on function public.create_contractor_inquiry(uuid,text,text,text,numeric,numeric,text) from public, anon;
revoke execute on function public.decide_contractor_interest(uuid,text) from public, anon;
revoke execute on function public.express_contractor_interest(uuid,date,date,text) from public, anon;

grant execute on function public.create_contractor_inquiry(uuid[],text,text,text,numeric,numeric,text) to authenticated;
grant execute on function public.create_contractor_inquiry(uuid,text,text,text,numeric,numeric,text) to authenticated;
grant execute on function public.decide_contractor_interest(uuid,text) to authenticated;
grant execute on function public.express_contractor_interest(uuid,date,date,text) to authenticated;
