CREATE OR REPLACE FUNCTION public.korogashi_validate()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 r jsonb; d date; prev date; stake bigint; odds bigint; funds numeric:=new.initial;
 today date:=(now() at time zone 'Asia/Tokyo')::date;
begin
 if tg_op='UPDATE' and new.revision<>old.revision+1 then raise exception 'stale revision'; end if;
 new.started:=(new.created_at at time zone 'Asia/Tokyo')::date;
 new.reason:=null;
 for r in select value from jsonb_array_elements(new.races) loop
   if new.reason is not null or jsonb_typeof(r)<>'object'
     or not (r ?& array['day','track','number','stake','odds'])
     or (r ? 'ticket' and (jsonb_typeof(r->'ticket') <> 'string' or r->>'ticket' not in ('複勝','単勝','馬連','ワイド')))
     or r-array['day','track','number','stake','odds','ticket']<>'{}'::jsonb
     or jsonb_typeof(r->'day')<>'string' or (r->>'day')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     or jsonb_typeof(r->'track')<>'string' or r->>'track' not in ('札幌','函館','福島','新潟','東京','中山','中京','京都','阪神','小倉','帯広','門別','盛岡','水沢','浦和','船橋','大井','川崎','金沢','笠松','名古屋','園田','姫路','高知','佐賀')
     or jsonb_typeof(r->'number')<>'number' or (r->>'number')::int not between 1 and 12
     or jsonb_typeof(r->'stake')<>'number' or jsonb_typeof(r->'odds') not in ('number','null')
   then raise exception 'invalid race or race after finish'; end if;
   d:=(r->>'day')::date; stake:=(r->>'stake')::bigint;
   -- Integer tenths. JSON null represents a miss.
   odds:=(r->>'odds')::bigint;
   if d>today or d<prev or stake<100 or stake%100<>0 or stake>funds or odds<10 then
     raise exception 'invalid date, stake or odds';
   end if;
   if prev is null then new.started:=least(new.started,d); end if;
   prev:=d;
   funds:=funds-stake+(stake::numeric/10)*coalesce(odds,0);
   if funds>9007199254740991 then raise exception 'amount overflow'; end if;
   if odds is null then new.reason:='miss';
   elsif funds>=new.goal then new.reason:='goal'; end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(new.races) e group by e->'day',e->'track',e->'number' having count(*)>1)
 then raise exception 'duplicate race'; end if;
 new.balance:=funds;
 if new.reason is not null then new.ended:=prev;
 elsif new.manual or (tg_op='UPDATE' and old.ended is not null) then
   new.reason:='manual'; new.ended:=greatest(coalesce(old.ended,today),prev);
 else new.ended:=null; end if;
 return new;
end $function$
