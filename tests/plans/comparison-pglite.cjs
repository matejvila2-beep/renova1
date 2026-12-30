const assert=require("node:assert/strict"),fs=require("node:fs");
const {PGlite}=require(process.env.PGLITE_PATH||"@electric-sql/pglite");
(async()=>{
 const db=new PGlite();await db.exec(`
 create role anon; create role authenticated; create schema private; create schema auth;
 create function auth.uid() returns uuid language sql stable as $q$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$q$;
 create table profiles(id uuid primary key, role text not null);
 create table projects(id uuid primary key default gen_random_uuid(),client_id uuid references profiles,status text,title text);
 create table quotes(id uuid primary key default gen_random_uuid(),contractor_id uuid references profiles,project_id uuid references projects,total_eur numeric,description text,created_at timestamptz not null default now());
 create table quote_line_items(id uuid primary key default gen_random_uuid(),quote_id uuid references quotes,name text,category text,quantity numeric,unit text,unit_price_eur numeric,line_total_eur numeric,vat_rate_percent numeric,price_includes_vat boolean);
 create table contractor_subscriptions(contractor_id uuid references profiles,plan text,status text,current_period_end timestamptz);
 create table external_quotes(id uuid primary key default gen_random_uuid(),project_id uuid references projects,client_id uuid references profiles,total_eur numeric);
 grant usage on schema public,auth to authenticated;
 grant select on projects,quotes,quote_line_items,external_quotes to authenticated;
 insert into profiles values('00000000-0000-0000-0000-000000000001','client'),('00000000-0000-0000-0000-000000000002','contractor'),('00000000-0000-0000-0000-000000000003','client'),('00000000-0000-0000-0000-000000000004','contractor');
 insert into contractor_subscriptions values('00000000-0000-0000-0000-000000000002','free','free',null),('00000000-0000-0000-0000-000000000004','free','free',null);
 insert into projects(id,client_id,status,title) values('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','open','Kupaonica'),('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003','open','Other');
 insert into quotes(id,contractor_id,project_id,total_eur) values('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001',5000),('20000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000001',4800);
 insert into quote_line_items(quote_id,name,category,quantity,unit,unit_price_eur,line_total_eur,vat_rate_percent,price_includes_vat) values
 ('20000000-0000-0000-0000-000000000001','Radovi','radovi',1,'kom',4500,4500,25,true),('20000000-0000-0000-0000-000000000001','Hidroizolacija','radovi',1,'kom',325,325,25,true),('20000000-0000-0000-0000-000000000001','Odvoz','prijevoz',1,'kom',175,175,25,true),
 ('20000000-0000-0000-0000-000000000002','Radovi','radovi',1,'kom',4300,4300,25,true),('20000000-0000-0000-0000-000000000002','Hidroizolacija','radovi',1,'kom',320,320,25,true),('20000000-0000-0000-0000-000000000002','Odvoz','prijevoz',1,'kom',180,180,25,true);
 insert into external_quotes values('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',5000),('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',4800),('30000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003',100);
 `);
 for(const name of ["20261230061400_account_plan_capacity.sql","20261230070000_external_quote_comparison.sql","20261230080100_saved_quote_comparisons.sql"])await db.exec(fs.readFileSync("supabase/migrations/"+name,"utf8"));
 const c="00000000-0000-0000-0000-000000000001",other="00000000-0000-0000-0000-000000000003",pid="10000000-0000-0000-0000-000000000001",a="20000000-0000-0000-0000-000000000001",b="20000000-0000-0000-0000-000000000002",ea="30000000-0000-0000-0000-000000000001",eb="30000000-0000-0000-0000-000000000002";
 const as=async id=>{await db.exec("reset role; set role authenticated");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);};
 const internal=async(scope=true)=>(await db.query("select public.save_internal_quote_comparison($1,$2,$3,$4) as e",[pid,a,b,scope])).rows[0].e;
 const rows=["Radovi","Hidroizolacija","Odvoz"].map((name,i)=>({name,unit:"kom",quantity:1,scope:name+" kupaonice",material:"included",amount:[3600,260,140][i],vat_mode:"net",vat_rate:25}));
 const rowsB=rows.map((r,i)=>({...r,amount:[4300,320,180][i],vat_mode:"gross",vat_rate:null}));
 const ext=async(ra=rows,rb=rowsB,scope=true,gross=true,y=eb)=>(await db.query("select public.save_external_quote_comparison($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7) as e",[pid,ea,y,JSON.stringify(ra),JSON.stringify(rb),gross,scope])).rows[0].e;
 await as(c);await assert.rejects(internal());await assert.rejects(ext());
 await db.exec("reset role");await db.query("update client_subscriptions set plan='premium',status='active',billing_interval='month',current_period_end=now()+interval '1 month' where client_id=$1",[c]);await as(c);
 let e=await internal();assert.equal(e.price_difference,200);assert.equal(e.comparable,true);
 e=await internal(false);assert.equal(e.comparable,false);assert.equal(e.price_difference,null);
 await db.exec("reset role");await db.query("update quote_line_items set vat_rate_percent=null where quote_id=$1 and name='Odvoz'",[a]);await as(c);e=await internal();assert.equal(e.totals_match,false);
 await db.exec("reset role");await db.query("delete from quote_line_items where quote_id=$1 and name='Odvoz'",[a]);await as(c);e=await internal();assert.match(e.missing_a[0],/Odvoz/);assert.equal(e.comparable,false);assert.equal(e.price_difference,null);
 e=await ext();assert.equal(e.gross_a,5000);assert.equal(e.gross_b,4800);assert.equal(e.price_difference,200);assert.equal(e.comparable,true);assert.ok(e.questions.length);const saved=e.saved_id;
 for(const x of [await ext([{...rows[0],material:"unknown",vat_mode:"unknown",vat_rate:null}],rowsB),await ext(rows,[...rowsB.slice(0,2),{...rowsB[2],amount:179.99}]),await ext(rows,rowsB,false),await ext([...rows,rows[0]],rowsB)]){assert.equal(x.comparable,false);assert.equal(x.price_difference,null);}
 await assert.rejects(ext(rows,rowsB,true,true,"30000000-0000-0000-0000-000000000003"));
 await assert.rejects(ext([null],rowsB));await assert.rejects(ext(rows.map(r=>({...r,vat_rate:101})),rowsB));
 const rep=()=>db.query("select public.premium_saved_comparison_report($1) as r",[saved]);assert.equal((await rep()).rows[0].r.evidence.price_difference,200);
 await assert.rejects(db.exec("insert into saved_quote_comparisons(project_id,client_id,source_kind,quote_a,quote_b,evidence) select project_id,client_id,source_kind,quote_a,quote_b,evidence from saved_quote_comparisons"));
 await as(other);assert.equal((await db.query("select * from saved_quote_comparisons")).rows.length,0);await assert.rejects(rep());await assert.rejects(ext());await assert.rejects(internal());
 await db.exec("reset role");await db.query("update client_subscriptions set current_period_end=now()-interval '1 second' where client_id=$1",[c]);await as(c);await assert.rejects(rep());await assert.rejects(internal());await assert.rejects(ext());assert.ok((await db.query("select * from saved_quote_comparisons")).rows.length>0);
 console.log("PASS comparison SQL: internal and exact exterior 5000/4800, missing/duplicate/unknown VAT/material/cent mismatch, Free and expiry, isolation and direct forgery blocked");await db.close();
})().catch(err=>{console.error(err);process.exit(1)});
