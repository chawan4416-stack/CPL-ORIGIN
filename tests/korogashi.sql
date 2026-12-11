begin;
insert into auth.users(id) values ('a1221111-2222-4444-8555-666666666666'),('b1221111-2222-4444-8555-666666666666');
set local role authenticated;
set local request.jwt.claims='{"sub":"a1221111-2222-4444-8555-666666666666","app_metadata":{"provider":"google"}}';
do $$
declare
 c uuid:=gen_random_uuid(); log jsonb:='[{"day":"2025-05-01","track":"東京","number":1,"stake":3200,"odds":23}]';
 miss jsonb:='[{"day":"2025-05-08","track":"中山","number":4,"stake":5000,"odds":null}]';
 t public.korogashi_challenges;
begin
 insert into public.korogashi_challenges(id,initial,goal) values(c,10000,20000);
 begin
 insert into public.korogashi_challenges(id,initial,goal) values(gen_random_uuid(),10000,20000);
 raise exception 'second active allowed'; exception when unique_violation then null; end;
 update public.korogashi_challenges set races=log,revision=2 where id=c returning * into t;
 assert t.balance=14160 and t.ended is null;
 begin
 update public.korogashi_challenges set races=log||log,revision=3 where id=c;
 raise exception 'duplicate allowed'; exception when raise_exception then if sqlerrm<>'duplicate race' then raise; end if; end;
 begin
 update public.korogashi_challenges set races=log||miss,revision=2 where id=c;
 raise exception 'stale allowed'; exception when raise_exception then if sqlerrm<>'stale revision' then raise; end if; end;
 update public.korogashi_challenges set races=log||miss,revision=3 where id=c returning * into t;
 assert t.balance=9160 and t.reason='miss' and t.ended='2025-05-08';
 update public.korogashi_challenges set races=jsonb_set(log||miss,'{1,odds}','23'),revision=4 where id=c returning * into t;
 assert t.balance=20660 and t.reason='goal';
 update public.korogashi_challenges set races=log,revision=5 where id=c returning * into t;
 assert t.balance=14160 and t.reason='manual';
 insert into public.korogashi_challenges(id,initial,goal) values(gen_random_uuid(),500,800);
 update public.korogashi_challenges set manual=true,revision=2 where ended is null returning * into t;
 assert t.reason='manual' and t.balance=500;
 perform set_config('request.jwt.claims','{"sub":"b1221111-2222-4444-8555-666666666666","app_metadata":{"provider":"google"}}',true);
 assert not exists(select from public.korogashi_challenges);
 update public.korogashi_challenges set goal=900,revision=3 where id=c;
 assert not found;
 delete from public.korogashi_challenges where id=c;
 assert not found;
 perform set_config('request.jwt.claims','{"sub":"a1221111-2222-4444-8555-666666666666","app_metadata":{"provider":"email"}}',true);
 assert not exists(select from public.korogashi_challenges);
 perform set_config('request.jwt.claims','{"sub":"a1221111-2222-4444-8555-666666666666","app_metadata":{"provider":"google"}}',true);
 delete from public.korogashi_challenges where id=c;
 assert found;
 assert not has_table_privilege('anon','public.korogashi_challenges','select');
end $$;
select 'passed' as korogashi;
rollback;