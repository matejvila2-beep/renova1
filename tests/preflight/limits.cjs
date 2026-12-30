// Run only after loading the existing private preview into a fresh loopback fixture.
// No billing requests. Requires pg and an explicit, disposable "quota" database.
const {Client}=require("pg");
const {randomUUID}=require("node:crypto");
const assert=require("node:assert/strict");
const config={host:"127.0.0.1",port:Number(process.env.QUOTA_TEST_PORT),user:"postgres",database:"quota"};
assert.ok(Number.isInteger(config.port));
const db=new Client(config);
async function as(user,sql,params=[],connection=db){
 await connection.query("begin");
 try{
  await connection.query("set local role authenticated");
  await connection.query("select set_config('request.jwt.claim.sub',$1,true)",[user]);
  const result=await connection.query(sql,params);
  await connection.query("commit");
  return result.rows;
 }catch(error){await connection.query("rollback");throw error}
}
async function account(role){
 const id=randomUUID();
 await db.query("insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)",[id,id+"@test.invalid",{role,company_name:"Test",services:["Keramika"],service_areas:["Osijek"]}]);
 return id;
}
const open="insert into public.projects(client_id,title,property_type,city,area_m2,status) values(auth.uid(),'Test Osijek','Kupaonica','Osijek',5.5,'open') returning id";
const quota=async id=>(await as(id,"select * from public.my_quote_quota()"))[0];
const item={name:"Keramika",category:"radovi",quantity:1,unit:"m²",unit_price_eur:20,vat_rate_percent:25,price_includes_vat:true,line_total_eur:20};
const send=(user,id,connection=db,total=20)=>as(user,"select public.submit_contractor_quote($1,$2,'Test',$3::jsonb) as id",[id,total,JSON.stringify([item])],connection);
async function main(){
 await db.connect();
 const free=await account("contractor"),pro=await account("contractor"),owner=await account("client"),premium=await account("client");
 const projects=[];
 for(let i=0;i<18;i++)projects.push((await as(await account("client"),open))[0].id);
 await db.query("select renova_private.enable_quote_quota(),renova_private.enable_project_limit_preview()");
 assert.deepEqual(await as(free,"select plan,billing_interval,status from contractor_subscriptions"),[{plan:"free",billing_interval:null,status:"free"}]);
 await as(owner,open);
 await assert.rejects(as(owner,open),/RENOVA_ACTIVE_INQUIRY_LIMIT/);
 await db.query("insert into renova_private.client_premium_preview_grants values($1,now()+interval '1 day')",[premium]);
 for(let i=0;i<3;i++)await as(premium,open);
 await assert.rejects(as(premium,open),/RENOVA_ACTIVE_INQUIRY_LIMIT/);
 await db.query("update renova_private.client_premium_preview_grants set expires_at=now()-interval '1 second' where client_id=$1",[premium]);
 assert.equal((await as(premium,"select * from projects")).length,3);
 await assert.rejects(as(premium,open),/RENOVA_ACTIVE_INQUIRY_LIMIT/);
 assert.equal((await as(premium,"select public.has_client_premium_preview() as active"))[0].active,false);
 assert.deepEqual(await as(owner,"select id from projects where id=$1",[projects[0]]),[]);
 await assert.rejects(as(owner,"update profiles set role='admin' where id=auth.uid()"),/permission|policy/);
 console.log("PASS Free / Premium 1 / 3, expiry, history, unrelated client and role escalation");
 await db.query("insert into renova_private.quote_monthly_usage values($1,(date_trunc('month',now() at time zone 'Europe/Zagreb')-interval '1 month')::date,1)",[free]);
 const q=await quota(free);
 assert.equal(q.used,0);assert.equal(q.monthly_limit,1);
 const local=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Zagreb",dateStyle:"short",timeStyle:"medium"});
 const [year,month]=local.format(new Date()).split("-").map(Number);
 assert.equal(local.format(q.resets_at),new Date(Date.UTC(year,month,1)).toISOString().slice(0,10)+" 00:00:00");
 await assert.rejects(send(free,projects[0],db,19),/zbroju/);
 // Force a failure *after* the INSERT so the usage change must also roll back.
 await db.query("begin");
 try{
  await db.query("set local role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,true)",[free]);
  await db.query("insert into public.quotes(project_id,contractor_id,total_eur) values($1,auth.uid(),20)",[projects[0]]);
  assert.equal((await db.query("select used from public.my_quote_quota()")).rows[0].used,1);
  await assert.rejects(db.query("select 1/0"),{code:"22012"});
 }finally{await db.query("rollback")}
 assert.equal((await quota(free)).used,0);
 const [{id}]=await send(free,projects[0]);
 await assert.rejects(send(free,projects[1]),/RENOVA_QUOTE_MONTHLY_LIMIT/);
 // Authorized correction in the fixture. The current app does not grant contractor UPDATE.
 await db.query("update quotes set description='Test update' where id=$1",[id]);
 assert.equal((await quota(free)).used,1);
 await db.query("update contractor_subscriptions set plan='pro',billing_interval='year',status='active',stripe_subscription_id=$1,current_period_start=now(),current_period_end=now()+interval '1 year' where contractor_id=$2",[randomUUID(),pro]);
 assert.equal((await quota(pro)).monthly_limit,15);
 for(let i=0;i<14;i++)await send(pro,projects[i]);
 const other=new Client(config);
 await other.connect();
 try{
  const results=await Promise.allSettled([send(pro,projects[14]),send(pro,projects[15],other)]);
  assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
  assert.match(results.find(r=>r.status==="rejected").reason.message,/RENOVA_QUOTE_MONTHLY_LIMIT/);
 }finally{await other.end()}
 await assert.rejects(send(pro,projects[16]),/RENOVA_QUOTE_MONTHLY_LIMIT/);
 assert.equal((await quota(pro)).used,15);
 await db.query("update contractor_subscriptions set billing_interval='month' where contractor_id=$1",[pro]);
 assert.equal((await quota(pro)).monthly_limit,15);
 await db.query("update contractor_subscriptions set current_period_end=now()-interval '1 second' where contractor_id=$1",[pro]);
 assert.equal((await quota(pro)).monthly_limit,1);
 await assert.rejects(send(pro,projects[17]),/RENOVA_QUOTE_MONTHLY_LIMIT/);
 assert.equal((await as(pro,"select id from quotes")).length,15);
 console.log("PASS Zagreb month, failed write, update, second Free, concurrent annual Pro 15/16, monthly Pro, expiry and history");
}
main().finally(()=>db.end()).catch(e=>{console.error(e.message);process.exitCode=1});
