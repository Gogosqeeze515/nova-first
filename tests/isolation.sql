begin;
insert into auth.users(id) values
 ('00000000-0000-4000-9000-000000000001'), ('00000000-0000-4000-9000-000000000002');
set local role service_role;
insert into public.reepd_usage (id,user_id,feature,model,input_tokens,output_tokens) values
 (gen_random_uuid(),'00000000-0000-4000-9000-000000000001','chat','fixture',8,9),
 (gen_random_uuid(),'00000000-0000-4000-9000-000000000001','code','fixture',1,5),
 (gen_random_uuid(),'00000000-0000-4000-9000-000000000002','chat','fixture',4,6);
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-9000-000000000001';
do $$
begin
 if (select count(*) from public.reepd_usage) <> 2 or
     not exists (select * from public.reepd_totals() where input=9 and output=14 and requests=2 and chat=17 and code=6)
 then raise exception 'user one isolation failed'; end if;
 if has_table_privilege('authenticated','public.reepd_usage','INSERT,UPDATE,DELETE') or
    has_table_privilege('anon','public.reepd_usage','SELECT,INSERT,UPDATE,DELETE') or
    has_function_privilege('anon','public.reepd_totals()','EXECUTE')
 then raise exception 'incorrect privileges'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-9000-000000000002';
do $$
begin
 if (select count(*) from public.reepd_usage) <> 1 or
    not exists (select * from public.reepd_totals() where input=4 and output=6 and requests=1 and chat=10 and code=0)
 then raise exception 'user two isolation failed'; end if;
end $$;
rollback;
